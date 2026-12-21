"use client";

import { AnalyticsSummaryCards } from "@/components/finance/analytics/analytics-summary";
import type { MonthTotals } from "@/types/finance";

/** Same compact totals card as Trends, so the two Reports tabs read alike. */
export function ReviewSummaryCards({ totals }: { totals: MonthTotals }) {
  return <AnalyticsSummaryCards totals={totals} />;
}
