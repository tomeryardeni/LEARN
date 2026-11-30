import { describe, expect, it } from "vitest";
import { classifyByRules } from "@/lib/classify/rules";
import { CONFIDENT } from "@/lib/types";
import { samples } from "./samples";

const run = (name: keyof typeof samples) => classifyByRules(samples[name]);

describe("coupons the person owns", () => {
  it("reads value, code and expiry from a gift SMS", () => {
    const r = run("buyme");
    expect(r.category).toBe("coupon");
    expect(r.confidence).toBeGreaterThanOrEqual(CONFIDENT);
    expect(r.item).toMatchObject({
      kind: "coupon",
      merchant: "BUYME",
      amount: 200,
      code: "4821-7730-1195",
      date: "2027-12-31",
      url: "https://buyme.co.il/g/abc123",
    });
  });

  it("reads a gift card bought by email", () => {
    const r = run("giftCardMail");
    expect(r.category).toBe("coupon");
    expect(r.item).toMatchObject({ merchant: "שופרסל", amount: 500, code: "SH99812345", date: "2028-06-15" });
  });

  it("keeps a coupon with no expiry date", () => {
    const r = run("couponNoExpiry");
    expect(r.category).toBe("coupon");
    expect(r.item).toMatchObject({ amount: 150, code: "GC7H2K9", date: null });
  });
});

describe("promotions", () => {
  it("files a fashion sale under fashion with its deadline", () => {
    const r = run("foxSale");
    expect(r.category).toBe("deal");
    expect(r.item).toMatchObject({ kind: "deal", topic: "fashion", discount: "עד 50%", date: "2026-12-05" });
  });

  it("files an electronics newsletter with its promo code", () => {
    const r = run("kspMail");
    expect(r.category).toBe("deal");
    expect(r.item).toMatchObject({ topic: "electronics", code: "BLACK26", date: "2026-12-02", discount: "30%" });
  });

  it("treats 'today only' as expiring today", () => {
    const r = run("pizza");
    expect(r.category).toBe("deal");
    expect(r.item).toMatchObject({ topic: "food", discount: "1+1", date: "2026-11-30" });
  });

  it("does not mistake a sale on vouchers for a voucher", () => {
    expect(run("voucherPromo").category).toBe("deal");
  });

  it("does not mistake a flight sale for a booked flight", () => {
    const r = run("flightPromo");
    expect(r.category).toBe("deal");
    expect(r.item?.topic).toBe("travel");
  });
});

describe("bills and money", () => {
  it("reads the sum and due date of a utility bill", () => {
    const r = run("electricity");
    expect(r.category).toBe("bill");
    expect(r.item).toMatchObject({ kind: "bill", amount: 412.6, date: "2026-12-14", status: "active" });
  });

  it("marks a receipt as already paid", () => {
    const r = run("receipt");
    expect(r.category).toBe("bill");
    expect(r.item).toMatchObject({ amount: 86, status: "used" });
  });

  it("reads a card charge with its merchant", () => {
    const r = run("cardCharge");
    expect(r.category).toBe("money");
    expect(r.item).toMatchObject({ kind: "charge", amount: 149.9, merchant: "סופר פארם", date: "2026-11-30" });
  });

  it("files a salary deposit under money", () => {
    const r = run("salary");
    expect(r.category).toBe("money");
    expect(r.item?.amount).toBe(12450);
  });
});

describe("things with a date", () => {
  it("reads a parcel waiting for pickup", () => {
    const r = run("parcel");
    expect(r.category).toBe("delivery");
    expect(r.item).toMatchObject({ kind: "delivery", code: "RR123456789IL", date: "2026-12-10", status: "active" });
  });

  it("resolves 'tomorrow' for a courier", () => {
    const r = run("courier");
    expect(r.category).toBe("delivery");
    expect(r.item).toMatchObject({ date: "2026-12-01", time: "10:00" });
  });

  it("marks a delivered parcel as done", () => {
    const r = run("delivered");
    expect(r.category).toBe("delivery");
    expect(r.item?.status).toBe("used");
  });

  it("reads a clinic appointment", () => {
    const r = run("clinic");
    expect(r.category).toBe("appointment");
    expect(r.item).toMatchObject({ kind: "appointment", date: "2026-12-08", time: "10:30" });
  });

  it("reads a dotted date with no year when a time follows", () => {
    const r = run("garage");
    expect(r.category).toBe("appointment");
    expect(r.item).toMatchObject({ date: "2026-12-03", time: "08:00" });
  });

  it("reads a concert written with a Hebrew month", () => {
    const r = run("concert");
    expect(r.category).toBe("event");
    expect(r.item).toMatchObject({ kind: "event", date: "2026-12-17", time: "21:00", amount: 598 });
  });

  it("reads a flight", () => {
    const r = run("flight");
    expect(r.category).toBe("travel");
    expect(r.item).toMatchObject({ kind: "travel", date: "2027-01-22", time: "06:50" });
  });
});

describe("everything else", () => {
  it("recognises one-time codes", () => {
    expect(run("otp").category).toBe("otp");
    expect(run("otpEnglish").category).toBe("otp");
    expect(run("otp").item).toBeNull();
  });

  it("treats texts from people as personal, without claiming certainty", () => {
    for (const name of ["mom", "friend"] as const) {
      const r = run(name);
      expect(r.category).toBe("personal");
      expect(r.confidence).toBeLessThan(CONFIDENT);
    }
  });

  it("admits it does not know an unfamiliar notice", () => {
    const r = run("notice");
    expect(r.category).toBe("other");
    expect(r.confidence).toBeLessThan(CONFIDENT);
  });
});
