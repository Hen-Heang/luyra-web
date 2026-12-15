"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FinanceSection } from "@/components/finance/ui/finance-primitives";
import { ReviewNextMonthPlan } from "@/components/finance/review/review-next-month-plan";
import { getReviewSummary } from "@/lib/api/finance";
import { monthKeyLabel } from "@/lib/finance-cron-time";
import { monthKey } from "@/lib/finance-month";

/**
 * Next-month planning on the Budget screen: the suggested budgets for this
 * month, built from last month's review (the same plan Monthly review shows).
 * Shown only when viewing the current month and a plan exists; nothing
 * changes until the user selects budgets and confirms. Any failure hides the
 * section — the budget list stays usable.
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
    <FinanceSection
      id="budgets-next-month-plan"
      title={`Plan for ${monthKeyLabel(plan.planMonth)}`}
      description="Suggested budgets from your recent spending. Nothing changes until you confirm."
    >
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
    </FinanceSection>
  );
}
