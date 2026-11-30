// End-to-end check of the Gmail connection, driven in a real browser against
// a running app. The mailbox is an in-process IMAP server standing in for Gmail.
//   node tests/e2e-mail.mjs <app url> <app password> <sync token> <imap port>
import { execSync } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const hoodiecrow = require("hoodiecrow-imap");
const { chromium } = require("playwright");

const [base, appPassword, syncToken, imapPort] = process.argv.slice(2);
const USER = "tester@gmail.test";
const APP_PASSWORD = "abcdefghijklmnop";
const db = (q) => execSync(`PGPASSWORD=local-app-pw psql -h 127.0.0.1 -U yomi_app -d yomi_test -tA -c "${q}"`).toString().trim();
let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  -> " + detail : ""}`);
};

const b64 = (t) => Buffer.from(t, "utf8").toString("base64");
const eml = (fromName, from, subject, text) =>
  [
    `From: =?UTF-8?B?${b64(fromName)}?= <${from}>`,
    `To: ${USER}`,
    `Subject: =?UTF-8?B?${b64(subject)}?=`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    b64(text),
  ].join("\r\n");

const server = hoodiecrow({
  users: { [USER]: { password: APP_PASSWORD } },
  storage: {
    INBOX: {
      uidvalidity: 4242,
      messages: [
        { raw: eml("חברת החשמל", "bills@iec.co.il", "חשבון החשמל התקופתי שלך", 'סכום לתשלום: 412.60 ש"ח\nלתשלום עד 14/12/2026'), internaldate: new Date(Date.now() - 86_400_000) },
        { raw: eml("BUYME", "gifts@buyme.co.il", "קיבלת שובר מתנה", 'קיבלת שובר BUYME על סך 200 ש"ח. קוד השובר: 4821-7730-1195 בתוקף עד 31/12/2027.'), internaldate: new Date() },
      ],
    },
  },
});
await new Promise((resolve) => server.listen(Number(imapPort), resolve));

const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "he-IL" })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));

try {
  await page.goto(base + "/login");
  await page.fill("#password", appPassword);
  await page.click("button[type=submit]");
  await page.waitForURL(base + "/");

  await page.goto(base + "/settings");
  const gmail = page.locator("section", { hasText: "חיבור Gmail" });
  check("settings offers the connect form", (await gmail.locator('input[name="email"]').count()) === 1);

  await gmail.locator('input[name="email"]').fill(USER);
  await gmail.locator('input[name="password"]').fill("wrong wrong wrong wrong");
  await gmail.getByRole("button", { name: "חיבור" }).click();
  await gmail.getByText("גוגל לא קיבלה").waitFor();
  check("a wrong app password is refused and nothing is saved", db("select count(*) from mail_accounts") === "0");

  await gmail.locator('input[name="email"]').fill(USER);
  await gmail.locator('input[name="password"]').fill("abcd efgh ijkl mnop");
  await gmail.getByRole("button", { name: "חיבור" }).click();
  await page.getByText("מחובר לחשבון").waitFor({ timeout: 30000 });
  check("the right app password connects the mailbox", true);
  check("the password is stored encrypted", db("select count(*) from mail_accounts where secret like 'v1.%' and secret not like '%abcdefghijklmnop%'") === "1");
  check(
    "recent mail was imported and classified",
    db("select string_agg(category, ',' order by category) from messages where source = 'gmail'") === "bill,coupon",
    db("select string_agg(category || ':' || sender, ' | ') from messages"),
  );
  check("the coupon's details were extracted", db("select amount || '/' || code || '/' || date from items where kind = 'coupon'") === "200.00/4821-7730-1195/2027-12-31");

  server.appendMessage("INBOX", [], new Date(), eml("FOX", "news@fox.co.il", "סוף עונה", "עד 50% הנחה על כל הקולקציה. להסרה מרשימת התפוצה לחצו כאן"));
  await page.getByRole("button", { name: "סנכרון עכשיו" }).click();
  await page.getByText("נמשכו 1 מיילים חדשים").waitFor({ timeout: 30000 });
  check("'sync now' brings in the new message only", db("select count(*) from messages") === "3");

  const call = async (method, token) => {
    const response = await fetch(base + "/api/sync", { method, headers: { authorization: `Bearer ${token}` } });
    return { status: response.status, body: await response.json() };
  };
  check("the scheduled endpoint refuses a wrong token", (await call("POST", "nope")).status === 401);
  const idle = await call("POST", syncToken);
  check("a scheduled run with no new mail does nothing", idle.body.status === "ok" && idle.body.fetched === 0, JSON.stringify(idle.body));
  server.appendMessage("INBOX", [], new Date(), eml("Maccabi", "no-reply@maccabi.co.il", "תזכורת לתור", 'נקבע לך תור לד"ר כהן בתאריך 08/12/2026 בשעה 10:30.'));
  const busy = await call("POST", syncToken);
  check("a scheduled run imports new mail", busy.body.fetched === 1 && busy.body.stored === 1, JSON.stringify(busy.body));
  check("that message became an appointment", db("select date || ' ' || time from items where kind = 'appointment'") === "2026-12-08 10:30");
  const probe = await call("GET", syncToken);
  check("the reachability check answers", probe.body.ok === true, JSON.stringify(probe.body));

  check("nothing in the mailbox was marked as read", server.storage.INBOX.messages.every((m) => !(m.flags || []).includes("\\Seen")));

  await page.goto(base + "/settings");
  await page.getByRole("button", { name: "ניתוק החשבון" }).click();
  await page.locator('input[name="email"]').waitFor();
  check("disconnecting deletes the stored password", db("select count(*) from mail_accounts") === "0");
  check("already imported messages stay", db("select count(*) from messages") === "4");
  console.log("browser errors:", JSON.stringify(errors.slice(0, 3)));
} catch (error) {
  failed += 1;
  console.error("SCRIPT ERROR", String(error).slice(0, 500));
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
process.exit(failed ? 1 : 0);
