import { Inbox, Search } from "lucide-react";
import Link from "next/link";
import { MessageCard } from "@/components/MessageCard";
import { Empty, PageHeader } from "@/components/ui";
import { authedStore } from "@/lib/auth";
import { CATEGORY_SHORT, FILING_CATEGORIES } from "@/lib/labels";
import { localDate } from "@/lib/time";
import type { Category } from "@/lib/types";

type Params = Promise<{ [key: string]: string | string[] | undefined }>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function MessagesPage({ searchParams }: { searchParams: Params }) {
  const store = await authedStore();
  const params = await searchParams;
  const category = FILING_CATEGORIES.find((c) => c === first(params.cat)) as Category | undefined;
  const query = first(params.q)?.trim().slice(0, 100) || undefined;
  const archived = first(params.view) === "archive";

  const [messages, counts] = await Promise.all([
    store.listMessages({ category, query, archived }),
    store.countByCategory(),
  ]);
  const today = localDate();
  const total = Object.values(counts).reduce((n, c) => n + (c ?? 0), 0);

  const link = (cat?: Category) => {
    const search = new URLSearchParams();
    if (cat) search.set("cat", cat);
    if (query) search.set("q", query);
    const text = search.toString();
    return text ? `/messages?${text}` : "/messages";
  };
  const tab = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm whitespace-nowrap transition-colors ${
      active ? "border-ink bg-ink font-semibold text-bg" : "border-line bg-surface text-ink-2 hover:border-ink-2"
    }`;

  return (
    <>
      <PageHeader title={archived ? "ארכיון" : "הודעות"} subtitle={archived ? undefined : `${total} הודעות ממוינות`} />

      <form action="/messages" className="relative mb-3">
        {category ? <input type="hidden" name="cat" value={category} /> : null}
        {archived ? <input type="hidden" name="view" value="archive" /> : null}
        <Search className="pointer-events-none absolute start-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted" aria-hidden />
        <input
          type="search"
          name="q"
          defaultValue={query}
          placeholder="חיפוש לפי שולח או תוכן"
          aria-label="חיפוש בהודעות"
          className="h-11 w-full rounded-full border border-line bg-surface ps-11 pe-4 text-[15px] placeholder:text-muted"
        />
      </form>

      {archived ? null : (
        <div className="scroll-row -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1">
          <Link href={link()} className={tab(!category)}>
            הכול
            <span className="text-xs opacity-70">{total}</span>
          </Link>
          {FILING_CATEGORIES.filter((c) => counts[c]).map((c) => (
            <Link key={c} href={link(c)} className={tab(category === c)}>
              {CATEGORY_SHORT[c]}
              <span className="text-xs opacity-70">{counts[c]}</span>
            </Link>
          ))}
        </div>
      )}

      {messages.length > 0 ? (
        <div className="space-y-2.5">
          {messages.map((message) => (
            <MessageCard key={message.id} message={message} today={today} />
          ))}
        </div>
      ) : (
        <Empty
          icon={Inbox}
          title={query ? `לא נמצאו הודעות עבור "${query}"` : archived ? "הארכיון ריק" : "עדיין אין הודעות"}
          hint={query || archived ? undefined : "אחרי חיבור המייל וה-SMS בהגדרות, ההודעות יופיעו כאן ממוינות."}
        />
      )}

      <p className="mt-6 text-center text-sm">
        <Link href={archived ? "/messages" : "/messages?view=archive"} className="text-muted underline-offset-4 hover:underline">
          {archived ? "חזרה להודעות" : "לארכיון"}
        </Link>
      </p>
    </>
  );
}
