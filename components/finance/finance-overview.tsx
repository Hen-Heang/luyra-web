"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  Eye,
  Gauge,
  HelpCircle,
  Home,
  PiggyBank,
  Plus,
  ReceiptText,
  Sparkles,
  Sprout,
  Tags,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  CategoryIcon,
  FinanceEmptyState,
  FinanceErrorState,
  AmountText,
  FinanceProgress,
  FinanceSection,
  MonthSelector,
} from "@/components/finance/ui/finance-primitives";
import { BUDGET_STATUS_META, BUDGET_STATUS_TEXT_CLASS } from "@/components/finance/ui/budget-status";
import { ApiError } from "@/lib/api/client";
import { krw, signedKrw } from "@/lib/finance-format";
import { monthKey, monthLabel } from "@/lib/finance-month";
import { overviewQuery } from "@/lib/query/finance-queries";
import { budgetHeadlineStatus, NET_DEFINITION, savingsRateReadout } from "@/lib/finance/overview-display";
import { openQuickAdd } from "@/lib/quick-add";
import { cn } from "@/lib/utils";
import type {
  BudgetPerformance,
  BudgetHealth,
  CategoryAmount,
  DailyBudgetGuide,
  FinanceBucketHealth,
  FinancialHealthSummary,
  FinanceOverviewSummary,
  MonthTotals,
  SavingsRateHealth,
  Transaction,
} from "@/types/finance";


function transactionAmount(transaction: Transaction): string {
  const prefix = transaction.type === "income" ? "+" : "−";
  return `${prefix}${krw.format(transaction.amountKrw)}`;
}

