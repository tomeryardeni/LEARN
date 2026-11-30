import { addDays, diffDays, localDate } from "./time";
import type { Item, ItemKind, Topic } from "./types";

/** Whether the item's date has gone by: an expired coupon, a past appointment. */
export function isPast(item: Item, today: string): boolean {
  return item.date !== null && item.date < today;
}

function byDate(a: Item, b: Item): number {
  if (a.date === b.date) return (a.time ?? "99:99").localeCompare(b.time ?? "99:99");
  if (a.date === null) return 1;
  if (b.date === null) return -1;
  return a.date.localeCompare(b.date);
}

const sum = (items: Item[]) => items.reduce((total, item) => total + (item.amount ?? 0), 0);

export function couponsView(items: Item[], today: string) {
  const coupons = items.filter((i) => i.kind === "coupon");
  const active = coupons.filter((i) => i.status === "active" && !isPast(i, today)).sort(byDate);
  const done = coupons
    .filter((i) => i.status !== "active" || isPast(i, today))
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
  return { active, done, total: sum(active) };
}

export interface TopicGroup {
  topic: Topic;
  deals: Item[];
}

/** Live promotions by topic. An undated promotion drops off two weeks after it arrived. */
export function dealsView(items: Item[], today: string): TopicGroup[] {
  const live = items.filter((i) => {
    if (i.kind !== "deal" || i.status !== "active") return false;
    if (i.date) return i.date >= today;
    return diffDays(localDate(i.receivedAt), today) <= 14;
  });
  const groups = new Map<Topic, Item[]>();
  for (const deal of live) {
    const topic = deal.topic ?? "other";
    groups.set(topic, [...(groups.get(topic) ?? []), deal]);
  }
  return [...groups.entries()]
    .map(([topic, deals]) => ({ topic, deals: deals.sort(byDate) }))
    .sort((a, b) => Number(a.topic === "other") - Number(b.topic === "other") || b.deals.length - a.deals.length);
}

const AGENDA_KINDS: ItemKind[] = ["appointment", "event", "travel", "delivery", "bill", "coupon"];

/** Everything dated from today onward that still needs the person. */
export function agenda(items: Item[], today: string): Item[] {
  return items
    .filter((i) => AGENDA_KINDS.includes(i.kind) && i.status === "active" && i.date !== null && i.date >= today)
    .sort(byDate);
}

/** Things that will cost something if ignored: unpaid bills, coupons about to lapse, parcels waiting. */
export function attention(items: Item[], today: string): Item[] {
  return items
    .filter((i) => {
      if (i.status !== "active") return false;
      if (i.kind === "bill") return i.date !== null && diffDays(today, i.date) <= 7;
      if (i.kind === "coupon") return i.date !== null && i.date >= today && diffDays(today, i.date) <= 14;
      if (i.kind === "delivery") return i.date === null && diffDays(localDate(i.receivedAt), today) <= 10;
      return false;
    })
    .sort(byDate);
}

export function unpaidBills(items: Item[]) {
  const bills = items.filter((i) => i.kind === "bill" && i.status === "active" && i.date !== null);
  return { bills, total: sum(bills) };
}

export function monthSpend(items: Item[], today: string) {
  const month = today.slice(0, 7);
  const charges = items.filter((i) => i.kind === "charge" && i.date?.startsWith(month));
  return { count: charges.length, total: sum(charges) };
}

export interface DayGroup {
  date: string;
  items: Item[];
}

export function groupByDay(items: Item[]): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const item of items) {
    if (!item.date) continue;
    const last = groups[groups.length - 1];
    if (last?.date === item.date) last.items.push(item);
    else groups.push({ date: item.date, items: [item] });
  }
  return groups;
}

export function withinDays(items: Item[], today: string, from: number, to: number): Item[] {
  const start = addDays(today, from);
  const end = addDays(today, to);
  return items.filter((i) => i.date !== null && i.date >= start && i.date <= end);
}
