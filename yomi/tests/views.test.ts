import { describe, expect, it } from "vitest";
import { classifyByRules } from "@/lib/classify/rules";
import { demoMessages } from "@/lib/demo";
import type { Item } from "@/lib/types";
import { localDate } from "@/lib/time";
import { agenda, attention, couponsView, dealsView, monthSpend, unpaidBills } from "@/lib/views";

const now = new Date("2026-11-30T07:15:00.000Z");
const today = localDate(now);

const items: Item[] = demoMessages(now).flatMap((raw, index) => {
  const c = classifyByRules(raw);
  if (!c.item) return [];
  return [
    {
      ...c.item,
      id: `item-${index}`,
      messageId: `message-${index}`,
      createdAt: raw.receivedAt,
      sender: raw.sender,
      source: raw.source,
      receivedAt: raw.receivedAt,
    },
  ];
});

describe("the demo week, as the screens see it", () => {
  it("adds up the coupons that can still be used, soonest expiry first", () => {
    const view = couponsView(items, today);
    expect(view.active.map((c) => c.amount)).toEqual([200, 100, 500, 150]);
    expect(view.total).toBe(950);
    expect(view.active[0].date).toBe("2026-12-09");
    expect(view.active[3].date).toBeNull();
  });

  it("groups promotions by topic", () => {
    const topics = dealsView(items, today).map((g) => g.topic);
    expect(topics).toEqual(expect.arrayContaining(["fashion", "electronics", "food", "travel", "beauty", "home"]));
  });

  it("puts today's appointment and delivery on today's agenda", () => {
    const todays = agenda(items, today).filter((i) => i.date === today);
    expect(todays.map((i) => i.kind).sort()).toEqual(["appointment", "delivery"]);
    expect(todays[0].time).toBe("14:00");
  });

  it("flags the bill due this week and the coupon about to expire", () => {
    const flagged = attention(items, today).map((i) => `${i.kind}:${i.date}`);
    expect(flagged).toContain("bill:2026-12-03");
    expect(flagged).toContain("coupon:2026-12-09");
    expect(flagged).not.toContain("bill:2026-12-16");
  });

  it("totals unpaid bills without counting receipts", () => {
    expect(unpaidBills(items).total).toBeCloseTo(1696.6);
  });

  it("totals this month's card charges", () => {
    const spend = monthSpend(items, today);
    expect(spend.count).toBe(3);
    expect(spend.total).toBeCloseTo(786.1);
  });
});
