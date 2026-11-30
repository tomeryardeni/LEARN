import { Check } from "lucide-react";
import { setItemStatusAction } from "@/app/actions";
import { formatMoney, KIND_TONE } from "@/lib/labels";
import { diffDays, formatShortDay, relativeDay } from "@/lib/time";
import type { Item } from "@/lib/types";
import { CategoryIcon } from "./CategoryIcon";

/** How the item reads on a schedule, where the question is "what is this, and what do I do". */
export function describeItem(item: Item): { title: string; sub: string | null } {
  const money = item.amount !== null ? formatMoney(item.amount) : null;
  switch (item.kind) {
    case "coupon":
      return {
        title: item.merchant ? `שובר ${item.merchant}` : "שובר",
        sub: [money, "התוקף מסתיים"].filter(Boolean).join(" · "),
      };
    case "bill":
      return { title: item.merchant ?? item.title, sub: ["לתשלום", money].filter(Boolean).join(" ") };
    case "delivery":
      return { title: item.merchant ? `משלוח: ${item.merchant}` : "משלוח", sub: item.title };
    case "charge":
      return { title: item.merchant ?? item.title, sub: money };
    default:
      return { title: item.title, sub: [item.merchant, money].filter(Boolean).join(" · ") || null };
  }
}

const DONE_LABEL: Record<Item["kind"], string> = {
  coupon: "סימון כמומש",
  deal: "הסתרה",
  bill: "סימון כשולם",
  charge: "הסתרה",
  delivery: "סימון כהתקבל",
  appointment: "סימון כבוצע",
  event: "סימון כבוצע",
  travel: "סימון כבוצע",
};

export function urgencyTone(date: string | null, today: string): string {
  if (!date) return "text-muted";
  const days = diffDays(today, date);
  if (days <= 7) return "text-danger";
  if (days <= 30) return "text-warn";
  return "text-ink-2";
}

/**
 * One line of a schedule. `when="time"` suits a list for a single day,
 * `when="date"` a list that mixes days.
 */
export function ItemRow({ item, today, when }: { item: Item; today: string; when: "time" | "date" }) {
  const { title, sub } = describeItem(item);
  const deadline = item.kind === "coupon" || item.kind === "bill";
  const primary =
    when === "time" ? (item.time ?? (deadline ? "מועד אחרון" : "במהלך היום")) : item.date ? relativeDay(item.date, today) : "";
  const secondary = when === "date" && item.date ? [formatShortDay(item.date), item.time].filter(Boolean).join(" · ") : null;

  return (
    <li className="flex items-center gap-3 px-3.5 py-3">
      <CategoryIcon category={KIND_TONE[item.kind]} />
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 leading-snug font-medium">{title}</p>
        {sub ? <p className="truncate text-sm text-muted">{sub}</p> : null}
      </div>
      <div className="shrink-0 text-end">
        <p
          className={`text-sm font-semibold ${when === "date" && deadline ? urgencyTone(item.date, today) : "text-ink"}`}
        >
          {primary}
        </p>
        {secondary ? <p className="text-xs text-muted">{secondary}</p> : null}
      </div>
      <form action={setItemStatusAction} className="shrink-0">
        <input type="hidden" name="id" value={item.id} />
        <input type="hidden" name="status" value="used" />
        <button
          type="submit"
          aria-label={`${DONE_LABEL[item.kind]}: ${title}`}
          title={DONE_LABEL[item.kind]}
          className="grid size-9 place-items-center rounded-full border border-line text-muted transition-colors hover:border-ok hover:text-ok"
        >
          <Check className="size-4" aria-hidden />
        </button>
      </form>
    </li>
  );
}

export function ItemList({ items, today, when }: { items: Item[]; today: string; when: "time" | "date" }) {
  return (
    <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
      {items.map((item) => (
        <ItemRow key={item.id} item={item} today={today} when={when} />
      ))}
    </ul>
  );
}
