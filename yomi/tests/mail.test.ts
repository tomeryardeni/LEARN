import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { decrypt, encrypt } from "@/lib/crypto";
import { fetchNewMail, MailAuthError, probeImap } from "@/lib/mail/imap";
import { connectMail, disconnectMail, syncMail } from "@/lib/mail/sync";
import { getStore } from "@/lib/store";
import { APP_PASSWORD, daysAgo, startMailbox, USER, type TestMailbox } from "./mail-server";

const account = { email: USER, password: APP_PASSWORD };
const fresh = { uidValidity: null, lastUid: 0 };
const options = { limit: 30, firstRunDays: 3 };

let mailbox: TestMailbox;

async function open(messages: Parameters<typeof startMailbox>[0]) {
  mailbox = await startMailbox(messages);
  process.env.YOMI_IMAP_HOST = "127.0.0.1";
  process.env.YOMI_IMAP_PORT = String(mailbox.port);
  process.env.YOMI_IMAP_SECURE = "false";
}

beforeEach(() => {
  process.env.ENCRYPTION_KEY = "ab".repeat(32);
});

afterEach(async () => {
  await mailbox?.stop();
  await disconnectMail();
});

const coupon = {
  fromName: "BUYME",
  from: "gifts@buyme.co.il",
  subject: "קיבלת שובר מתנה",
  text: 'קיבלת שובר BUYME על סך 200 ש"ח. קוד השובר: 4821-7730-1195 בתוקף עד 31/12/2027.',
};
const bill = { fromName: "חברת החשמל", from: "bills@iec.co.il", subject: "חשבון החשמל התקופתי שלך", text: 'סכום לתשלום: 412.60 ש"ח\nלתשלום עד 14/12/2026' };
const old = { from: "news@old.example", subject: "Old newsletter", text: "from long ago" };

describe("reading the mailbox", () => {
  it("imports only the last few days the first time", async () => {
    await open([
      { draft: old, received: daysAgo(10) },
      { draft: bill, received: daysAgo(1) },
      { draft: coupon, received: daysAgo(0.1) },
    ]);
    const result = await fetchNewMail(account, fresh, options);

    expect(result.messages.map((m) => m.subject)).toEqual(["חשבון החשמל התקופתי שלך", "קיבלת שובר מתנה"]);
    expect(result.cursor.lastUid).toBe(3);
    expect(result.cursor.uidValidity).toBeTruthy();
    expect(result.more).toBe(false);
  });

  it("decodes Hebrew senders, subjects and bodies", async () => {
    await open([{ draft: coupon, received: daysAgo(0) }]);
    const [message] = (await fetchNewMail(account, fresh, options)).messages;

    expect(message.sender).toBe('"BUYME" <gifts@buyme.co.il>');
    expect(message.subject).toBe("קיבלת שובר מתנה");
    expect(message.body).toContain('על סך 200 ש"ח');
    expect(message.externalId).toMatch(/^imap-[0-9a-f]{8}-\d+-1$/);
  });

  it("afterwards returns only what arrived since", async () => {
    await open([{ draft: bill, received: daysAgo(1) }]);
    const first = await fetchNewMail(account, fresh, options);

    const quiet = await fetchNewMail(account, first.cursor, options);
    expect(quiet.messages).toEqual([]);
    expect(quiet.cursor).toEqual(first.cursor);

    mailbox.deliver(coupon);
    const next = await fetchNewMail(account, first.cursor, options);
    expect(next.messages.map((m) => m.subject)).toEqual(["קיבלת שובר מתנה"]);
    expect(next.cursor.lastUid).toBe(first.cursor.lastUid + 1);
  });

  it("takes a backlog in order, a batch at a time", async () => {
    await open([{ draft: bill, received: daysAgo(1) }]);
    let cursor = (await fetchNewMail(account, fresh, options)).cursor;
    for (const n of [1, 2, 3, 4, 5]) mailbox.deliver({ from: "a@b.example", subject: `message ${n}`, text: "hello" });

    const seen: (string | null)[] = [];
    for (const expectMore of [true, true, false]) {
      const result = await fetchNewMail(account, cursor, { ...options, limit: 2 });
      expect(result.more).toBe(expectMore);
      seen.push(...result.messages.map((m) => m.subject));
      cursor = result.cursor;
    }
    expect(seen).toEqual(["message 1", "message 2", "message 3", "message 4", "message 5"]);
  });

  it("reads an HTML-only message as plain text", async () => {
    await open([
      {
        draft: { from: "news@ksp.co.il", subject: "מבצע", html: "<html><body><h1>אוזניות</h1><p>ב-30% <b>הנחה</b></p></body></html>" },
        received: daysAgo(0),
      },
    ]);
    const [message] = (await fetchNewMail(account, fresh, options)).messages;
    expect(message.body).toContain("אוזניות");
    expect(message.body).toContain("הנחה");
    expect(message.body).not.toContain("<p>");
  });

  it("reads the text of a message with a large attachment", async () => {
    await open([{ draft: { ...bill, attachment: 1_500_000 }, received: daysAgo(0) }]);
    const [message] = (await fetchNewMail(account, fresh, options)).messages;
    expect(message.body).toContain("סכום לתשלום: 412.60");
    expect(message.body.length).toBeLessThan(200);
  });

  it("leaves the mailbox untouched: nothing is marked as read", async () => {
    await open([{ draft: coupon, received: daysAgo(0) }]);
    await fetchNewMail(account, fresh, options);
    expect(mailbox.flagsOf(0)).not.toContain("\\Seen");
  });

  it("skips mail the person sent to themselves", async () => {
    await open([
      { draft: { from: USER, subject: "note to self", text: "remember" }, received: daysAgo(0) },
      { draft: coupon, received: daysAgo(0) },
    ]);
    const result = await fetchNewMail(account, fresh, options);
    expect(result.messages.map((m) => m.subject)).toEqual(["קיבלת שובר מתנה"]);
  });

  it("starts over when the server has rebuilt the mailbox", async () => {
    await open([{ draft: coupon, received: daysAgo(0) }]);
    const result = await fetchNewMail(account, { uidValidity: "some-earlier-mailbox", lastUid: 900 }, options);
    expect(result.messages).toHaveLength(1);
    expect(result.cursor.lastUid).toBe(1);
  });

  it("rejects a wrong app password", async () => {
    await open([{ draft: coupon, received: daysAgo(0) }]);
    await expect(fetchNewMail({ email: USER, password: "wrong" }, fresh, options)).rejects.toBeInstanceOf(MailAuthError);
  });

  it("can check that the server is reachable without signing in", async () => {
    await open([]);
    expect(await probeImap()).toMatchObject({ ok: true, host: "127.0.0.1" });
  });
});

