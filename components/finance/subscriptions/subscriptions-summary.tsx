"use client";

import { krw } from "@/lib/finance-format";
import { subscriptionTotals } from "@/lib/finance/subscriptions-display";
import type { DetectedSubscription } from "@/types/finance";

/** One card: monthly cost first, then yearly estimate, active and to-cancel counts. */
export function SubscriptionsSummary({ subscriptions }: { subscriptions: DetectedSubscription[] }) {
  const { activeCount, monthlyKrw, yearlyKrw, planToCancelCount } = subscriptionTotals(subscriptions);

  return (
    <div className="rounded-2xl border bg-card p-4 sm:p-5">
      <p className="text-sm text-muted-foreground">Monthly cost</p>
      <p className="money mt-1 text-3xl font-semibold tracking-tight">
        {krw.format(monthlyKrw)}
        <span className="ml-1 text-base font-medium text-muted-foreground">/mo</span>
      </p>
      <dl className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <div className="flex gap-1">
          <dt>Yearly</dt>
          <dd className="money font-medium text-foreground">{krw.format(yearlyKrw)}</dd>
        </div>
        <div className="flex gap-1">
          <dt>Active</dt>
          <dd className="font-medium text-foreground">{activeCount}</dd>
        </div>
        <div className="flex gap-1">
          <dt>To cancel</dt>
          <dd className={planToCancelCount > 0 ? "font-medium text-warning" : "font-medium text-foreground"}>{planToCancelCount}</dd>
        </div>
      </dl>
      <p className="mt-2 text-[11px] text-muted-foreground">Regular schedules only.</p>
    </div>
  );
}