function formatTransactionDate(transaction: Transaction): string {
  const date = new Date(`${transaction.date}T00:00:00`);
  const dateLabel = date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const createdAt = new Date(transaction.createdAt);
  if (Number.isNaN(createdAt.getTime())) return dateLabel;
  return `${dateLabel} · ${createdAt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
}

const DAILY_BUDGET_META: Record<DailyBudgetGuide["status"], { label: string; cardTone: "positive" | "warning" | "expense"; metricTone: "neutral" | "warning" | "expense" }> = {
  healthy: { label: "On track", cardTone: "positive", metricTone: "neutral" },
  watch: { label: "Spending room is tight", cardTone: "warning", metricTone: "warning" },
  over: { label: "Monthly budget exceeded", cardTone: "expense", metricTone: "expense" },
};

const BUCKET_META: Record<FinanceBucketHealth["bucket"], { label: string; icon: typeof Home }> = {
  essential: { label: "Essentials", icon: Home },
  lifestyle: { label: "Lifestyle", icon: Sparkles },
  future: { label: "Future", icon: Sprout },
};

const BUCKET_STATUS_META: Record<FinanceBucketHealth["status"], { label: string; tone: "positive" | "warning" | "expense" | "neutral" }> = {
  healthy: { label: "Healthy", tone: "positive" },
  watch: { label: "Watch", tone: "warning" },
  over: { label: "Over", tone: "expense" },
  below: { label: "Below target", tone: "expense" },
  unavailable: { label: "Unavailable", tone: "neutral" },
};

const BUCKET_STATUS_TEXT_CLASS: Record<FinanceBucketHealth["status"], string> = {
  healthy: "text-success",
  watch: "text-warning",
  over: "text-destructive",
  below: "text-destructive",
  unavailable: "text-muted-foreground",
};

// Shown once, next to the section title, so the three per-card badges below
// don't have to repeat "Unavailable" three times when there's no income yet.
const OVERALL_STATUS_META: Record<FinancialHealthSummary["overallStatus"], { label: string; icon: typeof CheckCircle2; className: string }> = {
  good: { label: "Good", icon: CheckCircle2, className: "border-success/30 bg-success/10 text-success" },
  watch: { label: "Watch", icon: Eye, className: "border-warning/30 bg-warning/10 text-warning" },
  attention: { label: "Attention", icon: CircleAlert, className: "border-destructive/30 bg-destructive/10 text-destructive" },
  unavailable: { label: "Unavailable", icon: HelpCircle, className: "border-border bg-secondary text-muted-foreground" },
};

function OverallStatusPill({ status }: { status: FinancialHealthSummary["overallStatus"] }) {
  const meta = OVERALL_STATUS_META[status];
  const Icon = meta.icon;
  return (
    <span className={cn("inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold", meta.className)}>
      <Icon className="size-3.5" aria-hidden="true" />
      {meta.label}
    </span>
  );
}

// Progress fill is the bucket's percentage-of-target, not percentage-of-income —
// FinanceProgress clamps to 100 on its own, so "over" a maximum or comfortably
// past a minimum both render as a full bar, matching the ASCII mock in
// AGENTS.md's Financial Health spec (a filled bar communicates "at or past
// the line", the status badge communicates which side of it that means).
function bucketProgressValue(health: FinanceBucketHealth): number {
  if (health.percentageOfIncome === null || health.targetPercentage <= 0) return 0;
  return (health.percentageOfIncome / health.targetPercentage) * 100;
}

function FinancialHealthBucketCard({ health }: { health: FinanceBucketHealth }) {
  const meta = BUCKET_META[health.bucket];
  const status = BUCKET_STATUS_META[health.status];
  const Icon = meta.icon;
  const pctLabel = health.percentageOfIncome === null ? "—" : `${Math.round(health.percentageOfIncome)}%`;
  const targetLabel = `${health.direction === "maximum" ? "max" : "min"} ${health.targetPercentage}%`;

  return (
    <li className="flex items-center gap-3 px-3 py-3 sm:px-4">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-finance-chart/12 text-brand-text">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="min-w-0 truncate text-sm font-medium">{meta.label}</p>
          <p className="money shrink-0 whitespace-nowrap text-xs text-muted-foreground">
            <span className="text-sm font-semibold text-foreground">{pctLabel}</span> / {targetLabel}
          </p>
        </div>
        <div className="mt-1.5">
          <FinanceProgress
            value={bucketProgressValue(health)}
            label={`${meta.label} is ${pctLabel} of income against a ${targetLabel} guideline`}
            tone={status.tone}
          />
        </div>
        <div className="mt-1 flex items-center justify-between gap-2 text-[11px] sm:text-xs">
          {health.status !== "unavailable" ? (
            <span className={cn("font-medium", BUCKET_STATUS_TEXT_CLASS[health.status])}>{status.label}</span>
          ) : (
            <span className="text-muted-foreground">No income yet</span>
          )}
          <span className="money text-muted-foreground">{krw.format(health.amountKrw)}</span>
        </div>
      </div>
    </li>
  );
}

function UnclassifiedSpendingBanner({ amountKrw }: { amountKrw: number }) {
  return (
    <Link
      href="/finance/settings/categories"
      className="flex items-center gap-3 rounded-2xl border border-warning/25 bg-warning/5 p-4 transition-colors hover:bg-warning/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-warning/10 text-warning">
        <Tags className="size-4" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-foreground">{krw.format(amountKrw)} isn&rsquo;t classified yet</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">Classify categories to complete your Essentials, Lifestyle, and Future picture.</span>
      </span>
      <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
  );
}

function AddIncomePrompt() {
  return (
    <div className="flex flex-col items-start gap-3 rounded-2xl border bg-card/60 p-4 xs:flex-row xs:items-center xs:justify-between xs:gap-4">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-foreground">No income logged for this month yet</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Add your income to see how it compares against your Essentials, Lifestyle, and Future guidelines.</p>
      </div>
      <button type="button" onClick={openQuickAdd} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "min-h-11 shrink-0")}>
        <Plus className="size-4" aria-hidden="true" />
        Add income
      </button>
    </div>
  );
}

export function FinancialHealthSection({ summary }: { summary: FinanceOverviewSummary }) {
  const health = summary.financialHealth;

  return (
    <FinanceSection
      id="finance-health"
      title="Financial health"
      description="Share of income for essentials, lifestyle and future savings."
      action={<OverallStatusPill status={health.overallStatus} />}
    >
      <ul className="divide-y divide-border overflow-hidden rounded-2xl border bg-card" aria-label="Spending guidelines">
        <FinancialHealthBucketCard health={health.essential} />
        <FinancialHealthBucketCard health={health.lifestyle} />
        <FinancialHealthBucketCard health={health.future} />
      </ul>

      {health.unclassifiedKrw > 0 && <UnclassifiedSpendingBanner amountKrw={health.unclassifiedKrw} />}

      {health.overallStatus === "unavailable" ? (
        <AddIncomePrompt />
      ) : (
        health.recommendations.length > 0 && (
          <div className="space-y-1 rounded-2xl border bg-card/60 p-4">
            {health.recommendations.slice(0, 2).map((note) => (
              <p key={note} className="text-xs leading-relaxed text-muted-foreground first:text-sm first:font-medium first:text-foreground">
                {note}
              </p>
            ))}
          </div>
        )
      )}
    </FinanceSection>
  );
}

function OverviewLoading() {
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]" aria-busy="true" aria-label="Loading Finance summary">
      <div className="h-52 rounded-2xl bg-secondary motion-safe:animate-pulse" />
      <div className="h-52 rounded-2xl bg-secondary motion-safe:animate-pulse" />
      <div className="h-72 rounded-2xl bg-secondary motion-safe:animate-pulse lg:col-span-1" />
    </div>
  );
}

function entryCountLabel(count: number): string {
  return `${count} ${count === 1 ? "entry" : "entries"}`;
}

/** Section 1: net cash flow, then income and expenses, each shown once. */
function FinanceSummary({ totals, savingsHealth, dayOfMonth, monthName }: {
  totals: MonthTotals;
  savingsHealth: SavingsRateHealth;
  dayOfMonth: number | null;
  monthName: string;
}) {
  const netTone = totals.netCashFlowKrw > 0 ? "text-income" : totals.netCashFlowKrw < 0 ? "text-destructive" : "text-foreground";
  const readout = savingsRateReadout(totals.totalIncomeKrw, totals.savingsRatePct, dayOfMonth);

  return (
    <section aria-labelledby="finance-summary" className="flex h-full min-w-0 flex-col rounded-2xl border bg-card p-4 sm:p-5">
      <h2 id="finance-summary" className="text-[13px] font-medium text-muted-foreground">
        Net cash flow · {monthName}
      </h2>
      <p
        className={cn("money mt-1 [overflow-wrap:anywhere] text-[clamp(1.875rem,9vw,2.25rem)] font-semibold leading-tight tracking-tight", netTone)}
        title={NET_DEFINITION}
      >
        <AmountText value={signedKrw(totals.netCashFlowKrw)} />
      </p>
      <p className="sr-only">{NET_DEFINITION}</p>

      <dl className="mt-4 grid grid-cols-2 gap-3 border-t pt-4">
        <div className="min-w-0">
          <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="flex size-5 items-center justify-center rounded-full bg-income/12 text-income"><ArrowDownLeft className="size-3" aria-hidden="true" /></span>
            Income
          </dt>
          <dd className="money mt-1 [overflow-wrap:anywhere] text-lg font-semibold leading-tight sm:text-xl"><AmountText value={krw.format(totals.totalIncomeKrw)} /></dd>
          <dd className="mt-0.5 text-xs text-muted-foreground">{entryCountLabel(totals.incomeTransactionCount)}</dd>
        </div>
        <div className="min-w-0">
          <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="flex size-5 items-center justify-center rounded-full bg-foreground/[0.07] text-foreground"><ArrowUpRight className="size-3" aria-hidden="true" /></span>
            Expenses
          </dt>
          <dd className="money mt-1 [overflow-wrap:anywhere] text-lg font-semibold leading-tight sm:text-xl"><AmountText value={krw.format(totals.totalExpenseKrw)} /></dd>
          <dd className="mt-0.5 text-xs text-muted-foreground">{entryCountLabel(totals.expenseTransactionCount)}</dd>
        </div>
      </dl>

      <p className="mt-4 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
        <PiggyBank className="size-3.5 shrink-0" aria-hidden="true" />
        {readout.kind === "rate" ? (
          <>
            <span>Savings rate <span className="money font-semibold text-foreground">{readout.text}</span></span>
            <span aria-hidden="true">·</span>
            <span className={savingsHealth.status === "below" ? "font-medium text-warning" : undefined}>goal {savingsHealth.targetRatePct}%</span>
          </>
        ) : (
          <span>Savings rate shows once the month has income and a week of entries</span>
        )}
      </p>
    </section>
  );
}

/**
 * Section 2: one compact budget card. It merges what used to be three
 * sections (Budget, Budget alerts, Daily budget): total left with progress,
 * the daily allowance when the server provides one, and only the categories
 * that need attention.
 */
function CompactBudget({ health, daily, budgets, isCurrentMonth }: {
  health: BudgetHealth | null;
  daily: DailyBudgetGuide | null;
  budgets: BudgetPerformance[];
  isCurrentMonth: boolean;
}) {
  if (!health) {
    return (
      <section aria-labelledby="finance-budget" className="flex h-full flex-col justify-between gap-4 rounded-2xl border bg-card p-4 sm:p-5">
        <div>
          <h2 id="finance-budget" className="text-[13px] font-medium text-muted-foreground">Budget</h2>
          <p className="mt-1 text-base font-semibold">No budget yet</p>
          <p className="mt-0.5 text-xs text-muted-foreground">Set monthly limits to see what&rsquo;s left and a daily allowance.</p>
        </div>
        <Link href="/finance/budgets" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "min-h-11 self-start")}>
          <Gauge aria-hidden="true" />
          Set budget
        </Link>
      </section>
    );
  }

  const headline = budgetHeadlineStatus(health.totalSpentKrw, health.totalBudgetKrw);
  const status = BUDGET_STATUS_META[headline];
  const over = health.remainingKrw < 0;
  const alerts = budgets.filter((budget) => budget.status !== "ok").sort((a, b) => b.usagePct - a.usagePct);

  return (
    <section aria-labelledby="finance-budget" className="flex h-full min-w-0 flex-col rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 id="finance-budget" className="text-[13px] font-medium text-muted-foreground">Budget</h2>
        <Link href="/finance/budgets" className="-my-2 inline-flex min-h-11 items-center gap-0.5 rounded-md text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Details <ChevronRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
      <p className={cn("money mt-0.5 text-2xl font-semibold leading-tight tracking-tight", headline === "exceeded" && "text-destructive")}>
        <AmountText value={krw.format(Math.abs(health.remainingKrw))} />{" "}
        <span className="ml-1 text-sm font-medium text-muted-foreground">{over ? "over" : "left"}</span>
      </p>
      <div className="mt-3">
        <FinanceProgress value={health.usagePct} label={`Budget ${health.usagePct} percent used`} tone={headline === "ok" ? "neutral" : status.tone} />
      </div>
      <p className="money mt-2 text-xs text-muted-foreground">
        {krw.format(health.totalSpentKrw)} of {krw.format(health.totalBudgetKrw)} · {health.usagePct}%
      </p>

      {daily && isCurrentMonth && (
        <p className="mt-3 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 rounded-xl bg-secondary/60 px-3 py-2.5 text-xs text-muted-foreground">
          <span className="money text-sm font-semibold text-foreground"><AmountText value={krw.format(daily.availablePerDayKrw)} /></span>
          <span>a day for {daily.daysRemaining} days</span>
          <span aria-hidden="true">·</span>
          <span><span className="money font-medium text-foreground">{krw.format(daily.spentTodayKrw)}</span> today</span>
          {daily.status !== "healthy" && (
            <span className={cn("font-medium", daily.status === "watch" ? "text-warning" : "text-destructive")}>· {DAILY_BUDGET_META[daily.status].label}</span>
          )}
        </p>
      )}

      {alerts.length > 0 && (
        <ul className="mt-3 space-y-1" aria-label="Budgets needing attention">
          {alerts.slice(0, 3).map((budget) => {
            const meta = BUDGET_STATUS_META[budget.status];
            const Icon = meta.icon;
            return (
              <li key={budget.categoryId} className="flex items-center gap-2 text-xs">
                <Icon className={cn("size-3.5 shrink-0", BUDGET_STATUS_TEXT_CLASS[budget.status])} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate font-medium">{budget.categoryName}</span>
                <span className={cn("money shrink-0 font-semibold", BUDGET_STATUS_TEXT_CLASS[budget.status])}>
                  {meta.label} · {budget.usagePct}%
                </span>
              </li>
            );
          })}
          {alerts.length > 3 && (
            <li className="text-xs text-muted-foreground">+{alerts.length - 3} more in Budget</li>
          )}
        </ul>
      )}
    </section>
  );
}

function transactionAmountLabel(transaction: Transaction): string {
  return transactionAmount(transaction);
}

/** Section 3: the latest entries, one quiet list. */
function RecentActivity({ transactions }: { transactions: Transaction[] }) {
  return (
    <section aria-labelledby="finance-recent-activity" className="min-w-0">
      <div className="mb-2 flex items-center justify-between gap-3 px-1">
        <h2 id="finance-recent-activity" className="text-base font-semibold tracking-tight">Recent activity</h2>
        <Link href="/finance/transactions" className="-my-2 inline-flex min-h-11 items-center gap-0.5 rounded-md text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          View all <ChevronRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
      <ul className="divide-y divide-border overflow-hidden rounded-2xl border bg-card">
        {transactions.map((transaction) => (
          <li key={transaction.id}>
            <Link
              href="/finance/transactions"
              className="flex min-h-15 items-center gap-3 px-3 py-2.5 transition-colors hover:bg-secondary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-4"
            >
              <CategoryIcon icon={transaction.categoryIcon} color={transaction.categoryColor} className="size-9 text-base" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{transaction.description || "Untitled transaction"}</span>
                <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                  {transaction.categoryName || (transaction.type === "income" ? "Income" : "Uncategorized")} · {formatTransactionDate(transaction)}
                </span>
              </span>
              <span className={cn("money shrink-0 text-right text-sm font-semibold", transaction.type === "income" ? "text-income" : "text-foreground")}>
                <span className="sr-only">{transaction.type === "income" ? "Income " : "Expense "}</span>
                <AmountText value={transactionAmountLabel(transaction)} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Section 4: a single fact already computed for this month (the largest
 * expense category), with the way to the detailed charts in Reports.
 */
function TopSpendingInsight({ categories, totalExpense }: { categories: CategoryAmount[]; totalExpense: number }) {
  const top = categories[0];
  if (!top || totalExpense <= 0) return null;
  const share = Math.round((top.amountKrw / totalExpense) * 100);
  return (
    <Link
      href="/finance/analytics"
      className="flex items-center gap-3 rounded-2xl border bg-card p-4 transition-colors hover:bg-secondary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <CategoryIcon icon={top.categoryIcon} color={top.categoryColor} className="size-9 text-base" />
      <span className="min-w-0 flex-1">
        <span className="block text-xs text-muted-foreground">Largest expense</span>
        <span className="block truncate text-sm font-medium">
          {top.categoryName} · <span className="money">{share}%</span> of spending
        </span>
      </span>
      <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-muted-foreground">
        Reports <ChevronRight className="size-3.5" aria-hidden="true" />
      </span>
    </Link>
  );
}

function overviewErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return "Your session has expired. Sign in again to load your Finance overview.";
    // The code/status pair is what makes a report diagnosable ("500
    // INTERNAL_ERROR" vs "504 HTTP_ERROR" from a platform timeout).
    const detail = error.status ? `${error.status} ${error.code}` : error.code;
    return `We couldn't load your Finance overview (${detail}). Try again in a moment.`;
  }
  if (error instanceof TypeError) return "We couldn't reach the server. Check your connection and try again.";
  return "We couldn't load your Finance overview. Try again in a moment.";
}

