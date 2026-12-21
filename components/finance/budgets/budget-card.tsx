"use client";

import { CircleAlert, MoreHorizontal, Pencil } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CategoryIcon, FinanceProgress } from "@/components/finance/ui/finance-primitives";
import { BUDGET_STATUS_META, BUDGET_STATUS_TEXT_CLASS } from "@/components/finance/ui/budget-status";
import { krw } from "@/lib/finance-format";
import type { BudgetPerformance } from "@/types/finance";

export function BudgetCard({
  budget,
  onEdit,
  onRemoveRequest,
}: {
  budget: BudgetPerformance;
  onEdit: (budget: BudgetPerformance) => void;
  onRemoveRequest: (budget: BudgetPerformance) => void;
}) {
  const status = BUDGET_STATUS_META[budget.status];
  const StatusIcon = status.icon;

  return (
    <li className="flex items-center gap-3 px-3 py-3 sm:px-4">
      <CategoryIcon icon={budget.categoryIcon} color={budget.categoryColor} className="size-9 text-base" />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="min-w-0 truncate text-sm font-medium">{budget.categoryName}</p>
          <p className="money shrink-0 whitespace-nowrap text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">{krw.format(budget.spentKrw)}</span> / {krw.format(budget.budgetKrw)}
          </p>
        </div>
        <div className="mt-1.5">
          <FinanceProgress value={budget.usagePct} label={`${budget.categoryName} budget ${budget.usagePct}% used`} tone={status.tone} />
        </div>
        <div className="mt-1 flex items-center justify-between gap-2 text-[11px] sm:text-xs">
          <span className={`flex items-center gap-1 font-medium ${BUDGET_STATUS_TEXT_CLASS[budget.status]}`}>
            <StatusIcon className="size-3" aria-hidden="true" />
            {status.label}
          </span>
          <span className="money whitespace-nowrap text-muted-foreground">
            {budget.overBudget
              ? `${krw.format(Math.abs(budget.remainingKrw))} over`
              : `${krw.format(budget.remainingKrw)} left`}
          </span>
        </div>
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary active:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={`Actions for ${budget.categoryName} budget`}
          >
            <MoreHorizontal className="size-4" aria-hidden="true" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => onEdit(budget)}>
            <Pencil className="size-4" aria-hidden="true" />
            Edit
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onSelect={() => onRemoveRequest(budget)}>
            <CircleAlert className="size-4" aria-hidden="true" />
            Remove
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}
