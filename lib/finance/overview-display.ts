// Display-only helpers for Home (components/finance/finance-overview.tsx).
// Nothing here calculates money: totals and rates arrive computed by the
// server. These decide what to say about them. Ported from H-Space Finance.

/** The savings rate is shown as "Too early to tell" until it means something. */
export const MIN_SAVINGS_RATE_DAY = 7;

export type SavingsRateReadout = { kind: "too_early" } | { kind: "rate"; text: string };

/**
 * `dayOfMonth` is today's day for the month in progress, null for a finished
 * month. Before day 7, or while the month has no income, a negative or jumpy
 * percentage is noise ("-340%" on the 2nd because rent left before salary
 * arrived), so say so instead of showing it.
 */
export function savingsRateReadout(totalIncomeKrw: number, savingsRatePct: number, dayOfMonth: number | null): SavingsRateReadout {
  const tooEarly = dayOfMonth !== null && dayOfMonth < MIN_SAVINGS_RATE_DAY;
  if (tooEarly || !(totalIncomeKrw > 0) || !Number.isFinite(savingsRatePct)) return { kind: "too_early" };
  return { kind: "rate", text: `${savingsRatePct}%` };
}

export type BudgetHeadlineStatus = "ok" | "near_limit" | "exceeded";

/**
 * The budget headline's colour comes from the TOTAL: red only when everything
 * spent is past everything budgeted, amber from 90% of it. One category over
 * its own limit doesn't turn the headline red; that category is red in its
 * own row.
 */
export function budgetHeadlineStatus(totalSpentKrw: number, totalBudgetKrw: number): BudgetHeadlineStatus {
  if (!(totalBudgetKrw > 0)) return "ok";
  if (totalSpentKrw > totalBudgetKrw) return "exceeded";
  if (totalSpentKrw / totalBudgetKrw >= 0.9) return "near_limit";
  return "ok";
}

/** What the hero number means, in one sentence. */
export const NET_DEFINITION =
  "Income minus expenses recorded this month. USD entries count in won at the rate saved with each entry.";
