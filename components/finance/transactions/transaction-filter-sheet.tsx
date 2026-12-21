"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import { krw } from "@/lib/finance-format";
import type { TransactionSort } from "@/lib/validation/finance";
import type { Category, PaymentMethod } from "@/types/finance";

export const SORT_OPTIONS: { label: string; value: TransactionSort }[] = [
  { label: "Newest first", value: "date_desc" },
  { label: "Oldest first", value: "date_asc" },
  { label: "Amount: high to low", value: "amount_desc" },
  { label: "Amount: low to high", value: "amount_asc" },
];

export type TransactionFilters = {
  categoryId: string;
  paymentMethodId: string;
  amountMin: number | undefined;
  amountMax: number | undefined;
  sort: TransactionSort;
};

export const EMPTY_FILTERS: TransactionFilters = {
  categoryId: "",
  paymentMethodId: "",
  amountMin: undefined,
  amountMax: undefined,
  sort: "date_desc",
};

/** How many filters differ from the defaults (sort counts as one). */
export function activeFilterCount(filters: TransactionFilters): number {
  return [
    filters.categoryId !== "",
    filters.paymentMethodId !== "",
    filters.amountMin !== undefined || filters.amountMax !== undefined,
    filters.sort !== "date_desc",
  ].filter(Boolean).length;
}

function parseAmount(value: string): number | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

const FIELD =
  "h-11 w-full min-w-0 rounded-xl border border-input bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm";

/**
 * Every list filter in one panel: category, payment method, amount range and
 * sort. Changes are a draft until "Show results"; closing discards them.
 */
export function TransactionFilterSheet({
  open,
  onOpenChange,
  filters,
  onApply,
  categories,
  paymentMethods,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  filters: TransactionFilters;
  onApply: (filters: TransactionFilters) => void;
  categories: Category[];
  paymentMethods: PaymentMethod[];
}) {
  return (
    <ResponsiveSheet open={open} onOpenChange={onOpenChange} title="Filters" description="Narrow this month's transactions.">
      {open && <FilterFields key={JSON.stringify(filters)} initial={filters} onApply={onApply} onCancel={() => onOpenChange(false)} categories={categories} paymentMethods={paymentMethods} />}
    </ResponsiveSheet>
  );
}

function FilterFields({
  initial,
  onApply,
  onCancel,
  categories,
  paymentMethods,
}: {
  initial: TransactionFilters;
  onApply: (filters: TransactionFilters) => void;
  onCancel: () => void;
  categories: Category[];
  paymentMethods: PaymentMethod[];
}) {
  const [categoryId, setCategoryId] = useState(initial.categoryId);
  const [paymentMethodId, setPaymentMethodId] = useState(initial.paymentMethodId);
  const [amountMin, setAmountMin] = useState(initial.amountMin !== undefined ? String(initial.amountMin) : "");
  const [amountMax, setAmountMax] = useState(initial.amountMax !== undefined ? String(initial.amountMax) : "");
  const [sort, setSort] = useState<TransactionSort>(initial.sort);

  function reset() {
    setCategoryId("");
    setPaymentMethodId("");
    setAmountMin("");
    setAmountMax("");
    setSort("date_desc");
  }

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        onApply({ categoryId, paymentMethodId, amountMin: parseAmount(amountMin), amountMax: parseAmount(amountMax), sort });
      }}
    >
      <div className="space-y-1.5">
        <label htmlFor="filter-category" className="text-sm font-medium">Category</label>
        <select id="filter-category" value={categoryId} onChange={(event) => setCategoryId(event.target.value)} className={FIELD}>
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.icon ? `${category.icon} ` : ""}
              {category.name}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="filter-payment-method" className="text-sm font-medium">Payment method</label>
        <select id="filter-payment-method" value={paymentMethodId} onChange={(event) => setPaymentMethodId(event.target.value)} className={FIELD}>
          <option value="">All methods</option>
          {paymentMethods.map((method) => (
            <option key={method.id} value={method.id}>
              {method.icon ? `${method.icon} ` : ""}
              {method.name}
            </option>
          ))}
        </select>
      </div>

      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium">Amount (₩)</legend>
        <div className="grid grid-cols-2 gap-2">
          <input id="filter-amount-min" aria-label="Minimum amount in won" type="number" inputMode="numeric" min="0" placeholder="Min" value={amountMin} onChange={(event) => setAmountMin(event.target.value)} className={FIELD} />
          <input id="filter-amount-max" aria-label="Maximum amount in won" type="number" inputMode="numeric" min="0" placeholder="Max" value={amountMax} onChange={(event) => setAmountMax(event.target.value)} className={FIELD} />
        </div>
      </fieldset>

      <div className="space-y-1.5">
        <label htmlFor="filter-sort" className="text-sm font-medium">Sort by</label>
        <select id="filter-sort" value={sort} onChange={(event) => setSort(event.target.value as TransactionSort)} className={FIELD}>
          {SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </div>

      <div className="sticky bottom-0 -mx-4 mt-1 flex gap-2 border-t bg-background px-4 pt-3 pb-[max(0.25rem,env(safe-area-inset-bottom))]">
        <Button type="button" variant="ghost" className="min-h-11" onClick={reset}>Reset</Button>
        <Button type="button" variant="outline" className="min-h-11 flex-1" onClick={onCancel}>Cancel</Button>
        <Button type="submit" className="min-h-11 flex-1">Show results</Button>
      </div>
    </form>
  );
}

