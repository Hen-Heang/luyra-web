import { describe, expect, it } from "vitest";
import { formatLastCharge, sortSubscriptions, splitSubscriptions, subscriptionTotals } from "@/lib/finance/subscriptions-display";
import type { DetectedSubscription } from "@/types/finance";

function sub(key: string, frequency: DetectedSubscription["frequency"], status: DetectedSubscription["status"], yearly: number): DetectedSubscription {
  return {
    key,
    name: key,
    categoryName: null,
    categoryIcon: null,
    categoryColor: null,
    latestAmountKrw: 0,
    averageAmountKrw: 0,
    occurrenceCount: 3,
    lastPaymentDate: "2026-12-01",
    frequency,
    estimatedYearlyCostKrw: yearly,
    status,
  };
}

const list = [
  sub("music", "monthly", "review", 120_000),
  sub("cloud", "yearly", "plan_to_cancel", 99_000),
  sub("cafe", "irregular", "review", 0),
  sub("gym", "irregular", "keep", 0),
  sub("old", "monthly", "cancelled", 60_000),
  sub("ignored", "irregular", "cancelled", 0),
];

describe("subscriptions display", () => {
  it("splits regular and kept items from possible ones, hiding ignored irregulars", () => {
    const { confirmed, possible } = splitSubscriptions(list);
    expect(confirmed.map((s) => s.key)).toEqual(["music", "cloud", "gym", "old"]);
    expect(possible.map((s) => s.key)).toEqual(["cafe"]);
  });

  it("totals only regular, not-cancelled subscriptions", () => {
    expect(subscriptionTotals(list)).toEqual({ activeCount: 2, monthlyKrw: 10_000 + 8_250, yearlyKrw: 219_000, planToCancelCount: 1 });
  });

  it("sinks cancelled items and keeps the rest in order", () => {
    expect(sortSubscriptions(list).map((s) => s.key)).toEqual(["music", "cloud", "cafe", "gym", "old", "ignored"]);
  });

  it("formats dates and passes through junk", () => {
    expect(formatLastCharge("2026-11-03")).toBe("Nov 3, 2026");
    expect(formatLastCharge("soon")).toBe("soon");
  });
});
