import { Ticket } from "lucide-react";
import { CouponCard } from "@/components/CouponCard";
import { Empty, PageHeader } from "@/components/ui";
import { authedStore } from "@/lib/auth";
import { formatMoney } from "@/lib/labels";
import { localDate } from "@/lib/time";
import { couponsView } from "@/lib/views";

export default async function CouponsPage() {
  const store = await authedStore();
  const today = localDate();
  const { active, done, total } = couponsView(await store.listItems(), today);

  return (
    <>
      <PageHeader
        title="קופונים"
        subtitle={
          active.length > 0 ? `${formatMoney(total)} ב-${active.length} שוברים פעילים` : "שוברים וגיפט קארדים שקיבלת או קנית"
        }
      />

      {active.length > 0 ? (
        <div className="space-y-3">
          {active.map((coupon) => (
            <CouponCard key={coupon.id} coupon={coupon} today={today} />
          ))}
        </div>
      ) : (
        <Empty
          icon={Ticket}
          title="אין שוברים פעילים"
          hint="שובר או גיפט קארד שיגיע במייל או ב-SMS יופיע כאן עם הסכום ותאריך התפוגה."
        />
      )}

      {done.length > 0 ? (
        <details className="mt-7">
          <summary className="px-1 text-[13px] font-semibold tracking-wide text-muted">
            מומשו או שפג תוקפם <span className="font-normal">{done.length}</span>
          </summary>
          <div className="mt-3 space-y-3">
            {done.map((coupon) => (
              <CouponCard key={coupon.id} coupon={coupon} today={today} />
            ))}
          </div>
        </details>
      ) : null}
    </>
  );
}
