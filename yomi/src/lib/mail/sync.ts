import { canEncrypt, decrypt, encrypt } from "../crypto";
import { ingest, type IngestResult } from "../ingest";
import { getStore } from "../store";
import { fetchNewMail, MailAuthError, type FetchResult } from "./imap";

/** New messages taken per run; the rest wait for the next run. */
const BATCH = 30;
const FIRST_RUN_DAYS = 3;

export type SyncStatus = "ok" | "not_connected" | "auth_failed" | "unreachable" | "no_key";

export interface SyncOutcome {
  status: SyncStatus;
  fetched: number;
  stored: number;
  /** More new mail is waiting for the next run. */
  more: boolean;
  /** A short technical reason, safe to show: never contains the password. */
  detail?: string;
}

const none = (status: SyncStatus, detail?: string): SyncOutcome => ({ status, fetched: 0, stored: 0, more: false, detail });

async function store(result: FetchResult): Promise<IngestResult> {
  return ingest(
    result.messages.map((m) => ({
      source: "gmail" as const,
      sender: m.sender,
      subject: m.subject,
      body: m.body,
      receivedAt: m.receivedAt,
      externalId: m.externalId,
    })),
  );
}

/**
 * Sign in to the mailbox with an app password and, if that works, remember it
 * (encrypted) and import the last few days. Nothing is saved when sign-in fails.
 */
export async function connectMail(email: string, appPassword: string): Promise<SyncOutcome> {
  if (!canEncrypt()) return none("no_key");
  const address = email.trim().toLowerCase();
  // Google shows app passwords as four groups separated by spaces.
  const password = appPassword.replace(/\s+/g, "");

  let result: FetchResult;
  try {
    result = await fetchNewMail({ email: address, password }, { uidValidity: null, lastUid: 0 }, {
      limit: BATCH,
      firstRunDays: FIRST_RUN_DAYS,
    });
  } catch (error) {
    if (error instanceof MailAuthError) return none("auth_failed");
    return none("unreachable", error instanceof Error ? error.message : undefined);
  }

  // The cursor is saved only after the messages are in, so a failure here is retried.
  await getStore().saveMailAccount({ email: address, secret: encrypt(password), uidValidity: null, lastUid: 0 });
  const saved = await store(result);
  await getStore().recordMailSync({ cursor: result.cursor, error: null });
  return { status: "ok", fetched: result.messages.length, stored: saved.stored, more: result.more };
}

/** Import mail that arrived since the previous run. Safe to call at any time, and concurrently. */
export async function syncMail(): Promise<SyncOutcome> {
  const db = getStore();
  const account = await db.getMailAccount();
  if (!account) return none("not_connected");

  const password = decrypt(account.secret);
  if (password === null) {
    await db.recordMailSync({ error: "הסיסמה השמורה לא ניתנת לפענוח. יש לחבר את החשבון מחדש." });
    return none("no_key");
  }

  let result: FetchResult;
  try {
    result = await fetchNewMail(
      { email: account.email, password },
      { uidValidity: account.uidValidity, lastUid: account.lastUid },
      { limit: BATCH, firstRunDays: FIRST_RUN_DAYS },
    );
  } catch (error) {
    if (error instanceof MailAuthError) {
      await db.recordMailSync({ error: "גוגל דחתה את סיסמת האפליקציה. ייתכן שהיא בוטלה; יש לחבר מחדש." });
      return none("auth_failed");
    }
    const detail = error instanceof Error ? error.message : "unknown error";
    await db.recordMailSync({ error: `לא הצלחתי להגיע לשרת המייל (${detail})` });
    return none("unreachable", detail);
  }

  const saved = await store(result);
  await db.recordMailSync({ cursor: result.cursor, error: null });
  return { status: "ok", fetched: result.messages.length, stored: saved.stored, more: result.more };
}

export async function disconnectMail(): Promise<void> {
  await getStore().deleteMailAccount();
}