/**
 * Home. Answers four questions in order: net cash flow, income vs expenses,
 * budget left, and what was spent recently. Detailed charts live in Reports.
 * `greeting` is the server-rendered identity strip, placed beside the month
 * selector so the page has one header row.
 */
export function FinanceOverview({
  initialMonth,
  initialSummary,
  greeting,
}: {
  /** YYYY-MM that the server prefetched `initialSummary` for. */
  initialMonth?: string;
  initialSummary?: FinanceOverviewSummary;
  greeting?: React.ReactNode;
}) {
  const [monthOffset, setMonthOffset] = useState(0);
  const month = monthKey(monthOffset);
  const overview = useQuery({
    ...overviewQuery(month),
    // Seeding from the server keeps the amounts on screen from the first paint.
    // The month guard covers a browser whose "this month" differs from the
    // server's; that month then fetches on mount like any other.
    initialData: initialSummary && initialMonth === month ? initialSummary : undefined,
  });
  // A failed background refresh keeps the month already on screen; only a
  // month with nothing to show becomes the error state.
  const summary = overview.data ?? null;
  const error = overview.isError && !overview.data ? overviewErrorMessage(overview.error) : null;
  const monthName = monthLabel(monthOffset);

  useEffect(() => {
    if (overview.error) console.error("[finance] overview request failed", overview.error);
  }, [overview.error]);

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2 xs:justify-between">
        <div className="hidden min-w-0 flex-1 xs:block">{greeting}</div>
        <MonthSelector
          label={monthName}
          onPrevious={() => setMonthOffset((offset) => offset - 1)}
          onNext={() => setMonthOffset((offset) => offset + 1)}
          nextDisabled={monthOffset >= 0}
          ariaLabel="Finance month selector"
          size="sm"
        />
      </div>

      {error ? (
        <FinanceErrorState title="Finance overview unavailable" description={error} onRetry={() => void overview.refetch()} />
      ) : !summary ? (
        <OverviewLoading />
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-5">
          <FinanceSummary
            totals={summary.totals}
            savingsHealth={summary.savingsHealth}
            dayOfMonth={monthOffset === 0 ? new Date().getDate() : null}
            monthName={monthName}
          />
          <CompactBudget
            health={summary.budgetHealth}
            daily={summary.dailyBudget}
            budgets={summary.budgetPerformance}
            isCurrentMonth={monthOffset === 0}
          />
          {summary.totals.transactionCount === 0 ? (
            <div className="lg:col-span-2">
              <FinanceEmptyState
                icon={ReceiptText}
                title={`No transactions in ${monthName}`}
                description="Log your first income or expense. It takes a few seconds."
                action={<button type="button" onClick={openQuickAdd} className={buttonVariants({ size: "sm" })}>Add your first entry</button>}
              />
            </div>
          ) : (
            <>
              <RecentActivity transactions={summary.recentTransactions} />
              <TopSpendingInsight categories={summary.categories} totalExpense={summary.totals.totalExpenseKrw} />
            </>
          )}
        </div>
      )}
    </div>
  );
}
