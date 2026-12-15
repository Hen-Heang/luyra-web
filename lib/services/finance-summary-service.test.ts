import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/repositories/finance-summary-repository");

import * as repo from "@/lib/repositories/finance-summary-repository";
import { getFinanceMonthSummary, isSummaryMonth } from "@/lib/services/finance-summary-service";

// Synthetic aggregates only.
const USER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

afterEach(() => vi.resetAllMocks());

function mockEmptyExtras() {
  vi.mocked(repo.sumBudgetUse).mockResolvedValue({ budgets: 0, total_krw: "0", spent_krw: "0" });
  vi.mocked(repo.sumSavingsGoals).mockResolvedValue({ goals: 0, saved_usd: "0", target_usd: "0" });
  vi.mocked(repo.findLastTransactionChange).mockResolvedValue(null);
}

describe("getFinanceMonthSummary", () => {
  it("keeps KRW and USD separate and labels the won equivalent", async () => {
    mockEmptyExtras();
    vi.mocked(repo.sumFlowsByCurrency).mockResolvedValue([
      { currency: "KRW", type: "income", original_total: "3000000", krw_total: "3000000", entries: 1, missing_original: 0 },
      { currency: "KRW", type: "expense", original_total: "1250000", krw_total: "1250000", entries: 20, missing_original: 0 },
      { currency: "USD", type: "expense", original_total: "30.10", krw_total: "41538", entries: 2, missing_original: 0 },
    ]);

    const summary = await getFinanceMonthSummary(USER, "2026-12");

    expect(repo.sumFlowsByCurrency).toHaveBeenCalledWith(USER, "2026-12-01", "2027-01-01");
    expect(summary.period).toEqual({ month: "2026-12", start: "2026-12-01", endExclusive: "2027-01-01", timeZone: "Asia/Seoul" });
    expect(summary.currencies).toEqual([
      { currency: "KRW", totalIncome: "3000000", totalExpenses: "1250000", net: "1750000", entries: 21 },
      { currency: "USD", totalIncome: "0.00", totalExpenses: "30.10", net: "-30.10", entries: 2 },
    ]);
    expect(summary.krwEquivalent).toEqual({
      currency: "KRW",
      method: "historical_rate_per_entry",
      totalIncome: "3000000",
      totalExpenses: "1291538",
      savings: "1708462",
    });
    expect(summary.budget).toBeNull();
    expect(summary.savingsGoals).toBeNull();
    expect(summary.warnings).toEqual([]);
  });

  it("returns an empty but well-formed month", async () => {
    mockEmptyExtras();
    vi.mocked(repo.sumFlowsByCurrency).mockResolvedValue([]);
    const summary = await getFinanceMonthSummary(USER, "2026-11");
    expect(summary.currencies).toEqual([]);
    expect(summary.krwEquivalent.savings).toBe("0");
    expect(summary.lastUpdated).toBeNull();
  });

  it("computes remaining budget exactly, including overspend", async () => {
    vi.mocked(repo.sumFlowsByCurrency).mockResolvedValue([]);
    vi.mocked(repo.sumBudgetUse).mockResolvedValue({ budgets: 3, total_krw: "900000", spent_krw: "912345" });
    vi.mocked(repo.sumSavingsGoals).mockResolvedValue({ goals: 1, saved_usd: "1200.5", target_usd: "5000" });
    vi.mocked(repo.findLastTransactionChange).mockResolvedValue("2026-12-10T03:00:00.000Z");
    const summary = await getFinanceMonthSummary(USER, "2026-12");
    expect(summary.budget).toEqual({ currency: "KRW", total: "900000", spent: "912345", remaining: "-12345" });
    expect(summary.savingsGoals).toEqual({ currency: "USD", saved: "1200.50", target: "5000.00", goals: 1 });
    expect(summary.lastUpdated).toBe("2026-12-10T03:00:00.000Z");
  });

  it("warns about legacy USD rows without an original amount", async () => {
    mockEmptyExtras();
    vi.mocked(repo.sumFlowsByCurrency).mockResolvedValue([
      { currency: "USD", type: "expense", original_total: "10.00", krw_total: "28000", entries: 2, missing_original: 1 },
    ]);
    const summary = await getFinanceMonthSummary(USER, "2026-10");
    expect(summary.warnings).toHaveLength(1);
  });

  it("propagates a database failure (the route turns it into a 500)", async () => {
    mockEmptyExtras();
    vi.mocked(repo.sumFlowsByCurrency).mockRejectedValue(new Error("connection refused"));
    await expect(getFinanceMonthSummary(USER, "2026-12")).rejects.toThrow();
  });
});

describe("isSummaryMonth", () => {
  it("accepts YYYY-MM only", () => {
    expect(isSummaryMonth("2026-12")).toBe(true);
    expect(isSummaryMonth("2026-13")).toBe(false);
    expect(isSummaryMonth("2026-1")).toBe(false);
    expect(isSummaryMonth("2026-12-01")).toBe(false);
  });
});
