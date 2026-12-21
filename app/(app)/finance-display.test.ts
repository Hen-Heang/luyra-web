import { createElement, type FC, type ReactNode } from "react";
import { Tags } from "lucide-react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BudgetSummary } from "@/components/finance/budgets/budget-summary";
import { AnalyticsSummaryCards } from "@/components/finance/analytics/analytics-summary";
import { SavingsSummary } from "@/components/finance/savings/savings-summary";
import { SubscriptionsSummary } from "@/components/finance/subscriptions/subscriptions-summary";
import {
  ActiveFilterChips,
  EMPTY_FILTERS,
  activeFilterCount,
} from "@/components/finance/transactions/transaction-filter-sheet";
import { SettingsGroup, SettingsRow } from "@/components/finance/settings/settings-row";
import type { BudgetPerformance, Category, DetectedSubscription, MonthTotals, PaymentMethod, SavingsGoal } from "@/types/finance";

// The v2 simplification replaced grids of metric tiles with single cards.
// These tests pin that every figure the old tiles showed is still rendered,
// computed the same way, from synthetic data only.

const render = (element: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(element);

function budget(partial: Partial<BudgetPerformance>): BudgetPerformance {
  return {
    categoryId: "c",
    categoryName: "Category",
    categoryIcon: null,
    categoryColor: null,
    budgetKrw: 100_000,
    spentKrw: 0,
    remainingKrw: 100_000,
    usagePct: 0,
    overBudget: false,
    status: "ok",
    ...partial,
  };
}

describe("BudgetSummary", () => {
  it("shows remaining, spent of total, category count and attention count", () => {
    const html = render(
      createElement(BudgetSummary, {
        performance: [
          budget({ categoryId: "a", budgetKrw: 450_000, spentKrw: 181_600 }),
          budget({ categoryId: "b", budgetKrw: 120_000, spentKrw: 150_000, status: "exceeded" }),
        ],
      })
    );
    expect(html).toContain("Left to spend");
    expect(html).toContain("₩238,400");
    expect(html).toContain("₩331,600 of ₩570,000");
    expect(html).toContain("2 categories");
    expect(html).toContain("1 needs attention");
  });

  it("switches to over budget with the absolute overage", () => {
    const html = render(createElement(BudgetSummary, { performance: [budget({ budgetKrw: 100_000, spentKrw: 130_000, status: "exceeded" })] }));
    expect(html).toContain("Over budget");
    expect(html).toContain("₩30,000");
    expect(html).not.toContain("-₩30,000");
  });
});

describe("AnalyticsSummaryCards", () => {
  const totals: MonthTotals = {
    totalIncomeKrw: 3_650_000,
    totalExpenseKrw: 1_647_500,
    netCashFlowKrw: 2_002_500,
    savingsRatePct: 54.9,
    transactionCount: 41,
    incomeTransactionCount: 3,
    expenseTransactionCount: 38,
  };

  it("keeps all four totals", () => {
    const html = render(createElement(AnalyticsSummaryCards, { totals }));
    expect(html).toContain("₩3,650,000");
    expect(html).toContain("₩1,647,500");
    expect(html).toContain("+₩2,002,500");
    expect(html).toContain("54.9%");
    expect(html).toContain("41 transactions");
  });

  it("shows a dash instead of a rate when there is no income", () => {
    const html = render(createElement(AnalyticsSummaryCards, { totals: { ...totals, totalIncomeKrw: 0, netCashFlowKrw: -1_647_500, savingsRatePct: 0 } }));
    expect(html).toContain("—");
    expect(html).toContain("-₩1,647,500");
  });
});

describe("SavingsSummary", () => {
  it("shows total saved, overall progress, target and goals reached", () => {
    const goal = (id: string, currentUsd: number, targetUsd: number) => ({ id, name: id, currentUsd, targetUsd }) as unknown as SavingsGoal;
    const html = render(createElement(SavingsSummary, { goals: [goal("a", 3_150, 6_000), goal("b", 2_000, 2_000)] }));
    expect(html).toContain("$5,150.00");
    expect(html).toContain("64% of $8,000.00");
    expect(html).toContain("2 goals");
    expect(html).toContain("1 reached");
  });
});

describe("SubscriptionsSummary", () => {
  it("leads with monthly cost and keeps yearly, active and to-cancel", () => {
    const sub = (partial: Partial<DetectedSubscription>) =>
      ({
        key: partial.name,
        frequency: "monthly",
        status: "keep",
        latestAmountKrw: 10_000,
        averageAmountKrw: 10_000,
        estimatedYearlyCostKrw: 120_000,
        regular: true,
        ...partial,
      }) as unknown as DetectedSubscription;
    const html = render(
      createElement(SubscriptionsSummary, {
        subscriptions: [sub({ name: "A" }), sub({ name: "B", status: "plan_to_cancel" })],
      })
    );
    expect(html).toContain("Monthly cost");
    expect(html).toContain("/mo");
    expect(html).toContain("Yearly");
    expect(html).toContain("Active");
    expect(html).toContain("To cancel");
  });
});

describe("transaction filters", () => {
  const categories = [{ id: "cat-1", name: "Groceries" }] as Category[];
  const paymentMethods = [{ id: "pm-2", name: "Credit card" }] as PaymentMethod[];

  it("counts category, method, amount range and sort as one each", () => {
    expect(activeFilterCount(EMPTY_FILTERS)).toBe(0);
    expect(activeFilterCount({ ...EMPTY_FILTERS, categoryId: "cat-1", amountMin: 1000, amountMax: 5000 })).toBe(2);
    expect(activeFilterCount({ categoryId: "cat-1", paymentMethodId: "pm-2", amountMin: 1, amountMax: undefined, sort: "amount_desc" })).toBe(4);
  });

  it("renders a removable chip per active filter and Clear all when there are several", () => {
    const html = render(
      createElement(ActiveFilterChips, {
        filters: { ...EMPTY_FILTERS, categoryId: "cat-1", paymentMethodId: "pm-2" },
        onChange: () => {},
        categories,
        paymentMethods,
      })
    );
    expect(html).toContain('aria-label="Remove filter: Groceries"');
    expect(html).toContain('aria-label="Remove filter: Credit card"');
    expect(html).toContain("Clear all");
  });

  it("renders nothing when no filter is active", () => {
    expect(render(createElement(ActiveFilterChips, { filters: EMPTY_FILTERS, onChange: () => {}, categories, paymentMethods }))).toBe("");
  });
});

describe("Settings rows", () => {
  it("renders link rows with their current value and button rows for panels", () => {
    const html = render(
      createElement(
        // Children go in as arguments; the cast lets the props object omit them.
        SettingsGroup as FC<{ title: string; children?: ReactNode }>,
        { title: "Finance" },
        createElement(SettingsRow, { icon: Tags, title: "Categories", value: "20 categories", href: "/finance/settings/categories" }),
        createElement(SettingsRow, { icon: Tags, title: "Budget preferences", value: "₩1,800,000 limit", onClick: () => {} })
      )
    );
    expect(html).toContain('href="/finance/settings/categories"');
    expect(html).toContain("20 categories");
    expect(html).toMatch(/<button[^>]*type="button"[^>]*>[\s\S]*Budget preferences/);
  });
});
