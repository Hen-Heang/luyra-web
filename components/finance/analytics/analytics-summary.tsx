"use client";

import { krw } from "@/lib/finance-format";
import { cn } from "@/lib/utils";
import type { MonthTotals } from "@/types/finance";

function signedAmount(value: number): string {
  if (value > 0) return `+${krw.format(value)}`;
  return krw.format(value);
}

/** The month's four totals in one compact card (2 × 2 on phones, one row from sm up). */
export function AnalyticsSummaryCards({ totals }: { totals: MonthTotals }) {
  const items = [
    { label: "Income", value: krw.format(totals.totalIncomeKrw), className: "text-income" },
    { label: "Expenses", value: krw.format(totals.totalExpenseKrw), className: "text-foreground" },
    {
      label: "Net cash flow",
      value: signedAmount(totals.netCashFlowKrw),
      className: totals.netCashFlowKrw > 0 ? "text-income" : totals.netCashFlowKrw < 0 ? "text-destructive" : "text-foreground",
    },
    {
      label: "Savings rate",
      value: totals.totalIncomeKrw > 0 ? `${totals.savingsRatePct}%` : "—",
      className: totals.savingsRatePct >= 0 ? "text-foreground" : "text-destructive",
    },
  ];

  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border bg-border sm:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className="bg-card p-3.5 sm:p-4">
          <dt className="text-xs text-muted-foreground">{item.label}</dt>
          <dd className={cn("money mt-1 [overflow-wrap:anywhere] text-lg font-semibold tracking-tight", item.className)}>{item.value}</dd>
        </div>
      ))}
      <p className="sr-only">{totals.transactionCount} transactions this month.</p>
    </dl>
  );
}
