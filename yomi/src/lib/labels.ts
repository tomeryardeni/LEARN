import type { Category, ItemKind, Source, Topic } from "./types";

export const CATEGORY_LABEL: Record<Category, string> = {
  coupon: "קופונים ושוברים",
  deal: "מבצעים",
  bill: "חשבונות וקבלות",
  money: "כספים",
  delivery: "משלוחים",
  appointment: "תורים ופגישות",
  event: "אירועים וכרטיסים",
  travel: "נסיעות",
  otp: "קודי אימות",
  personal: "אישי",
  other: "אחר",
};

export const CATEGORY_SHORT: Record<Category, string> = {
  coupon: "קופונים",
  deal: "מבצעים",
  bill: "חשבונות",
  money: "כספים",
  delivery: "משלוחים",
  appointment: "תורים",
  event: "אירועים",
  travel: "נסיעות",
  otp: "קודים",
  personal: "אישי",
  other: "אחר",
};

/** Categories a person can file a message under (one-time codes are never kept). */
export const FILING_CATEGORIES: Category[] = [
  "coupon",
  "deal",
  "bill",
  "money",
  "delivery",
  "appointment",
  "event",
  "travel",
  "personal",
  "other",
];

export const TOPIC_LABEL: Record<Topic, string> = {
  fashion: "אופנה",
  food: "אוכל ומסעדות",
  grocery: "סופר",
  electronics: "אלקטרוניקה",
  home: "בית ועיצוב",
  travel: "חופשות וטיסות",
  beauty: "טיפוח ופארם",
  kids: "ילדים",
  sport: "ספורט",
  finance: "בנקים וביטוח",
  telecom: "סלולר ותקשורת",
  leisure: "בילוי ופנאי",
  auto: "רכב",
  other: "כללי",
};

export const KIND_TONE: Record<ItemKind, Category> = {
  coupon: "coupon",
  deal: "deal",
  bill: "bill",
  charge: "money",
  delivery: "delivery",
  appointment: "appointment",
  event: "event",
  travel: "travel",
};

export const SOURCE_LABEL: Record<Source, string> = {
  gmail: "מייל",
  sms: "SMS",
  manual: "הוספה ידנית",
};

/** "₪1,284.50". Wrapped in direction isolates so it reads the same inside Hebrew text. */
export function formatMoney(amount: number, options: { round?: boolean } = {}): string {
  const value = options.round ? Math.round(amount) : amount;
  const whole = Number.isInteger(value);
  const digits = value.toLocaleString("en-US", {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `\u2066₪${digits}\u2069`;
}
