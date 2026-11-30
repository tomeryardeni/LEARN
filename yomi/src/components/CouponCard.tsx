import { ExternalLink, RotateCcw } from "lucide-react";
import { setItemStatusAction } from "@/app/actions";
import { formatMoney } from "@/lib/labels";
import { formatShortDay, relativeDay } from "@/lib/time";
import type { Item } from "@/lib/types";
import { isPast } from "@/lib/views";
import { CopyButton } from "./CopyButton";
import { urgencyTone } from "./ItemRow";

export function CouponCard({ coupon, today }: { coupon: Item; today: string }) {
  const expired = isPast(coupon, today);
  const usable = coupon.status === "active" && !expired;

  return (
    <article className={`ticket ${usable ? "" : "opacity-70"}`}>
      <div className="min-w-0 p-4">
        <h3 className="truncate text-lg leading-tight font-bold">{coupon.merchant ?? "שובר"}</h3>
        <p className="mt-0.5 line-clamp-2 text-sm text-muted">{coupon.title}</p>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {coupon.code ? <CopyButton value={coupon.code} label="העתקת קוד השובר" /> : null}
          {coupon.url ? (
            <a
              href={coupon.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[13px] font-medium text-accent"
            >
              למימוש
              <ExternalLink className="size-3.5" aria-hidden />
            </a>
          ) : null}
        </div>

        <form action={setItemStatusAction} className="mt-3">
          <input type="hidden" name="id" value={coupon.id} />
          <input type="hidden" name="status" value={coupon.status === "active" ? "used" : "active"} />
          {coupon.status === "active" ? (
            expired ? null : (
              <button
                type="submit"
                className="rounded-full border border-line px-3 py-1 text-[13px] font-medium text-ink-2 transition-colors hover:border-ok hover:text-ok"
              >
                מימשתי
              </button>
            )
          ) : (
            <button type="submit" className="inline-flex items-center gap-1 text-[13px] font-medium text-accent">
              <RotateCcw className="size-3.5" aria-hidden />
              החזרה לפעילים
            </button>
          )}
        </form>
      </div>

      <div className="ticket-stub flex w-[7.25rem] flex-col items-center justify-center gap-1 px-2 py-4 text-center">
        <p className="tone-coupon text-[26px] leading-none font-extrabold text-tone">
          {coupon.amount !== null ? formatMoney(coupon.amount) : "—"}
        </p>
        {coupon.status !== "active" ? (
          <p className="text-xs font-medium text-muted">מומש</p>
        ) : coupon.date ? (
          <>
            <p className={`text-[13px] font-semibold ${expired ? "text-muted" : urgencyTone(coupon.date, today)}`}>
              {expired ? "פג תוקף" : relativeDay(coupon.date, today)}
            </p>
            <p className="text-xs text-muted">עד {formatShortDay(coupon.date)}</p>
          </>
        ) : (
          <p className="text-xs text-muted">ללא תאריך תפוגה</p>
        )}
      </div>
    </article>
  );
}
