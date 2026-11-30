"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { authedStore, signIn, signOut } from "@/lib/auth";
import { classifyAs } from "@/lib/classify";
import { ingest, parseIncoming } from "@/lib/ingest";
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
