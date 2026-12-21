"use client";

import { FinanceProgress } from "@/components/finance/ui/finance-primitives";
import { usd } from "@/lib/finance-format";
import type { SavingsGoal } from "@/types/finance";

/** One card: total saved toward the combined target, and goals reached. */
export function SavingsSummary({ goals }: { goals: SavingsGoal[] }) {
  const totalSavedUsd = goals.reduce((sum, goal) => sum + goal.currentUsd, 0);
  const totalTargetUsd = goals.reduce((sum, goal) => sum + goal.targetUsd, 0);
  const overallPct = totalTargetUsd > 0 ? Math.round((totalSavedUsd / totalTargetUsd) * 100) : 0;
  const reachedCount = goals.filter((goal) => goal.targetUsd > 0 && goal.currentUsd >= goal.targetUsd).length;

  return (
    <div className="rounded-2xl border bg-card p-4 sm:p-5">
      <p className="text-sm text-muted-foreground">Total saved</p>
      <p className="money mt-1 text-3xl font-semibold tracking-tight">{usd.format(totalSavedUsd)}</p>
      <div className="mt-4">
        <FinanceProgress value={overallPct} label={`Savings ${overallPct}% of combined targets`} tone={overallPct >= 100 ? "positive" : "neutral"} />
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span className="money">
          {overallPct}% of {usd.format(totalTargetUsd)} · {goals.length} goal{goals.length === 1 ? "" : "s"}
        </span>
        <span className={reachedCount > 0 ? "font-medium text-income" : undefined}>
          {reachedCount > 0 ? `${reachedCount} reached` : "None reached yet"}
        </span>
      </div>
    </div>
  );
}
