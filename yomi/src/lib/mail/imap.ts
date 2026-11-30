import { createHash } from "node:crypto";
import { connect as tlsConnect } from "node:tls";
import { connect as netConnect } from "node:net";
import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";

/** How much of one message is downloaded: enough for its text, not its attachments. */
const MAX_SOURCE_BYTES = 256 * 1024;
const MAX_BODY_CHARS = 6000;

export interface ImapSettings {
  host: string;
  port: number;
  secure: boolean;
}

const LOCAL_HOSTS = ["localhost", "127.0.0.1"];

/**
 * Gmail by default. The host can be pointed elsewhere for testing; a
 * connection without TLS is only ever allowed to this machine itself.
 */
export function imapSettings(): ImapSettings {
  const host = process.env.YOMI_IMAP_HOST?.trim() || "imap.gmail.com";
  const port = Number(process.env.YOMI_IMAP_PORT) || 993;
  const plain = process.env.YOMI_IMAP_SECURE === "false" && LOCAL_HOSTS.includes(host);
  return { host, port, secure: !plain };
}

/** Where the last sync stopped. `uidValidity` changes if the server rebuilds the mailbox. */
export interface MailCursor {
  uidValidity: string | null;
  lastUid: number;
}

export interface FetchedMail {
  uid: number;
  externalId: string;
  sender: string;
  subject: string | null;
  body: string;
  /** ISO timestamp */
  receivedAt: string;
}

export interface FetchResult {
  messages: FetchedMail[];
  cursor: MailCursor;
  /** More new mail is waiting than one run takes; the next run continues. */
  more: boolean;
}

/** The address or the app password was not accepted. */
export class MailAuthError extends Error {
  constructor() {
    super("mail sign-in was rejected");
    this.name = "MailAuthError";
  }
}

/** The mail server could not be reached or answered unexpectedly. */
export class MailConnectionError extends Error {
  constructor(detail: string) {
    super(detail);
    this.name = "MailConnectionError";
  }
}

interface RawMail {
  uid: number;
  source: Buffer | undefined;
  fromName: string | undefined;
  fromAddress: string | undefined;
  subject: string | undefined;
  date: Date | string | undefined;
}

function describe(error: unknown): string {
  const e = error as { code?: string; responseText?: string; message?: string };
  return [e.code, e.responseText ?? e.message].filter(Boolean).join(": ").slice(0, 200) || "unknown error";
}

/**
 * Read mail that arrived since `cursor`, without changing anything in the
 * mailbox: it is opened read-only, so nothing is marked as read.
 *
 * The first run (no cursor yet) takes the newest messages of the last
 * `firstRunDays` days. Later runs take the oldest new messages first, at most
 * `limit` per run.
 */
export async function fetchNewMail(
  account: { email: string; password: string },
  cursor: MailCursor,
  options: { limit: number; firstRunDays: number },
): Promise<FetchResult> {
  const settings = imapSettings();
  const client = new ImapFlow({
    host: settings.host,
    port: settings.port,
    secure: settings.secure,
    auth: { user: account.email, pass: account.password },
    logger: false,
    disableAutoIdle: true,
    connectionTimeout: 15_000,
    greetingTimeout: 10_000,
    socketTimeout: 40_000,
  });

  try {
    await client.connect();
  } catch (error) {
    if ((error as { authenticationFailed?: boolean }).authenticationFailed) throw new MailAuthError();
    throw new MailConnectionError(describe(error));
  }

  const raw: RawMail[] = [];
  let next: MailCursor;
  let more = false;

  try {
    const lock = await client.getMailboxLock("INBOX", { readOnly: true });
    try {
      const mailbox = client.mailbox;
      if (!mailbox) throw new MailConnectionError("the inbox could not be opened");

      const uidValidity = String(mailbox.uidValidity);
      const continuing = cursor.uidValidity === uidValidity;

      const found = continuing
        ? await client.search({ uid: `${cursor.lastUid + 1}:*` }, { uid: true })
        : await client.search({ since: new Date(Date.now() - options.firstRunDays * 86_400_000) }, { uid: true });
      // "N:*" always matches the newest message, even when its UID is below N.
      const uids = (found || []).filter((uid) => !continuing || uid > cursor.lastUid).sort((a, b) => a - b);

      const batch = continuing ? uids.slice(0, options.limit) : uids.slice(-options.limit);
      more = continuing && uids.length > batch.length;

      if (batch.length > 0) {
        const query = { uid: true, envelope: true, internalDate: true, source: { maxLength: MAX_SOURCE_BYTES } };
        for await (const message of client.fetch(batch, query, { uid: true })) {
          const from = message.envelope?.from?.[0];
          raw.push({
            uid: message.uid,
            source: message.source,
            fromName: from?.name,
            fromAddress: from?.address,
            subject: message.envelope?.subject,
            date: message.internalDate ?? message.envelope?.date,
          });
        }
      }

      const newest = Math.max(mailbox.uidNext - 1, ...batch, continuing ? cursor.lastUid : 0);
      next = { uidValidity, lastUid: more ? Math.max(...batch) : newest };
    } finally {
      lock.release();
    }
  } catch (error) {
    if (error instanceof MailConnectionError) throw error;
    throw new MailConnectionError(describe(error));
  } finally {
    await client.logout().catch(() => undefined);
  }

  const own = account.email.toLowerCase();
  // A message is identified by its mailbox and its number there, so the same
  // number in another account (or a rebuilt mailbox) is a different message.
  const mailboxKey = `${createHash("sha256").update(own).digest("hex").slice(0, 8)}-${next.uidValidity}`;
  const messages: FetchedMail[] = [];
  for (const item of raw.sort((a, b) => a.uid - b.uid)) {
    if (item.fromAddress?.toLowerCase() === own) continue;

    let text = "";
    let parsedSubject: string | undefined;
    let parsedFrom: string | undefined;
    if (item.source) {
      try {
        const parsed = await simpleParser(item.source, { skipTextToHtml: true, skipImageLinks: true });
        text = parsed.text ?? "";
        parsedSubject = parsed.subject;
        parsedFrom = parsed.from?.text;
      } catch {
        // An unreadable message is still listed, by its subject.
      }
    }

    const subject = (item.subject ?? parsedSubject)?.trim() || null;
    const sender = item.fromAddress
      ? item.fromName
        ? `"${item.fromName.replace(/"/g, "'")}" <${item.fromAddress}>`
        : item.fromAddress
      : (parsedFrom ?? "לא ידוע");
    const date = item.date ? new Date(item.date) : new Date();

    messages.push({
      uid: item.uid,
      externalId: `imap-${mailboxKey}-${item.uid}`,
      sender,
      subject,
      body: text.trim().slice(0, MAX_BODY_CHARS) || subject || "(ללא תוכן)",
      receivedAt: Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString(),
    });
  }

  return { messages, cursor: next, more };
}

/** Open a connection to the mail server and read its greeting, without signing in. */
export function probeImap(timeoutMs = 8000): Promise<{ ok: boolean; host: string; detail: string }> {
  const { host, port, secure } = imapSettings();
  return new Promise((resolve) => {
    const socket = secure ? tlsConnect({ host, port, servername: host }) : netConnect({ host, port });
    const finish = (ok: boolean, detail: string) => {
      socket.destroy();
      resolve({ ok, host, detail: detail.trim().slice(0, 120) });
    };
    socket.setTimeout(timeoutMs, () => finish(false, "timed out"));
    socket.once("error", (error) => finish(false, describe(error)));
    socket.once("data", (data) => finish(data.toString().startsWith("* OK"), data.toString().split("\r\n")[0]));
  });
}