/** Removable chips for the filters in effect, plus "Clear all". */
export function ActiveFilterChips({
  filters,
  onChange,
  categories,
  paymentMethods,
}: {
  filters: TransactionFilters;
  onChange: (filters: TransactionFilters) => void;
  categories: Category[];
  paymentMethods: PaymentMethod[];
}) {
  const chips: { key: string; label: string; clear: Partial<TransactionFilters> }[] = [];
  if (filters.categoryId) {
    const category = categories.find((c) => c.id === filters.categoryId);
    chips.push({ key: "category", label: category?.name ?? "Category", clear: { categoryId: "" } });
  }
  if (filters.paymentMethodId) {
    const method = paymentMethods.find((m) => m.id === filters.paymentMethodId);
    chips.push({ key: "method", label: method?.name ?? "Payment method", clear: { paymentMethodId: "" } });
  }
  if (filters.amountMin !== undefined || filters.amountMax !== undefined) {
    const min = filters.amountMin !== undefined ? krw.format(filters.amountMin) : null;
    const max = filters.amountMax !== undefined ? krw.format(filters.amountMax) : null;
    chips.push({ key: "amount", label: min && max ? `${min}–${max}` : min ? `≥ ${min}` : `≤ ${max}`, clear: { amountMin: undefined, amountMax: undefined } });
  }
  if (filters.sort !== "date_desc") {
    chips.push({ key: "sort", label: SORT_OPTIONS.find((o) => o.value === filters.sort)?.label ?? "Sorted", clear: { sort: "date_desc" } });
  }
  if (chips.length === 0) return null;

  return (
    <ul className="flex flex-wrap items-center gap-1.5" aria-label="Active filters">
      {chips.map((chip) => (
        <li key={chip.key}>
          <button
            type="button"
            onClick={() => onChange({ ...filters, ...chip.clear })}
            aria-label={`Remove filter: ${chip.label}`}
            className="money inline-flex min-h-9 items-center gap-1 rounded-full bg-secondary py-1 pr-2 pl-3 text-xs font-medium text-foreground transition-colors hover:bg-secondary/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {chip.label}
            <X className="size-3.5 text-muted-foreground" aria-hidden="true" />
          </button>
        </li>
      ))}
      {chips.length > 1 && (
        <li>
          <button type="button" onClick={() => onChange(EMPTY_FILTERS)} className="min-h-9 rounded-full px-2 text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Clear all
          </button>
        </li>
      )}
    </ul>
  );
}
