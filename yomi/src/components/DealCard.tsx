import { ExternalLink, X } from "lucide-react";
import { setItemStatusAction } from "@/app/actions";
import { relativeDay } from "@/lib/time";
import type { Item } from "@/lib/types";
import { CopyButton } from "./CopyButton";
import { urgencyTone } from "./ItemRow";

export function DealCard({ deal, today }: { deal: Item; today: string }) {
  return (
    <article className="flex gap-3 rounded-2xl border border-line bg-surface p-3.5">
      <div
        className="tone-deal grid size-14 shrink-0 place-items-center rounded-xl bg-tone/12 px-1 text-center text-[15px] leading-tight font-extrabold text-tone"
        aria-hidden={!deal.discount}
      >
        {deal.discount ?? "%"}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="truncate font-bold">{deal.merchant ?? "מבצע"}</h3>
          {deal.date ? (
            <span className={`shrink-0 text-[13px] font-semibold ${urgencyTone(deal.date, today)}`}>
              {deal.date === today ? "מסתיים היום" : `נגמר ${relativeDay(deal.date, today)}`}
            </span>
          ) : null}
        </div>
        <p className="mt-0.5 line-clamp-2 text-sm text-ink-2">{deal.title}</p>

        {deal.code || deal.url ? (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {deal.code ? <CopyButton value={deal.code} label="העתקת קוד הקופון" /> : null}
            {deal.url ? (
              <a
                href={deal.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[13px] font-medium text-accent"
              >
                למבצע
                <ExternalLink className="size-3.5" aria-hidden />
              </a>
            ) : null}
          </div>
        ) : null}
      </div>

      <form action={setItemStatusAction} className="shrink-0">
        <input type="hidden" name="id" value={deal.id} />
        <input type="hidden" name="status" value="dismissed" />
        <button
          type="submit"
          aria-label={`הסתרת המבצע של ${deal.merchant ?? "השולח"}`}
          title="לא מעניין"
          className="grid size-8 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink"
        >
          <X className="size-4" aria-hidden />
        </button>
      </form>
    </article>
  );
}
