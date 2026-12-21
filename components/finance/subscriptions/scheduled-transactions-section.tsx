"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CategoryIcon, FinanceSection } from "@/components/finance/ui/finance-primitives";
import { RecurringSheet } from "@/components/finance/transactions/recurring-sheet";
import { FREQUENCY_LABELS } from "@/lib/finance/recurring-schedule";
import { krw, usd } from "@/lib/finance-format";
import { recurringRulesQuery, useCategories, usePaymentMethods } from "@/lib/query/finance-queries";
import { cn } from "@/lib/utils";

function shortDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/**
 * Rules the user set up to create transactions on a schedule (rent, salary),
 * as opposed to subscriptions Luyra detects from history. Read-only here;
 * add, edit, pause and delete stay in the existing scheduled-transactions
 * sheet so their confirmations are unchanged.
 */
export function ScheduledTransactionsSection() {
  const [open, setOpen] = useState(false);
  const rules = useQuery(recurringRulesQuery);
  const { data: categories = [] } = useCategories();
  const { data: paymentMethods = [] } = usePaymentMethods();
  const list = rules.data ?? [];

  return (
    <FinanceSection
      id="recurring-scheduled"
      title="Scheduled"
      description="Transactions you set to repeat. Luyra adds them on their date."
      action={
        <Button variant="outline" size="sm" className="min-h-11" onClick={() => setOpen(true)}>
          <Settings2 />
          Manage
        </Button>
      }
    >
      {rules.isPending ? (
        <div className="h-32 rounded-2xl bg-secondary motion-safe:animate-pulse" aria-label="Loading scheduled transactions" />
      ) : rules.isError ? (
        <p className="rounded-2xl border p-4 text-sm text-muted-foreground">Couldn&apos;t load scheduled transactions.</p>
      ) : list.length === 0 ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex w-full items-center gap-3 rounded-2xl border border-dashed p-4 text-left text-sm text-muted-foreground hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <CalendarClock className="size-4 shrink-0" aria-hidden="true" />
          Nothing scheduled. Set up rent, salary or other repeating entries.
        </button>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border bg-card">
          {list.map((rule) => (
            <li key={rule.id} className={cn("flex items-center gap-3 px-3 py-3 sm:px-4", !rule.isActive && "opacity-60")}>
              <CategoryIcon icon={rule.categoryIcon} color={rule.categoryColor} className="size-9 text-base" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{rule.description}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {FREQUENCY_LABELS[rule.frequency]} · {rule.isActive ? `Next ${shortDate(rule.nextDate)}` : "Paused"}
                </p>
              </div>
              <p className={cn("money shrink-0 whitespace-nowrap text-sm font-semibold", rule.type === "income" ? "text-income" : "text-foreground")}>
                {rule.type === "income" ? "+" : "−"}
                {rule.currency === "USD" && rule.originalAmount !== null ? usd.format(rule.originalAmount) : krw.format(rule.amountKrw)}
              </p>
            </li>
          ))}
        </ul>
      )}

      <RecurringSheet open={open} onOpenChange={setOpen} categories={categories} paymentMethods={paymentMethods} />
    </FinanceSection>
  );
}