describe("the stored password", () => {
  it("survives a round trip and is not readable at rest", () => {
    const sealed = encrypt(APP_PASSWORD);
    expect(sealed).not.toContain(APP_PASSWORD);
    expect(decrypt(sealed)).toBe(APP_PASSWORD);
  });

  it("cannot be opened with another key, or after tampering", () => {
    const sealed = encrypt(APP_PASSWORD);
    expect(decrypt(sealed.slice(0, -2) + "xx")).toBeNull();
    process.env.ENCRYPTION_KEY = "cd".repeat(32);
    expect(decrypt(sealed)).toBeNull();
  });
});

describe("connecting and syncing", () => {
  const stored = async (sender: string) => (await getStore().listMessages({ query: sender })).length;

  it("connects, imports and classifies recent mail, and keeps the password encrypted", async () => {
    await open([
      { draft: bill, received: daysAgo(1) },
      { draft: coupon, received: daysAgo(0) },
    ]);
    // Google displays app passwords in groups of four with spaces.
    const outcome = await connectMail(USER.toUpperCase(), "abcd efgh ijkl mnop");

    expect(outcome).toMatchObject({ status: "ok", fetched: 2, stored: 2 });
    const saved = await getStore().getMailAccount();
    expect(saved).toMatchObject({ email: USER, lastUid: 2, lastError: null });
    expect(saved!.secret).not.toContain(APP_PASSWORD);

    const [message] = await getStore().listMessages({ query: "gifts@buyme.co.il" });
    expect(message).toMatchObject({ source: "gmail", category: "coupon" });
  });

  it("then picks up only new mail, without duplicates", async () => {
    await open([{ draft: bill, received: daysAgo(1) }]);
    await connectMail(USER, APP_PASSWORD);

    expect(await syncMail()).toMatchObject({ status: "ok", fetched: 0, stored: 0 });
    mailbox.deliver({ ...coupon, from: "second@buyme.co.il" });
    expect(await syncMail()).toMatchObject({ status: "ok", fetched: 1, stored: 1 });
    expect(await syncMail()).toMatchObject({ status: "ok", fetched: 0, stored: 0 });
    expect(await stored("second@buyme.co.il")).toBe(1);
  });

  it("saves nothing when the password is wrong", async () => {
    await open([{ draft: coupon, received: daysAgo(0) }]);
    expect(await connectMail(USER, "wrong wrong wrong")).toMatchObject({ status: "auth_failed" });
    expect(await getStore().getMailAccount()).toBeNull();
  });

  it("records why a later sync failed, and keeps its place", async () => {
    await open([{ draft: bill, received: daysAgo(1) }]);
    await connectMail(USER, APP_PASSWORD);
    await mailbox.stop();

    expect(await syncMail()).toMatchObject({ status: "unreachable" });
    const saved = await getStore().getMailAccount();
    expect(saved!.lastError).toContain("לא הצלחתי להגיע לשרת המייל");
    expect(saved!.lastUid).toBe(1);
  });

  it("reports when no mailbox is connected", async () => {
    await open([]);
    expect(await syncMail()).toMatchObject({ status: "not_connected" });
  });
});
