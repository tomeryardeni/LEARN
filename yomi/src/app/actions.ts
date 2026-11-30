"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { authedStore, signIn, signOut } from "@/lib/auth";
import { classifyAs } from "@/lib/classify";
import { ingest, parseIncoming } from "@/lib/ingest";
import { connectMail, disconnectMail, syncMail, type SyncOutcome } from "@/lib/mail/sync";
import { isDemo } from "@/lib/store";
import { FILING_CATEGORIES } from "@/lib/labels";
import { ITEM_STATUSES, type Category, type ItemStatus } from "@/lib/types";

const ID = /^[0-9a-f-]{8,64}$/i;

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export interface FormState {
  error?: string;
  notice?: string;
}

export async function loginAction(_: FormState, form: FormData): Promise<FormState> {
  const result = await signIn(field(form, "password"));
  if (result === "ok") redirect("/");
  if (result === "throttled") return { error: "יותר מדי ניסיונות. אפשר לנסות שוב בעוד רבע שעה." };
  if (result === "unavailable") return { error: "לא הוגדרה סיסמה לאפליקציה." };
  return { error: "הסיסמה שגויה." };
}

export async function logoutAction(): Promise<void> {
  await signOut();
  redirect("/login");
}

export async function setItemStatusAction(form: FormData): Promise<void> {
  const store = await authedStore();
  const id = field(form, "id");
  const status = field(form, "status") as ItemStatus;
  if (!ID.test(id) || !ITEM_STATUSES.includes(status)) return;
  await store.setItemStatus(id, status);
  revalidatePath("/", "layout");
}

export async function recategorizeAction(form: FormData): Promise<void> {
  const store = await authedStore();
  const id = field(form, "id");
  const category = field(form, "category") as Category;
  if (!ID.test(id) || !FILING_CATEGORIES.includes(category)) return;
  const message = await store.getMessage(id);
  if (!message) return;
  await store.reclassify(id, classifyAs(message, category));
  revalidatePath("/", "layout");
}

export async function archiveAction(form: FormData): Promise<void> {
  const store = await authedStore();
  const id = field(form, "id");
  if (!ID.test(id)) return;
  await store.setArchived(id, field(form, "archived") !== "false");
  revalidatePath("/", "layout");
}

export async function deleteMessageAction(form: FormData): Promise<void> {
  const store = await authedStore();
  const id = field(form, "id");
  if (!ID.test(id)) return;
  await store.deleteMessage(id);
  revalidatePath("/", "layout");
}

export async function addManualAction(_: FormState, form: FormData): Promise<FormState> {
  await authedStore();
  const body = field(form, "body");
  if (body.length < 3) return { error: "צריך להדביק את תוכן ההודעה." };
  const message = parseIncoming({ source: "manual", sender: field(form, "sender") || "הוספה ידנית", body }, "manual");
  if (!message) return { error: "לא הצלחתי לקרוא את ההודעה." };
  const result = await ingest([message]);
  revalidatePath("/", "layout");
  if (result.skipped) return { notice: "זו הודעת קוד אימות, והיא לא נשמרת." };
  if (result.duplicates) return { notice: "ההודעה הזו כבר קיימת." };
  return { notice: "ההודעה נוספה וסווגה." };
}

function mailFailure(outcome: SyncOutcome): string {
  switch (outcome.status) {
    case "auth_failed":
      return "גוגל לא קיבלה את הכתובת או את סיסמת האפליקציה. כדאי לוודא שהועתקו כל 16 האותיות ושאימות דו-שלבי מופעל בחשבון.";
    case "unreachable":
      return `לא הצלחתי להגיע לשרת המייל${outcome.detail ? ` (${outcome.detail})` : ""}. אפשר לנסות שוב בעוד רגע.`;
    case "no_key":
      return "בשרת חסר מפתח ההצפנה (ENCRYPTION_KEY), ולכן אי אפשר לשמור את הסיסמה.";
    case "not_connected":
      return "אין חשבון מייל מחובר.";
    default:
      return "משהו השתבש.";
  }
}

export async function connectGmailAction(_: FormState, form: FormData): Promise<FormState> {
  await authedStore();
  if (isDemo()) return { error: "במצב הדגמה אי אפשר לחבר חשבון מייל." };

  const email = field(form, "email");
  const password = field(form, "password");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "צריך כתובת מייל מלאה." };
  if (password.replace(/\s+/g, "").length < 8) return { error: "צריך להדביק את סיסמת האפליקציה שגוגל יצרה (16 אותיות)." };

  const outcome = await connectMail(email, password);
  if (outcome.status !== "ok") return { error: mailFailure(outcome) };
  revalidatePath("/", "layout");
  return { notice: `החשבון חובר. יובאו ${outcome.stored} הודעות מהימים האחרונים.` };
}

export async function syncNowAction(_: FormState, form: FormData): Promise<FormState> {
  void form;
  await authedStore();
  const outcome = await syncMail();
  revalidatePath("/", "layout");
  if (outcome.status !== "ok") return { error: mailFailure(outcome) };
  if (outcome.fetched === 0) return { notice: "אין מיילים חדשים." };
  return { notice: `נמשכו ${outcome.fetched} מיילים חדשים${outcome.more ? ", ויש עוד שיימשכו בסנכרון הבא" : ""}.` };
}

export async function disconnectGmailAction(): Promise<void> {
  await authedStore();
  await disconnectMail();
  revalidatePath("/", "layout");
}
