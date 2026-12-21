"use client";

import { FinanceProgress } from "@/components/finance/ui/finance-primitives";
import { krw } from "@/lib/finance-format";
import { cn } from "@/lib/utils";
import type { BudgetPerformance } from "@/types/finance";

/** One card: what is left, spent of total, and how many budgets need a look. */
export function BudgetSummary({ performance }: { performance: BudgetPerformance[] }) {
  const totalBudgetKrw = performance.reduce((sum, budget) => sum + budget.budgetKrw, 0);
  const totalSpentKrw = performance.reduce((sum, budget) => sum + budget.spentKrw, 0);
  const remainingKrw = totalBudgetKrw - totalSpentKrw;
  const attentionCount = performance.filter((budget) => budget.status !== "ok").length;
  const usagePct = totalBudgetKrw > 0 ? Math.round((totalSpentKrw / totalBudgetKrw) * 100) : 0;
  const over = remainingKrw < 0;

  return (
    <div className="rounded-2xl border bg-card p-4 sm:p-5">
      <p className="text-sm text-muted-foreground">{over ? "Over budget" : "Left to spend"}</p>
      <p className={cn("money mt-1 text-3xl font-semibold tracking-tight", over ? "text-destructive" : "text-foreground")}>
        {krw.format(Math.abs(remainingKrw))}
      </p>
      <div className="mt-4">
        <FinanceProgress value={usagePct} label={`Total budget ${usagePct}% used`} tone={over ? "expense" : usagePct >= 80 ? "warning" : "positive"} />
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span className="money">
          {krw.format(totalSpentKrw)} of {krw.format(totalBudgetKrw)} · {performance.length} categor{performance.length === 1 ? "y" : "ies"}
        </span>
        <span className={cn("font-medium", attentionCount > 0 ? "text-warning" : "text-income")}>
          {attentionCount > 0 ? `${attentionCount} need${attentionCount === 1 ? "s" : ""} attention` : "All healthy"}
        </span>
      </div>
    </div>
  );
}
