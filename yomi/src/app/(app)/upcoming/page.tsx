import { CalendarDays } from "lucide-react";
import { ItemList } from "@/components/ItemRow";
import { Empty, PageHeader, Section } from "@/components/ui";
import { authedStore } from "@/lib/auth";
import { diffDays, formatLongDay, localDate, relativeDay } from "@/lib/time";
import { agenda, groupByDay } from "@/lib/views";

export default async function UpcomingPage() {
  const store = await authedStore();
  const items = await store.listItems();
  const today = localDate();

  const days = groupByDay(agenda(items, today));
  const overdue = items
    .filter((i) => i.kind === "bill" && i.status === "active" && i.date !== null && i.date < today)
    .sort((a, b) => a.date!.localeCompare(b.date!));
  const waiting = items.filter(
    (i) =>
      i.kind === "delivery" && i.status === "active" && i.date === null && diffDays(localDate(i.receivedAt), today) <= 10,
  );
  const empty = days.length === 0 && overdue.length === 0 && waiting.length === 0;

  return (
    <>
      <PageHeader title="לוח" subtitle="תורים, אירועים, משלוחים ותשלומים שלפניך" />

      {overdue.length > 0 ? (
        <Section title="חשבונות שעבר מועדם" count={overdue.length}>
          <ItemList items={overdue} today={today} when="date" />
        </Section>
      ) : null}

      {days.map((day) => (
        <Section
          key={day.date}
          title={
            diffDays(today, day.date) <= 2
              ? `${relativeDay(day.date, today)} · ${formatLongDay(day.date)}`
              : formatLongDay(day.date)
          }
        >
          <ItemList items={day.items} today={today} when="time" />
        </Section>
      ))}

      {waiting.length > 0 ? (
        <Section title="משלוחים בדרך, בלי תאריך" count={waiting.length}>
          <ItemList items={waiting} today={today} when="date" />
        </Section>
      ) : null}

      {empty ? (
        <Empty
          icon={CalendarDays}
          title="הלוח ריק"
          hint="תור, כרטיס להופעה, טיסה, חשבון לתשלום או משלוח שיגיעו בהודעה יופיעו כאן לפי תאריך."
        />
      ) : null}
    </>
  );
}
