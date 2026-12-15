"use client";

import { useQuery } from "@tanstack/react-query";
import { FinancialHealthSection } from "@/components/finance/finance-overview";
import { overviewQuery } from "@/lib/query/finance-queries";

/**
 * The 50/30/20-style budgeting rule (essentials / lifestyle / future) for the
 * selected month. It lived on Home; it belongs with the budget it judges.
 * Shares Home's cached summary, so switching between the two costs no fetch.
 * Optional: renders nothing until the summary loads, and nothing on error —
 * the budget list above it stays usable either way.
 */
export function BudgetRulesSection({ month }: { month: string }) {
  const { data } = useQuery(overviewQuery(month));
  if (!data) return null;
  return <FinancialHealthSection summary={data} />;
}
