"use client";

import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { CalendarClock, CheckCircle2, ListChecks, MoreHorizontal, Plus, ReceiptText, Repeat, Search, SlidersHorizontal, Store, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AmountText, FinanceEmptyState, FinanceErrorState, MonthSelector } from "@/components/finance/ui/finance-primitives";
import { TransactionRow } from "@/components/finance/transactions/transaction-row";
import { TransactionSheet } from "@/components/finance/transactions/transaction-sheet";
import { DeleteTransactionDialog } from "@/components/finance/transactions/delete-transaction-dialog";
import { RecurringSheet } from "@/components/finance/transactions/recurring-sheet";
import { BulkActionBar } from "@/components/finance/transactions/bulk-action-bar";
import {
  ActiveFilterChips,
  EMPTY_FILTERS,
  TransactionFilterSheet,
  activeFilterCount,
  type TransactionFilters,
} from "@/components/finance/transactions/transaction-filter-sheet";
import { MerchantNamesSheet } from "@/components/finance/subscriptions/merchant-names-sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { openQuickAdd } from "@/lib/quick-add";
import { emitTransactionChanged } from "@/lib/finance-events";
import { cn } from "@/lib/utils";
import { monthBounds, monthLabel } from "@/lib/finance-month";
import { krw } from "@/lib/finance-format";
import { ApiError } from "@/lib/api/client";
import { bulkTransactionAction, createTransaction, deleteTransaction, updateTransaction } from "@/lib/api/finance";
import {
  placeTransactionInLists,
  useCategories,
  useEntryHints,
  usePaymentMethods,
  useTemplateActions,
  useTemplates,
  useTransactionList,
} from "@/lib/query/finance-queries";
import type { BulkTransactionActionInput, CreateTransactionInput } from "@/lib/validation/finance";
import type { Transaction, TransactionType } from "@/types/finance";

const TYPE_TABS: { label: string; value: TransactionType | undefined }[] = [
  { label: "All", value: undefined },
  { label: "Income", value: "income" },
  { label: "Expense", value: "expense" },
];

function groupByDate(
  transactions: Transaction[]
): { date: string; items: Transaction[]; incomeKrw: number; expenseKrw: number }[] {
  const order: string[] = [];
  const groups = new Map<string, { items: Transaction[]; incomeKrw: number; expenseKrw: number }>();
  for (const transaction of transactions) {
    if (!groups.has(transaction.date)) {
      order.push(transaction.date);
      groups.set(transaction.date, { items: [], incomeKrw: 0, expenseKrw: 0 });
    }
    const group = groups.get(transaction.date)!;
    group.items.push(transaction);
    if (transaction.type === "income") group.incomeKrw += transaction.amountKrw;
    else group.expenseKrw += transaction.amountKrw;
  }
  return order.map((date) => ({ date, ...groups.get(date)! }));
}

function dateHeading(date: string): string {
  const today = new Date().toLocaleDateString("en-CA");
  const yesterday = new Date(Date.now() - 86_400_000).toLocaleDateString("en-CA");
  if (date === today) return "Today";
  if (date === yesterday) return "Yesterday";
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
}

function ListSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading transactions">
      {[0, 1].map((group) => (
        <div key={group} className="space-y-2">
          <div className="h-4 w-32 rounded bg-secondary motion-safe:animate-pulse" />
          <div className="overflow-hidden rounded-2xl border bg-card">
            {[0, 1, 2].map((row) => (
              <div key={row} className="flex items-center gap-3 border-b border-border p-4 last:border-b-0">
                <div className="size-10 shrink-0 rounded-xl bg-secondary motion-safe:animate-pulse" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="h-3.5 w-1/3 rounded bg-secondary motion-safe:animate-pulse" />
                  <div className="h-3 w-1/4 rounded bg-secondary motion-safe:animate-pulse" />
                </div>
                <div className="h-3.5 w-16 shrink-0 rounded bg-secondary motion-safe:animate-pulse" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function TransactionList() {
  const [monthOffset, setMonthOffset] = useState(0);
  const [typeFilter, setTypeFilter] = useState<TransactionType | undefined>(undefined);
  // Applied filters; the filter panel edits a draft and hands it back here.
  const [filters, setFilters] = useState<TransactionFilters>(EMPTY_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [merchantsOpen, setMerchantsOpen] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  // A failed lookup leaves its picker empty; the transaction list still works.
  const { data: categories = [] } = useCategories();
  const { data: paymentMethods = [] } = usePaymentMethods();
  const { data: templates = [] } = useTemplates();
  const { saveTemplate, removeTemplate } = useTemplateActions();
  const [sheet, setSheet] = useState<{ mode: "create" | "edit"; transaction?: Transaction } | null>(null);
  const { data: entryHints } = useEntryHints({ enabled: sheet?.mode === "create" });
  const queryClient = useQueryClient();
  const [recurringOpen, setRecurringOpen] = useState(false);
  // null = not selecting; otherwise the ids picked in selection mode.
  const [selection, setSelection] = useState<Set<string> | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkMessage, setBulkMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState(false);

  const { start, end } = monthBounds(monthOffset);
  // Each distinct filter set is its own cache entry, so flipping back to a
  // month or filter already seen renders instantly. Writes anywhere refresh
  // every entry via the transaction-changed invalidation in QueryProvider.
  const list = useTransactionList({
    start,
    end,
    type: typeFilter,
    categoryId: filters.categoryId || undefined,
    paymentMethodId: filters.paymentMethodId || undefined,
    amountMin: filters.amountMin,
    amountMax: filters.amountMax,
    sort: filters.sort,
    search: search || undefined,
  });
  const transactions = useMemo(() => list.data?.pages.flatMap((page) => page.transactions) ?? [], [list.data]);
  const loading = list.isPending;
  // A failed background refresh or "Load more" keeps the rows already shown;
  // only a first load with nothing to show becomes the full error state.
  const loadError = list.isError && !list.data;

  useEffect(() => {
    const timeout = setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => clearTimeout(timeout);
  }, [searchInput]);

  const grouped = useMemo(() => groupByDate(transactions), [transactions]);
  const filterCount = activeFilterCount(filters);
  const isFiltered = Boolean(search || typeFilter || filterCount > 0);

  // Only rows still on screen count as selected, so changing a filter or
  // month can never act on transactions the user can no longer see.
  const selectedTransactions = useMemo(
    () => (selection ? transactions.filter((transaction) => selection.has(transaction.id)) : []),
    [selection, transactions]
  );
  const selectedTypes = useMemo(() => new Set(selectedTransactions.map((t) => t.type)), [selectedTransactions]);

  function toggleSelected(transaction: Transaction) {
    setSelection((prev) => {
      const next = new Set(prev);
      if (next.has(transaction.id)) next.delete(transaction.id);
      else next.add(transaction.id);
      return next;
    });
  }

  async function runBulk(input: BulkTransactionActionInput, done: (affected: number) => string) {
    setBulkBusy(true);
    setBulkMessage(null);
    try {
      const { affected } = await bulkTransactionAction(input);
      setSelection(null);
      setBulkMessage({ tone: "success", text: done(affected) });
      emitTransactionChanged();
    } catch (error) {
      setBulkMessage({
        tone: "error",
        text: error instanceof ApiError && error.status !== undefined && error.status < 500
          ? error.message
          : "Couldn't update those transactions. Nothing was changed — try again.",
      });
    } finally {
      setBulkBusy(false);
    }
  }

  const countLabel = (count: number) => `${count} ${count === 1 ? "transaction" : "transactions"}`;

  // The saved row shows at once; the emitted event then refreshes every
  // cached list (see QueryProvider), which has the final say.
  async function handleSave(input: CreateTransactionInput) {
    const saved =
      sheet?.mode === "edit" && sheet.transaction
        ? await updateTransaction(sheet.transaction.id, input)
        : await createTransaction(input);
    placeTransactionInLists(queryClient, saved);
    emitTransactionChanged();
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteTransaction(deleteTarget.id);
      setDeleteTarget(null);
      emitTransactionChanged();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <MonthSelector
            label={monthLabel(monthOffset)}
            onPrevious={() => setMonthOffset((offset) => offset - 1)}
            onNext={() => setMonthOffset((offset) => offset + 1)}
            nextDisabled={monthOffset >= 0}
            ariaLabel="Transactions month selector"
            size="sm"
          />
          <div className="ml-auto flex shrink-0 gap-1.5">
            <Button
              variant="outline"
              size="sm"
              className={cn("min-h-11 px-3", filterCount > 0 && "border-foreground/40")}
              onClick={() => setFiltersOpen(true)}
              aria-haspopup="dialog"
              aria-label={filterCount > 0 ? `Filters, ${filterCount} active` : "Filters"}
            >
              <SlidersHorizontal />
              <span className="hidden xs:inline">Filters</span>
              {filterCount > 0 && (
                <span className="money flex size-5 items-center justify-center rounded-full bg-foreground text-[11px] font-semibold text-background">{filterCount}</span>
              )}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" className="size-11 sm:size-11" aria-label="More actions">
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-52">
                <DropdownMenuItem
                  disabled={transactions.length === 0 && !selection}
                  onSelect={() => {
                    setBulkMessage(null);
                    setSelection((prev) => (prev ? null : new Set()));
                  }}
                >
                  <ListChecks className="size-4" aria-hidden="true" />
                  {selection ? "Exit selection" : "Select transactions"}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => setRecurringOpen(true)}>
                  <CalendarClock className="size-4" aria-hidden="true" />
                  Scheduled transactions
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/finance/subscriptions">
                    <Repeat className="size-4" aria-hidden="true" />
                    Recurring and subscriptions
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setMerchantsOpen(true)}>
                  <Store className="size-4" aria-hidden="true" />
                  Manage merchants
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative min-w-0 flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search transactions"
              aria-label="Search transactions"
              className="h-11 w-full rounded-xl border bg-card pl-9 pr-11 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm [&::-webkit-search-cancel-button]:hidden"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput("")}
                className="absolute right-1 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary active:bg-secondary"
                aria-label="Clear search"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-secondary/70 p-1 sm:w-72" role="radiogroup" aria-label="Transaction type">
            {TYPE_TABS.map((tab) => (
              <button
                key={tab.label}
                type="button"
                role="radio"
                aria-checked={typeFilter === tab.value}
                onClick={() => setTypeFilter(tab.value)}
                className={cn(
                  "min-h-9 rounded-lg text-sm font-medium transition-colors",
                  typeFilter === tab.value ? "bg-background font-semibold text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <ActiveFilterChips filters={filters} onChange={setFilters} categories={categories} paymentMethods={paymentMethods} />
      </div>

      {selection && (
        <BulkActionBar
          selectedCount={selectedTransactions.length}
          selectedTypes={selectedTypes}
          visibleCount={transactions.length}
          categories={categories}
          busy={bulkBusy}
          onSelectAll={() => setSelection(new Set(transactions.map((transaction) => transaction.id)))}
          onCancel={() => setSelection(null)}
          onDelete={() =>
            runBulk({ action: "delete", ids: selectedTransactions.map((t) => t.id) }, (n) => `Deleted ${countLabel(n)}.`)
          }
          onRecategorize={(categoryId) =>
            runBulk(
              { action: "recategorize", ids: selectedTransactions.map((t) => t.id), categoryId },
              (n) => `Moved ${countLabel(n)} to ${categories.find((c) => c.id === categoryId)?.name ?? "No category"}.`
            )
          }
        />
      )}

      {bulkMessage && (
        <p
          role={bulkMessage.tone === "error" ? "alert" : "status"}
          className={cn(
            "rounded-xl px-4 py-3 text-sm",
            bulkMessage.tone === "error"
              ? "border border-destructive/30 bg-destructive/5 text-destructive"
              : "flex items-center gap-1.5 font-medium text-success"
          )}
        >
          {bulkMessage.tone === "success" && <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />}
          {bulkMessage.text}
        </p>
      )}

      {loadError ? (
        <FinanceErrorState
          title="Transactions unavailable"
          description="We couldn't load your transactions. Try again in a moment."
          onRetry={() => void list.refetch()}
        />
      ) : loading ? (
        <ListSkeleton />
      ) : transactions.length === 0 ? (
        <FinanceEmptyState
          icon={ReceiptText}
          title={isFiltered ? "No matching transactions" : "No transactions yet"}
          description={
            isFiltered
              ? "Try a different search, category, or amount range."
              : "Add your first income or expense to start tracking this month."
          }
          action={
            isFiltered ? undefined : (
              <Button variant="outline" size="sm" onClick={openQuickAdd}>
                <Plus />
                Add your first entry
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-4">
          {grouped.map(({ date, items, incomeKrw, expenseKrw }) => (
            <div key={date}>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1 py-1.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{dateHeading(date)}</p>
                <div className="flex gap-3 text-xs font-semibold tabular-nums">
                  {incomeKrw > 0 && <span className="text-success"><AmountText value={`+${krw.format(incomeKrw)}`} /></span>}
                  {expenseKrw > 0 && <span className="text-foreground"><AmountText value={`−${krw.format(expenseKrw)}`} /></span>}
                </div>
              </div>
              <div className="overflow-hidden rounded-2xl border bg-card">
                <div className="divide-y divide-border">
                  {items.map((transaction) => (
                    <TransactionRow
                      key={transaction.id}
                      transaction={transaction}
                      onEdit={(t) => setSheet({ mode: "edit", transaction: t })}
                      onDeleteRequest={setDeleteTarget}
                      selection={
                        selection ? { selected: selection.has(transaction.id), onToggle: toggleSelected } : undefined
                      }
                    />
                  ))}
                </div>
              </div>
            </div>
          ))}

          {list.isFetchNextPageError && (
            <p className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive" role="alert">
              Couldn&apos;t load more transactions.
            </p>
          )}

          {list.hasNextPage && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => void list.fetchNextPage()}
              disabled={list.isFetchingNextPage}
              className="min-h-11 w-full"
            >
              {list.isFetchingNextPage ? "Loading…" : "Load more"}
            </Button>
          )}
        </div>
      )}

      <TransactionSheet
        mode={sheet?.mode ?? "create"}
        transaction={sheet?.transaction}
        categories={categories}
        paymentMethods={paymentMethods}
        templates={templates}
        open={sheet !== null}
        onOpenChange={(open) => !open && setSheet(null)}
        onDelete={() => {
          if (!sheet?.transaction) return;
          setDeleteTarget(sheet.transaction);
          setSheet(null);
        }}
        onSave={handleSave}
        onSaveTemplate={saveTemplate}
        onDeleteTemplate={removeTemplate}
        entryHints={entryHints}
      />

      <TransactionFilterSheet
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        filters={filters}
        onApply={(next) => {
          setFilters(next);
          setFiltersOpen(false);
        }}
        categories={categories}
        paymentMethods={paymentMethods}
      />

      <MerchantNamesSheet open={merchantsOpen} onOpenChange={setMerchantsOpen} />

      <RecurringSheet
        open={recurringOpen}
        onOpenChange={setRecurringOpen}
        categories={categories}
        paymentMethods={paymentMethods}
      />

      <DeleteTransactionDialog
        isOpen={deleteTarget !== null}
        isDeleting={deleting}
        description={deleteTarget?.description ?? ""}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
