"use client";

import { Check, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AmountText, CategoryIcon } from "@/components/finance/ui/finance-primitives";
import { krw, usd } from "@/lib/finance-format";
import { cn } from "@/lib/utils";
import type { Transaction } from "@/types/finance";

function formatTime(createdAt: string): string | null {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

export function TransactionRow({
  transaction,
  onEdit,
  onDeleteRequest,
  selection,
}: {
  transaction: Transaction;
  onEdit: (transaction: Transaction) => void;
  onDeleteRequest: (transaction: Transaction) => void;
  /** Present while the list is in selection mode: a tap toggles instead of opening the editor. */
  selection?: { selected: boolean; onToggle: (transaction: Transaction) => void };
}) {
  const isIncome = transaction.type === "income";
  const time = formatTime(transaction.createdAt);
  const metaParts = [
    transaction.categoryName ?? (isIncome ? "Income" : "Uncategorized"),
    transaction.paymentMethodName,
    transaction.note,
  ].filter(Boolean);
  const meta = metaParts.join(" · ");
  const activate = () => (selection ? selection.onToggle(transaction) : onEdit(transaction));

  return (
    <div
      role={selection ? "checkbox" : "button"}
      aria-checked={selection ? selection.selected : undefined}
      aria-label={selection ? `Select ${transaction.description}` : undefined}
      tabIndex={0}
      onClick={activate}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          activate();
        }
      }}
      className={cn(
        "flex min-h-15 cursor-pointer items-center gap-3 px-3 py-2.5 transition-colors hover:bg-secondary/50 active:bg-secondary/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-4",
        selection?.selected && "bg-primary/5 hover:bg-primary/10"
      )}
    >
      <CategoryIcon icon={transaction.categoryIcon} color={transaction.categoryColor} className="size-9 text-base sm:size-10 sm:text-lg" />

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium" title={transaction.description}>
          {transaction.description}
        </p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground" title={meta}>
          {meta}
        </p>
      </div>

      <div className="shrink-0 text-right">
        <p className={cn("money whitespace-nowrap text-sm font-semibold", isIncome ? "text-income" : "text-foreground")}>
          <span className="sr-only">{isIncome ? "Income " : "Expense "}</span>
          <AmountText value={`${isIncome ? "+" : "−"}${krw.format(transaction.amountKrw)}`} />
        </p>
        <p className="money mt-0.5 whitespace-nowrap text-[11px] text-muted-foreground sm:text-xs">
          {transaction.currency === "USD" && transaction.originalAmount !== null
            ? `${usd.format(transaction.originalAmount)}${transaction.exchangeRate !== null ? ` @ ${krw.format(transaction.exchangeRate)}` : ""}`
            : time}
        </p>
      </div>

      {selection ? (
        <span
          aria-hidden="true"
          className={cn(
            "flex size-11 shrink-0 items-center justify-center",
            selection.selected ? "text-primary" : "text-muted-foreground"
          )}
        >
          <span
            className={cn(
              "flex size-5 items-center justify-center rounded border-2",
              selection.selected ? "border-primary bg-primary text-primary-foreground" : "border-input"
            )}
          >
            {selection.selected && <Check className="size-3.5" strokeWidth={3} />}
          </span>
        </span>
      ) : (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              onClick={(event) => event.stopPropagation()}
              className="-mr-2 hidden size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary active:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex"
              aria-label={`Actions for ${transaction.description}`}
            >
              <MoreHorizontal className="size-4" aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" onClick={(event) => event.stopPropagation()}>
            <DropdownMenuItem onSelect={() => onEdit(transaction)}>
              <Pencil className="size-4" aria-hidden="true" />
              Edit
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onSelect={() => onDeleteRequest(transaction)}>
              <Trash2 className="size-4" aria-hidden="true" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}
