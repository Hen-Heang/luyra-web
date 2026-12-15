"use client";

import { CalendarClock, Clock3, Repeat, Wallet } from "lucide-react";
import { FinanceMetricCard, FinanceMetricGrid } from "@/components/finance/ui/finance-primitives";
import { krw } from "@/lib/finance-format";
import { subscriptionTotals } from "@/lib/finance/subscriptions-display";
import type { DetectedSubscription } from "@/types/finance";

export function SubscriptionsSummary({ subscriptions }: { subscriptions: DetectedSubscription[] }) {
  const { activeCount, monthlyKrw, yearlyKrw, planToCancelCount } = subscriptionTotals(subscriptions);

  return (
    <FinanceMetricGrid>
      <FinanceMetricCard label="Monthly cost" value={`${krw.format(monthlyKrw)}/mo`} detail="Regular schedules only" icon={Wallet} />
      <FinanceMetricCard label="Yearly cost" value={krw.format(yearlyKrw)} detail="Estimated across the year" icon={CalendarClock} />
      <FinanceMetricCard label="Active" value={String(activeCount)} detail="Regular, not cancelled" icon={Repeat} />
      <FinanceMetricCard
        label="Marked for cancellation"
        value={String(planToCancelCount)}
        detail={planToCancelCount > 0 ? "Review and cancel these" : "Nothing pending"}
        icon={Clock3}
        tone={planToCancelCount > 0 ? "warning" : "neutral"}
      />
    </FinanceMetricGrid>
  );
}
