import "server-only";
import { sql } from "@/lib/db";

// Aggregates only — never a single transaction row — for the H-Space summary.
// Every amount is summed and rounded in Postgres `numeric` and returned as
// text, so no value passes through a JavaScript float. KRW is rounded to whole
// won, USD to cents.

export interface CurrencyFlowRow {
  currency: "KRW" | "USD";
  type: "income" | "expense";
  /** Sum in the entry's own currency (USD rows: amount_usd), as decimal text. */
  original_total: string;
  /** Sum of the won equivalent saved with each entry, as decimal text. */
  krw_total: string;
  entries: number;
  /** USD rows with no original USD amount (legacy data); counted in KRW only. */
  missing_original: number;
}

export async function sumFlowsByCurrency(userId: string, start: string, end: string): Promise<CurrencyFlowRow[]> {
  return (await sql`
    select
      case when currency = 'USD' then 'USD' else 'KRW' end as currency,
      type,
      case when currency = 'USD'
        then round(coalesce(sum(amount_usd), 0), 2)::text
        else round(coalesce(sum(amount_krw), 0), 0)::text
      end as original_total,
      round(coalesce(sum(amount_krw), 0), 0)::text as krw_total,
      count(*)::int as entries,
      count(*) filter (where currency = 'USD' and amount_usd is null)::int as missing_original
    from finance_transactions
    where user_id = ${userId} and date >= ${start} and date < ${end}
    group by 1, 2
  `) as CurrencyFlowRow[];
}

export interface BudgetTotalsRow {
  budgets: number;
  total_krw: string;
  spent_krw: string;
}

/** Budgets are KRW limits; spending counts expenses in budgeted categories at their saved won value. */
export async function sumBudgetUse(userId: string, start: string, end: string): Promise<BudgetTotalsRow> {
  const rows = (await sql`
    select
      count(*)::int as budgets,
      round(coalesce(sum(b.amount_krw), 0), 0)::text as total_krw,
      round(coalesce((
        select sum(t.amount_krw) from finance_transactions t
        where t.user_id = ${userId} and t.type = 'expense'
          and t.date >= ${start} and t.date < ${end}
          and t.category_id in (select category_id from finance_budgets where user_id = ${userId})
      ), 0), 0)::text as spent_krw
    from finance_budgets b
    where b.user_id = ${userId}
  `) as BudgetTotalsRow[];
  return rows[0];
}

export interface SavingsTotalsRow {
  goals: number;
  saved_usd: string;
  target_usd: string;
}

export async function sumSavingsGoals(userId: string): Promise<SavingsTotalsRow> {
  const rows = (await sql`
    select count(*)::int as goals,
      round(coalesce(sum(current_usd), 0), 2)::text as saved_usd,
      round(coalesce(sum(target_usd), 0), 2)::text as target_usd
    from finance_savings_goals where user_id = ${userId}
  `) as SavingsTotalsRow[];
  return rows[0];
}

/** When this account's transactions last changed, or null with none. */
export async function findLastTransactionChange(userId: string): Promise<string | null> {
  const rows = (await sql`
    select max(greatest(created_at, updated_at)) as last_changed
    from finance_transactions where user_id = ${userId}
  `) as { last_changed: string | Date | null }[];
  const value = rows[0]?.last_changed ?? null;
  return value === null ? null : new Date(value).toISOString();
}
