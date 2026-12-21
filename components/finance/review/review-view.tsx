"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarClock, Printer, Repeat, Settings2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import { FinanceEmptyState, FinanceErrorState, FinanceMetricGrid, FinanceSection, MonthSelector } from "@/components/finance/ui/finance-primitives";
import { ReviewSummaryCards } from "@/components/finance/review/review-summary";
import { ReviewBudgetPerformance } from "@/components/finance/review/review-budget-performance";
import { ReviewCategoryChanges } from "@/components/finance/review/review-category-changes";
import { ReviewSavingsProgressCard } from "@/components/finance/review/review-savings-progress";
import { ReviewObservations } from "@/components/finance/review/review-observations";
import { FinanceReportsSection } from "@/components/finance/settings/finance-reports-section";
import { getReviewSummary } from "@/lib/api/finance";
import { usePreferences } from "@/lib/query/finance-queries";
import { krw } from "@/lib/finance-format";
import { monthKey, monthLabel } from "@/lib/finance-month";
import type { ReviewSummary } from "@/types/finance";

function ReviewLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading monthly review">
      <FinanceMetricGrid>
        {[0, 1, 2, 3].map((card) => (
          <div key={card} className="h-28 rounded-2xl bg-secondary motion-safe:animate-pulse" />
        ))}
      </FinanceMetricGrid>
      <div className="h-56 rounded-2xl bg-secondary motion-safe:animate-pulse" />
      <div className="h-56 rounded-2xl bg-secondary motion-safe:animate-pulse" />
    </div>
  );
}

// Defaults to last month — a review of the month still in progress isn't
// meaningful yet, same reasoning Money Flow's review page uses. Historical
// only: planning next month's budgets lives on Budget. "Print or send" opens
// the weekly and monthly digests (they used to sit in Settings).
export function ReviewView() {
  const [monthOffset, setMonthOffset] = useState(-1);
  const [refreshKey, setRefreshKey] = useState(0);
  const requestKey = `${monthOffset}:${refreshKey}`;
  const [result, setResult] = useState<{ key: string; summary: ReviewSummary | null; error: string | null }>({
    key: "",
    summary: null,
    error: null,
  });
  // If preferences fail to load, the review stays visible rather than
  // assuming it was turned off.
  const { data: preferences } = usePreferences();
  const reviewEnabled = preferences?.monthlyReviewEnabled ?? true;
  const [reportsOpen, setReportsOpen] = useState(false);
  const loading = result.key !== requestKey;
  const summary = loading ? null : result.summary;
  const error = loading ? null : result.error;

  useEffect(() => {
    let active = true;
    void getReviewSummary(monthKey(monthOffset))
      .then((data) => {
        if (active) setResult({ key: requestKey, summary: data, error: null });
      })
      .catch(() => {
        if (active) {
          setResult({ key: requestKey, summary: null, error: "We couldn't load the monthly review. Try again in a moment." });
        }
      });
    return () => {
      active = false;
    };
  }, [monthOffset, requestKey]);

  // Old Settings links to the digests land here as /finance/review#reports.
  useEffect(() => {
    // A one-off sync with the URL on arrival.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (window.location.hash === "#reports") setReportsOpen(true);
  }, []);

  const reportsSheet = (
    <ResponsiveSheet
      open={reportsOpen}
      onOpenChange={setReportsOpen}
      title="Print or send"
      description="Weekly summary or monthly report, to print or send to Telegram or email."
      size="full"
    >
      {reportsOpen && <FinanceReportsSection initialTab="monthly" initialMonthOffset={monthOffset} />}
    </ResponsiveSheet>
  );

  const reportsButton = (
    <Button variant="outline" size="sm" className="ml-auto min-h-11 shrink-0 px-3" onClick={() => setReportsOpen(true)} aria-haspopup="dialog">
      <Printer />
      Print or send
    </Button>
  );

  if (reviewEnabled === false) {
    return (
      <div className="space-y-6">
        <div className="flex">{reportsButton}</div>
        <FinanceEmptyState
          icon={Settings2}
          title="Monthly review is turned off"
          description="Turn it back on in Notifications settings to see this month's review."
          action={
            <Link href="/finance/settings/notifications#settings-reviews" className={buttonVariants({ variant: "outline", size: "sm" })}>
              Open notification settings
            </Link>
          }
        />
        {reportsSheet}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <MonthSelector
          label={monthLabel(monthOffset)}
          onPrevious={() => setMonthOffset(monthOffset - 1)}
          onNext={() => setMonthOffset(monthOffset + 1)}
          nextDisabled={monthOffset >= 0}
          ariaLabel="Review month selector"
          size="sm"
        />
        {reportsButton}
      </div>

      {error ? (
        <FinanceErrorState title="Review unavailable" description={error} onRetry={() => setRefreshKey((key) => key + 1)} />
      ) : loading || !summary ? (
        <ReviewLoading />
      ) : summary.totals.transactionCount === 0 ? (
        <FinanceEmptyState
          icon={CalendarClock}
          title={`Nothing recorded for ${monthLabel(monthOffset)}`}
          description="Add income or expenses in Transactions to build a review for this month."
          action={
            <Link href="/finance/transactions" className={buttonVariants({ variant: "outline", size: "sm" })}>
              Open Transactions
            </Link>
          }
        />
      ) : (
        <>
          <ReviewSummaryCards totals={summary.totals} />

          <FinanceSection id="review-budgets" title="Budget performance">
            <ReviewBudgetPerformance budgets={summary.budgetPerformance} />
          </FinanceSection>

          <FinanceSection id="review-category-changes" title="Where spending changed" description={`Largest swings vs. ${monthLabel(monthOffset - 1)}.`}>
            <ReviewCategoryChanges categoryComparison={summary.categoryComparison} />
          </FinanceSection>

          <Link
            id="review-subscriptions"
            href="/finance/subscriptions"
            className="flex min-h-14 items-center gap-3 rounded-2xl border bg-card px-4 py-3 transition-colors hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-muted-foreground">
              <Repeat className="size-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">Subscriptions</span>
              <span className="block text-xs text-muted-foreground">Estimated recurring cost, excluding cancelled</span>
            </span>
            <span className="money shrink-0 text-sm font-semibold">{krw.format(summary.subscriptionsMonthlyKrw)}/mo</span>
            <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </Link>

          <FinanceSection id="review-savings" title="Savings progress">
            <ReviewSavingsProgressCard progress={summary.savingsProgress} />
          </FinanceSection>

          <FinanceSection id="review-observations" title="Key observations">
            <ReviewObservations observations={summary.observations} />
          </FinanceSection>
        </>
      )}

      {reportsSheet}
    </div>
  );
}
