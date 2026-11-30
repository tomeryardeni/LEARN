import { CalendarCheck } from "lucide-react";
import Link from "next/link";
import { ItemList } from "@/components/ItemRow";
import { Card, Chip, PageHeader, Section } from "@/components/ui";
import { authedStore } from "@/lib/auth";
import { CATEGORY_SHORT, FILING_CATEGORIES, formatMoney, TOPIC_LABEL } from "@/lib/labels";
import { formatLongDay, greeting, localDate } from "@/lib/time";
import { agenda, attention, couponsView, dealsView, monthSpend, unpaidBills, withinDays } from "@/lib/views";

function Stat({ href, label, value, hint }: { href: string; label: string; value: string; hint: string }) {
  return (
    <Link href={href} className="rounded-2xl border border-line bg-surface p-3 transition-colors hover:border-ink-2">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 text-[22px] leading-none font-extrabold tracking-tight">
        {value}
      </p>
      <p className="mt-1.5 truncate text-xs text-muted">{hint}</p>
    </Link>
  );
}

export default async function TodayPage() {
  const store = await authedStore();
  const [items, counts] = await Promise.all([store.listItems(), store.countByCategory()]);

  const now = new Date();
  const today = localDate(now);
  const upcoming = agenda(items, today);
  const todays = upcoming.filter((i) => i.date === today);
  const flagged = attention(items, today).filter((i) => i.date !== today);
  const flaggedIds = new Set(flagged.map((i) => i.id));
  const week = withinDays(upcoming, today, 1, 7).filter((i) => !flaggedIds.has(i.id));
  const coupons = couponsView(items, today);
  const bills = unpaidBills(items);
  const spend = monthSpend(items, today);
  const deals = dealsView(items, today);
  const dealCount = deals.reduce((n, g) => n + g.deals.length, 0);
  const filed = FILING_CATEGORIES.filter((c) => counts[c]);

  return (
    <>
      <PageHeader title={greeting(now)} subtitle={formatLongDay(today)} />

      <div className="mb-7 grid grid-cols-3 gap-2.5">
        <Stat
          href="/upcoming"
          label="להיום"
          value={String(todays.length)}
          hint={todays.length === 1 ? "דבר אחד בלו״ז" : "דברים בלו״ז"}
        />
        <Stat
          href="/coupons"
          label="בקופונים"
          value={formatMoney(coupons.total, { round: true })}
          hint={`${coupons.active.length} שוברים פעילים`}
        />
        <Stat
          href="/upcoming"
          label="לתשלום"
          value={formatMoney(bills.total, { round: true })}
          hint={`${bills.bills.length} חשבונות`}
        />
      </div>

      <Section title="היום">
        {todays.length > 0 ? (
          <ItemList items={todays} today={today} when="time" />
        ) : (
          <Card className="flex items-center gap-3 px-4 py-4 text-ink-2">
            <CalendarCheck className="size-5 text-muted" aria-hidden />
            אין שום דבר קבוע להיום
          </Card>
        )}
      </Section>

      {flagged.length > 0 ? (
        <Section title="כדאי לטפל בקרוב" count={flagged.length}>
          <ItemList items={flagged} today={today} when="date" />
        </Section>
      ) : null}

      {week.length > 0 ? (
        <Section title="בשבוע הקרוב" href="/upcoming" hrefLabel="כל הלוח">
          <ItemList items={week} today={today} when="date" />
        </Section>
      ) : null}

      {dealCount > 0 ? (
        <Section title="מבצעים פעילים" count={dealCount} href="/deals" hrefLabel="לכל המבצעים">
          <Card className="flex flex-wrap gap-2 p-3.5">
            {deals.map((group) => (
              <Link key={group.topic} href={`/deals?topic=${group.topic}`}>
                <Chip tone="deal" className="px-3 py-1 text-[13px]">
                  {TOPIC_LABEL[group.topic]}
                  <span className="font-normal opacity-80">{group.deals.length}</span>
                </Chip>
              </Link>
            ))}
          </Card>
        </Section>
      ) : null}

      {spend.count > 0 ? (
        <Section title="החודש בכרטיס">
          <Card className="flex items-baseline justify-between px-4 py-3.5">
            <p className="text-[22px] font-extrabold tracking-tight">
              {formatMoney(spend.total)}
            </p>
            <Link href="/messages?cat=money" className="text-sm text-muted">
              {spend.count} עסקאות
            </Link>
          </Card>
        </Section>
      ) : null}

      {filed.length > 0 ? (
        <Section title="ההודעות שלך לפי סוג" href="/messages" hrefLabel="לכל ההודעות">
          <div className="flex flex-wrap gap-2">
            {filed.map((category) => (
              <Link key={category} href={`/messages?cat=${category}`}>
                <Chip tone={category} className="px-3 py-1 text-[13px]">
                  {CATEGORY_SHORT[category]}
                  <span className="font-normal opacity-80">{counts[category]}</span>
                </Chip>
              </Link>
            ))}
          </div>
        </Section>
      ) : null}
    </>
  );
}
