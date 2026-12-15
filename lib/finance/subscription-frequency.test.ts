import { describe, expect, it } from "vitest";
import { classifyFrequency, estimateYearlyCost } from "@/lib/finance/subscription-frequency";

describe("classifyFrequency", () => {
  it("accepts regular monthly payments", () => {
    expect(classifyFrequency(["2026-11-05", "2026-10-05", "2026-09-05", "2026-08-05"], [10000, 10000, 10000, 10000])).toBe("monthly");
  });
  it("accepts monthly payments with small date and amount jitter", () => {
    expect(classifyFrequency(["2026-11-07", "2026-10-04", "2026-09-04", "2026-08-02"], [10000, 10500, 9800, 10000])).toBe("monthly");
  });
  it("rejects only two payments", () => {
    expect(classifyFrequency(["2026-11-05", "2026-10-05"], [10000, 10000])).toBe("irregular");
  });
  it("rejects amounts that vary by more than 15%", () => {
    expect(classifyFrequency(["2026-11-05", "2026-10-05", "2026-09-05"], [10000, 25000, 4000])).toBe("irregular");
  });
  it("rejects uneven gaps (a shop visited twice in one month)", () => {
    expect(classifyFrequency(["2026-11-05", "2026-10-25", "2026-09-05"], [10000, 10000, 10000])).toBe("irregular");
  });
  it("detects weekly", () => {
    expect(classifyFrequency(["2026-11-22", "2026-11-15", "2026-11-08", "2026-11-01"], [5000, 5000, 5000, 5000])).toBe("weekly");
  });
  it("detects yearly", () => {
    expect(classifyFrequency(["2026-03-10", "2025-03-12", "2024-03-09"], [99000, 99000, 99000])).toBe("yearly");
  });
  it("treats unparseable dates as irregular", () => {
    expect(classifyFrequency(["nope", "2026-10-05", "2026-09-05"], [1, 1, 1])).toBe("irregular");
  });
});

describe("estimateYearlyCost", () => {
  it("multiplies by the schedule and is zero for irregular", () => {
    expect(estimateYearlyCost("irregular", 10000)).toBe(0);
    expect(estimateYearlyCost("monthly", 10000)).toBe(120000);
    expect(estimateYearlyCost("weekly", 1000)).toBe(52000);
    expect(estimateYearlyCost("yearly", 99000)).toBe(99000);
  });
  it("rounds to whole won", () => {
    expect(estimateYearlyCost("monthly", 3333.4)).toBe(40001);
  });
});
