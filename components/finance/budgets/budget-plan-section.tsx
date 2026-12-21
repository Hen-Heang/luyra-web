"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, Sparkles } from "lucide-react";
import { ReviewNextMonthPlan } from "@/components/finance/review/review-next-month-plan";
import { getReviewSummary } from "@/lib/api/finance";
import { monthKeyLabel } from "@/lib/finance-cron-time";
import { monthKey } from "@/lib/finance-month";
import { cn } from "@/lib/utils";
import type { NextMonthBudgetPlan } from "@/types/finance";

/**
 * Next-month planning on the Budget screen: the suggested budgets for this
 * month, built from last month's review (the same plan Monthly review shows).
 * Shown only when viewing the current month and a plan exists; nothing
 * changes until the user selects budgets and confirms. Any failure hides the
 * section — the budget list stays usable. Collapsed to one line until opened,
 * so it never competes with the month's actual budgets.
 */
export function BudgetPlanSection() {
  const lastMonth = monthKey(-1);
  const [appliedCount, setAppliedCount] = useState<number | null>(null);
  const review = useQuery({
    queryKey: ["finance", "review", lastMonth],
    queryFn: () => getReviewSummary(lastMonth),
    retry: false,
  });
  const plan = review.data?.nextMonthPlan;
  if (!plan) return null;

  return (
    <PlanDisclosure id="budgets-next-month-plan" plan={plan}>
      <ReviewNextMonthPlan
        key={review.dataUpdatedAt}
        month={review.data!.month}
        plan={plan}
        appliedCount={appliedCount}
        onApplied={(count) => {
          setAppliedCount(count);
          void review.refetch();
        }}
      />
    </PlanDisclosure>
  );
}

/**
 * A plan collapsed to one line (month, suggestion count, projected savings
 * rate). Its content, including the Apply confirmation, renders only when
 * opened. Shared by Budget and Monthly review.
 */
export function PlanDisclosure({ id, plan, children }: { id: string; plan: NextMonthBudgetPlan; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const count = plan.recommendations.length;
  const summary =
    count === 0
      ? "No changes suggested"
      : `${count} suggestion${count === 1 ? "" : "s"}${plan.projectedSavingsRatePct !== null ? ` · ${plan.projectedSavingsRatePct}% projected savings` : ""}`;

  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="rounded-2xl border bg-card">
      <h2 id={`${id}-heading`} className="m-0">
        <button
          type="button"
          onClick={() => setOpen((current) => !current)}
          aria-expanded={open}
          aria-controls={`${id}-body`}
          className="flex min-h-14 w-full items-center gap-3 rounded-2xl px-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand/12 text-brand-text">
            <Sparkles className="size-4" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Plan for {monthKeyLabel(plan.planMonth)}</span>
            <span className="block truncate text-xs font-normal text-muted-foreground">{summary}</span>
          </span>
          <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden="true" />
        </button>
      </h2>
      {open && (
        <div id={`${id}-body`} className="border-t px-4 pt-3 pb-4">
          <p className="mb-3 text-xs text-muted-foreground">Suggested budgets from your recent spending. Nothing changes until you confirm.</p>
          {children}
        </div>
      )}
    </section>
  );
}
