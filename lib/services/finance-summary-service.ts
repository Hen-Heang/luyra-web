import "server-only";
import { APP_TIME_ZONE, appMonth, monthStart, nextMonthStart } from "@/lib/finance-cron-time";
import { addMoney, normaliseMoney, subtractMoney, type MoneyCurrency } from "@/lib/finance/money-decimal";
import {
  findLastTransactionChange,
  sumBudgetUse,
  sumFlowsByCurrency,
  sumSavingsGoals,
  type CurrencyFlowRow,
} from "@/lib/repositories/finance-summary-repository";

// The read-only month summary H-Space shows on its dashboard. Contract:
// docs/HSPACE-SUMMARY-CONTRACT.md. Amounts are decimal strings in the
// currency's major unit (KRW whole won, USD cents) — never floats — and KRW
// and USD are never added together except in the explicitly labelled
// `krwEquivalent` block.

export const SUMMARY_SCHEMA_VERSION = 1;

export interface CurrencyTotals {
  currency: MoneyCurrency;
  totalIncome: string;
  totalExpenses: string;
  /** totalIncome − totalExpenses. */
  net: string;
  entries: number;
}

export interface FinanceMonthSummary {
  schemaVersion: number;
  period: { month: string; start: string; endExclusive: string; timeZone: string };
  /** One entry per currency that has activity this month; KRW first. */
  currencies: CurrencyTotals[];
  /** Everything in won, each entry converted at the rate saved with it. */
  krwEquivalent: {
    currency: "KRW";
    method: "historical_rate_per_entry";
    totalIncome: string;
    totalExpenses: string;
    /** Income minus expenses for the month — what H-Space shows as "savings". */
    savings: string;
  };
  /** Null when no budget is set. Budgets are KRW limits. */
  budget: { currency: "KRW"; total: string; spent: string; remaining: string } | null;
  /** Null with no savings goals. Goals are kept in USD. */
  savingsGoals: { currency: "USD"; saved: string; target: string; goals: number } | null;
  /** Data quality notes, e.g. legacy USD rows without an original amount. */
  warnings: string[];
  /** ISO time the account's transactions last changed, or null with none. */
  lastUpdated: string | null;
}

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isSummaryMonth(value: string): boolean {
  return MONTH.test(value);
}

function currencyTotals(rows: CurrencyFlowRow[], currency: MoneyCurrency): CurrencyTotals | null {
  const mine = rows.filter((row) => row.currency === currency);
  if (mine.length === 0) return null;
  const pick = (type: "income" | "expense") => normaliseMoney(mine.find((row) => row.type === type)?.original_total ?? "0", currency);
  const totalIncome = pick("income");
  const totalExpenses = pick("expense");
  return {
    currency,
    totalIncome,
    totalExpenses,
    net: subtractMoney(totalIncome, totalExpenses, currency),
    entries: mine.reduce((sum, row) => sum + row.entries, 0),
  };
}

export async function getFinanceMonthSummary(userId: string, month: string = appMonth()): Promise<FinanceMonthSummary> {
  const start = monthStart(month);
  const end = nextMonthStart(month);

  const [flows, budget, savings, lastUpdated] = await Promise.all([
    sumFlowsByCurrency(userId, start, end),
    sumBudgetUse(userId, start, end),
    sumSavingsGoals(userId),
    findLastTransactionChange(userId),
  ]);

  const krwSum = (type: "income" | "expense") =>
    flows.filter((row) => row.type === type).reduce((sum, row) => addMoney(sum, row.krw_total, "KRW"), "0");
  const totalIncome = krwSum("income");
  const totalExpenses = krwSum("expense");

  const missing = flows.reduce((sum, row) => sum + row.missing_original, 0);
  const warnings = missing > 0 ? [`${missing} USD ${missing === 1 ? "entry has" : "entries have"} no original USD amount and ${missing === 1 ? "is" : "are"} counted in krwEquivalent only.`] : [];

  return {
    schemaVersion: SUMMARY_SCHEMA_VERSION,
    period: { month, start, endExclusive: end, timeZone: APP_TIME_ZONE },
    currencies: [currencyTotals(flows, "KRW"), currencyTotals(flows, "USD")].filter((c): c is CurrencyTotals => c !== null),
    krwEquivalent: {
      currency: "KRW",
      method: "historical_rate_per_entry",
      totalIncome,
      totalExpenses,
      savings: subtractMoney(totalIncome, totalExpenses, "KRW"),
    },
    budget:
      budget.budgets > 0
        ? {
            currency: "KRW",
            total: normaliseMoney(budget.total_krw, "KRW"),
            spent: normaliseMoney(budget.spent_krw, "KRW"),
            remaining: subtractMoney(budget.total_krw, budget.spent_krw, "KRW"),
          }
        : null,
    savingsGoals:
      savings.goals > 0
        ? { currency: "USD", saved: normaliseMoney(savings.saved_usd, "USD"), target: normaliseMoney(savings.target_usd, "USD"), goals: savings.goals }
        : null,
    warnings,
    lastUpdated,
  };
}
