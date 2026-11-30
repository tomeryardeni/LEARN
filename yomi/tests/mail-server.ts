import hoodiecrow from "hoodiecrow-imap";

export const USER = "tester@gmail.test";
export const APP_PASSWORD = "abcdefghijklmnop";

const b64 = (text: string) => Buffer.from(text, "utf8").toString("base64");
const word = (text: string) => (/^[\x20-\x7e]*$/.test(text) ? text : `=?UTF-8?B?${b64(text)}?=`);

export interface Draft {
  fromName?: string;
  from: string;
  subject: string;
  text?: string;
  html?: string;
  /** Size of a binary attachment to add, in bytes. */
  attachment?: number;
}

/** Build a message the way a mail server stores it. */
export function eml(draft: Draft): string {
  const headers = [
    `From: ${draft.fromName ? `${word(draft.fromName)} <${draft.from}>` : draft.from}`,
    `To: ${USER}`,
    `Subject: ${word(draft.subject)}`,
    `Message-ID: <${Math.random().toString(36).slice(2)}@test>`,
    "MIME-Version: 1.0",
  ];
  const part = (type: string, content: string) =>
    [`Content-Type: ${type}; charset=UTF-8`, "Content-Transfer-Encoding: base64", "", b64(content).replace(/(.{76})/g, "$1\r\n")].join("\r\n");

  const body = draft.html !== undefined ? part("text/html", draft.html) : part("text/plain", draft.text ?? "");
  if (!draft.attachment) return [...headers, body].join("\r\n");

  const boundary = "----yomi-test-boundary";
  const blob = Buffer.alloc(draft.attachment, 7).toString("base64").replace(/(.{76})/g, "$1\r\n");
  return [
    ...headers,
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    body,
    `--${boundary}`,
    'Content-Type: application/pdf; name="invoice.pdf"',
    'Content-Disposition: attachment; filename="invoice.pdf"',
    "Content-Transfer-Encoding: base64",
    "",
    blob,
    `--${boundary}--`,
    "",
  ].join("\r\n");
}

export const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);

export interface TestMailbox {
  port: number;
  /** A message arrives in the inbox now. */
  deliver(draft: Draft): void;
  flagsOf(index: number): string[];
  stop(): Promise<void>;
}

let mailboxes = 0;

/** An in-process IMAP server holding one inbox, standing in for Gmail. */
export async function startMailbox(messages: { draft: Draft; received: Date }[]): Promise<TestMailbox> {
  const server = hoodiecrow({
    users: { [USER]: { password: APP_PASSWORD } },
    storage: {
      INBOX: {
        // Every real mailbox has its own validity number; so does every test mailbox.
        uidvalidity: 1000 + ++mailboxes,
        messages: messages.map((m) => ({ raw: eml(m.draft), internaldate: m.received })),
      },
    },
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  return {
    port: server.address().port,
    deliver: (draft) => server.appendMessage("INBOX", [], new Date(), eml(draft)),
    flagsOf: (index) => server.storage.INBOX.messages?.[index]?.flags ?? [],
    stop: () => new Promise<void>((resolve) => server.close(resolve)),
  };
}
