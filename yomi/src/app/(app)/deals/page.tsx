import { Tag } from "lucide-react";
import Link from "next/link";
import { DealCard } from "@/components/DealCard";
import { Empty, PageHeader, Section } from "@/components/ui";
import { authedStore } from "@/lib/auth";
import { TOPIC_LABEL } from "@/lib/labels";
import { localDate } from "@/lib/time";
import { dealsView } from "@/lib/views";

type Params = Promise<{ [key: string]: string | string[] | undefined }>;

export default async function DealsPage({ searchParams }: { searchParams: Params }) {
  const store = await authedStore();
  const today = localDate();
  const groups = dealsView(await store.listItems(), today);
  const { topic } = await searchParams;
  const selected = groups.find((g) => g.topic === topic);
  const shown = selected ? [selected] : groups;
  const total = groups.reduce((n, g) => n + g.deals.length, 0);

  const tab = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm whitespace-nowrap transition-colors ${
      active ? "border-ink bg-ink font-semibold text-bg" : "border-line bg-surface text-ink-2 hover:border-ink-2"
    }`;

  return (
    <>
      <PageHeader title="מבצעים" subtitle={total > 0 ? `${total} מבצעים בתוקף, לפי נושא` : "מבצעים שנשלחו אליך, לפי נושא"} />

      {groups.length > 1 ? (
        <div className="scroll-row -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1">
          <Link href="/deals" className={tab(!selected)}>
            הכול
            <span className="text-xs opacity-70">{total}</span>
          </Link>
          {groups.map((g) => (
            <Link key={g.topic} href={`/deals?topic=${g.topic}`} className={tab(selected?.topic === g.topic)}>
              {TOPIC_LABEL[g.topic]}
              <span className="text-xs opacity-70">{g.deals.length}</span>
            </Link>
          ))}
        </div>
      ) : null}

      {shown.length > 0 ? (
        shown.map((group) => (
          <Section key={group.topic} title={TOPIC_LABEL[group.topic]} count={group.deals.length}>
            <div className="space-y-2.5">
              {group.deals.map((deal) => (
                <DealCard key={deal.id} deal={deal} today={today} />
              ))}
            </div>
          </Section>
        ))
      ) : (
        <Empty icon={Tag} title="אין מבצעים בתוקף כרגע" hint="מבצע שפג תוקפו יורד מהרשימה לבד." />
      )}
    </>
  );
}
