import { describe, expect, it } from "vitest";
import { budgetHeadlineStatus, savingsRateReadout } from "@/lib/finance/overview-display";

describe("savingsRateReadout", () => {
  it("says too early before day 7 of the current month", () => {
    expect(savingsRateReadout(3_000_000, -340, 2)).toEqual({ kind: "too_early" });
  });
  it("says too early when there is no income yet", () => {
    expect(savingsRateReadout(0, 0, 20)).toEqual({ kind: "too_early" });
  });
  it("shows the rate from day 7, and always for finished months", () => {
    expect(savingsRateReadout(3_000_000, 31, 7)).toEqual({ kind: "rate", text: "31%" });
    expect(savingsRateReadout(3_000_000, -5, null)).toEqual({ kind: "rate", text: "-5%" });
  });
  it("never shows NaN", () => {
    expect(savingsRateReadout(1, Number.NaN, null)).toEqual({ kind: "too_early" });
  });
});

describe("budgetHeadlineStatus", () => {
  it("colours by the total, not by one category", () => {
    expect(budgetHeadlineStatus(500_000, 1_000_000)).toBe("ok");
    expect(budgetHeadlineStatus(900_000, 1_000_000)).toBe("near_limit");
    expect(budgetHeadlineStatus(1_000_001, 1_000_000)).toBe("exceeded");
  });
  it("is calm when nothing is budgeted", () => {
    expect(budgetHeadlineStatus(10_000, 0)).toBe("ok");
  });
});
