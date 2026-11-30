export const CATEGORIES = [
  "coupon",
  "deal",
  "bill",
  "money",
  "delivery",
  "appointment",
  "event",
  "travel",
  "otp",
  "personal",
  "other",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const TOPICS = [
  "fashion",
  "food",
  "grocery",
  "electronics",
  "home",
  "travel",
  "beauty",
  "kids",
  "sport",
  "finance",
  "telecom",
  "leisure",
  "auto",
  "other",
] as const;
export type Topic = (typeof TOPICS)[number];

export const ITEM_KINDS = [
  "coupon",
  "deal",
  "bill",
  "charge",
  "delivery",
  "appointment",
  "event",
  "travel",
] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

export const ITEM_STATUSES = ["active", "used", "dismissed"] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

export const SOURCES = ["gmail", "sms", "manual"] as const;
export type Source = (typeof SOURCES)[number];

export type ClassifiedBy = "rules" | "ai" | "manual";

/** A message as it arrives, before classification. */
export interface RawMessage {
  source: Source;
  sender: string;
  subject: string | null;
  body: string;
  /** ISO timestamp */
  receivedAt: string;
}

/** The structured thing extracted from a message (a coupon, a bill, ...). */
export interface ItemDraft {
  kind: ItemKind;
  title: string;
  merchant: string | null;
  amount: number | null;
  code: string | null;
  /** Local (Israel) calendar date, YYYY-MM-DD: expiry, due date or start date. */
  date: string | null;
  /** Local time HH:MM, when the item happens at a specific time. */
  time: string | null;
  topic: Topic | null;
  discount: string | null;
  url: string | null;
  status: ItemStatus;
}

export interface Classification {
  category: Category;
  /** 0..1 */
  confidence: number;
  classifiedBy: ClassifiedBy;
  item: ItemDraft | null;
}

export interface Message extends RawMessage {
  id: string;
  externalId: string;
  category: Category;
  confidence: number;
  classifiedBy: ClassifiedBy;
  isArchived: boolean;
}

export interface Item extends ItemDraft {
  id: string;
  messageId: string;
  /** ISO timestamp */
  createdAt: string;
  sender: string;
  source: Source;
  /** ISO timestamp of the originating message */
  receivedAt: string;
}

/** Below this, a rules-only result is treated as a guess. */
export const CONFIDENT = 0.6;
