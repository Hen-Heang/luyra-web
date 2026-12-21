"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, ChevronDown, Loader2, RefreshCw, Save, Search, Trash2, WalletCards } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { CategoryIcon } from "@/components/finance/ui/finance-primitives";
import { TemplateStrip } from "@/components/finance/transactions/template-strip";
import { AmountInput } from "@/components/finance/transactions/amount-input";
import { DescriptionSuggestions } from "@/components/finance/transactions/description-suggestions";
import type { DescriptionSuggestion } from "@/lib/api/finance";
import { QUICK_AMOUNTS, groupAmount, sanitizeAmount } from "@/lib/finance/amount-entry";
import { krw } from "@/lib/finance-format";
import { exchangeRateQuery } from "@/lib/query/finance-queries";
import { createSubmitLock } from "@/lib/submit-lock";
import { collapsedCategories, defaultPaymentMethodId, orderByRecentUse, type EntryHints } from "@/lib/finance/entry-hints";
import { cn } from "@/lib/utils";
import type { CreateTransactionInput, CreateTransactionTemplateInput } from "@/lib/validation/finance";
import type { Category, Currency, PaymentMethod, Transaction, TransactionTemplate, TransactionType } from "@/types/finance";

// Rates arrive with up to 4+ decimals; the input only needs 2 (matches step="0.01").
function formatRate(rate: number): string {
  return String(Math.round(rate * 100) / 100);
}

function localToday(daysAgo = 0): string {
  const now = new Date();
  now.setDate(now.getDate() - daysAgo);
  const localTime = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return localTime.toISOString().slice(0, 10);
}

export function TransactionSheet({
  mode,
  transaction,
  categories,
  paymentMethods,
  templates,
  open,
  onOpenChange,
  onSave,
  onSaveTemplate,
  onDeleteTemplate,
  entryHints,
  onDelete,
}: {
  mode: "create" | "edit";
  transaction?: Transaction;
  /** Edit mode only: asks the caller to confirm and delete this transaction. */
  onDelete?: () => void;
  categories: Category[];
  paymentMethods: PaymentMethod[];
  templates: TransactionTemplate[];
  /** Recent categories / most-used payment method; optional ordering hints. */
  entryHints?: EntryHints;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (input: CreateTransactionInput) => Promise<void>;
  onSaveTemplate: (input: CreateTransactionTemplateInput) => Promise<void>;
  onDeleteTemplate: (template: TransactionTemplate) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" size="form">
        <SheetHeader className="pr-16">
          <SheetTitle className="text-[17px]">{mode === "create" ? "Add transaction" : "Edit transaction"}</SheetTitle>
          <SheetDescription className="sr-only">
            {mode === "create" ? "Record income or an expense." : "Update the details for this transaction."}
          </SheetDescription>
        </SheetHeader>
        {open && (
          <TransactionSheetFields
            key={`${mode}-${transaction?.id ?? "create"}`}
            mode={mode}
            transaction={transaction}
            categories={categories}
            paymentMethods={paymentMethods}
            templates={templates}
            onSave={onSave}
            onSaveTemplate={onSaveTemplate}
            onDeleteTemplate={onDeleteTemplate}
            entryHints={entryHints}
            onOpenChange={onOpenChange}
            onDelete={onDelete}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function TransactionSheetFields({
  mode,
  transaction,
  categories,
  paymentMethods,
  templates,
  onSave,
  onSaveTemplate,
  onDeleteTemplate,
  onOpenChange,
  entryHints,
  onDelete,
}: {
  mode: "create" | "edit";
  transaction?: Transaction;
  entryHints?: EntryHints;
  onDelete?: () => void;
  categories: Category[];
  paymentMethods: PaymentMethod[];
  templates: TransactionTemplate[];
  onSave: (input: CreateTransactionInput) => Promise<void>;
  onSaveTemplate: (input: CreateTransactionTemplateInput) => Promise<void>;
  onDeleteTemplate: (template: TransactionTemplate) => void;
  onOpenChange: (open: boolean) => void;
}) {
  const [type, setType] = useState<TransactionType>(transaction?.type ?? "expense");
  const [currency, setCurrency] = useState<Currency>(transaction?.currency ?? "KRW");
  const [amount, setAmount] = useState(
    transaction ? String(transaction.currency === "USD" ? transaction.originalAmount : transaction.amountKrw) : ""
  );
  const queryClient = useQueryClient();
  const hasStoredRate = transaction?.currency === "USD" && transaction.exchangeRate != null;
  // A rate already in the cache fills the field on first render, with no
  // loading flash; the effect below still revalidates it once it goes stale.
  const [cachedRate] = useState(() =>
    hasStoredRate ? undefined : queryClient.getQueryData(exchangeRateQuery.queryKey)
  );
  const [exchangeRate, setExchangeRate] = useState(
    transaction?.exchangeRate != null ? formatRate(transaction.exchangeRate) : cachedRate ? formatRate(cachedRate.rate) : ""
  );
  const [rateFetch, setRateFetch] = useState<{ state: "idle" | "loading" | "error"; fallback: boolean }>({
    state: hasStoredRate || cachedRate ? "idle" : "loading",
    fallback: cachedRate?.fallback ?? false,
  });
  const [categoryId, setCategoryId] = useState(transaction?.categoryId ?? "");
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [categoryQuery, setCategoryQuery] = useState("");
  const [description, setDescription] = useState(transaction?.description ?? "");
  // Opens on typing, closes on pick or Escape — so suggestions don't show for
  // a pre-filled edit until the user actually changes the text.
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [date, setDate] = useState(transaction?.date ?? localToday());
  // Null until the user (or a template/suggestion) picks one. Until then a new
  // entry uses the most-used method (else "Bank"), derived on every render so
  // it still applies when the lookups arrive after the sheet opened.
  const [paymentMethodChoice, setPaymentMethodId] = useState<string | null>(
    transaction ? (transaction.paymentMethodId ?? "") : null
  );
  const paymentMethodId = paymentMethodChoice ?? defaultPaymentMethodId(paymentMethods, entryHints);
  const [note, setNote] = useState(transaction?.note ?? "");
  // Note and "save as template" wait behind "More details"; an entry that
  // already has a note opens with it shown.
  const [moreOpen, setMoreOpen] = useState(note !== "");
  // The rate editor is folded into a one-line summary (≈ KRW and the rate);
  // it opens on tap, or by itself when the live rate cannot be fetched.
  const [rateOpen, setRateOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [templateMessage, setTemplateMessage] = useState<string | null>(null);
  const amountInputRef = useRef<HTMLInputElement>(null);
  const descriptionInputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  // Synchronous double-submit guard; `pending` only disables after a render.
  const submitLock = useRef(createSubmitLock());

  const parsedAmount = Number(amount);
  const parsedExchangeRate = Number(exchangeRate);
  const hasValidAmount = amount.trim() !== "" && Number.isFinite(parsedAmount) && parsedAmount > 0;
  const hasValidRate = exchangeRate.trim() !== "" && Number.isFinite(parsedExchangeRate) && parsedExchangeRate > 0;
  const previewKrw = currency === "USD" && hasValidAmount && hasValidRate ? Math.round(parsedAmount * parsedExchangeRate) : null;

  // Recently used categories first, so the usual pick is in the first row.
  const availableCategories = orderByRecentUse(
    categories.filter((category) => category.type === type || category.type === "both"),
    entryHints?.recentCategoryIds[type] ?? []
  );
  // Collapsed, the picker shows the usual few; "Show all" expands it in place.
  // (It used to be a capped box that scrolled inside the scrolling sheet.)
  const collapsed = collapsedCategories(availableCategories, categoryId);
  const shownCategories = showAllCategories ? availableCategories : collapsed.visible;

  useEffect(() => {
    if (!window.matchMedia("(min-width: 768px)").matches) return;
    const frame = window.requestAnimationFrame(() => amountInputRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (hasStoredRate) return;

    let active = true;
    void queryClient
      .query(exchangeRateQuery)
      .then((result) => {
        if (!active) return;
        setExchangeRate(formatRate(result.rate));
        setRateFetch({ state: "idle", fallback: result.fallback });
      })
      .catch(() => {
        if (!active) return;
        setRateFetch({ state: "error", fallback: false });
      });

    return () => {
      active = false;
    };
  }, [hasStoredRate, queryClient]);

  function handleTypeChange(nextType: TransactionType) {
    setType(nextType);
    setCategoryId((current) =>
      categories.some((category) => category.id === current && (category.type === nextType || category.type === "both"))
        ? current
        : ""
    );
  }

  // A new entry takes the suggestion's last category (when it fits this type)
  // and payment method too. Editing an existing entry only swaps the text, so
  // a suggestion never silently refiles something already recorded.
  function applySuggestion(suggestion: DescriptionSuggestion) {
    setDescription(suggestion.description);
    setSuggestionsOpen(false);
    if (mode !== "create") return;
    if (suggestion.categoryId && availableCategories.some((category) => category.id === suggestion.categoryId)) {
      setCategoryId(suggestion.categoryId);
    }
    if (suggestion.paymentMethodId && paymentMethods.some((method) => method.id === suggestion.paymentMethodId)) {
      setPaymentMethodId(suggestion.paymentMethodId);
    }
  }

  function applyTemplate(template: TransactionTemplate) {
    setType(template.type);
    setCurrency("KRW");
    setAmount(String(template.amountKrw));
    setCategoryId(template.categoryId ?? "");
    setDescription(template.description);
    setPaymentMethodId(template.paymentMethodId ?? "");
    setNote(template.note ?? "");
    setTemplateMessage(null);
  }

  async function fetchLiveRate() {
    setRateFetch({ state: "loading", fallback: false });
    try {
      const result = await queryClient.query({ ...exchangeRateQuery, staleTime: 0 });
      setExchangeRate(formatRate(result.rate));
      setRateFetch({ state: "idle", fallback: result.fallback });
    } catch {
      setRateFetch({ state: "error", fallback: false });
    }
  }

  function handleCurrencyChange(next: Currency) {
    setCurrency(next);
    // KRW has no minor unit, so "12.50" becomes "12".
    setAmount((current) => sanitizeAmount(current, next));
    if (next === "USD" && exchangeRate.trim() === "" && rateFetch.state !== "loading") {
      void fetchLiveRate();
    }
  }

  function addQuickAmount(step: number) {
    setAmount((current) => {
      const next = (Number(current) || 0) + step;
      return currency === "USD" ? String(Math.round(next * 100) / 100) : String(next);
    });
  }

  // Enter on the amount moves on to the description, or saves once it's filled.
  function handleAmountEnter() {
    if (description.trim() === "") descriptionInputRef.current?.focus();
    else formRef.current?.requestSubmit();
  }

  async function handleSaveAsTemplate() {
    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setTemplateMessage("Enter an amount first.");
      return;
    }
    const parsedRate = currency === "USD" ? Number(exchangeRate) : null;
    if (currency === "USD" && (!Number.isFinite(parsedRate) || (parsedRate as number) <= 0)) {
      setTemplateMessage("Enter a valid exchange rate first.");
      return;
    }
    if (description.trim().length === 0) {
      setTemplateMessage("Enter a description first.");
      return;
    }

    setSavingTemplate(true);
    setTemplateMessage(null);
    try {
      await onSaveTemplate({
        type,
        description: description.trim(),
        amountKrw: currency === "USD" ? Math.round(parsedAmount * (parsedRate as number)) : parsedAmount,
        categoryId: categoryId || null,
        paymentMethodId: paymentMethodId || null,
        note: note.trim() || null,
      });
      setTemplateMessage(currency === "USD" ? "Template saved (converted to KRW)." : "Template saved.");
    } catch (err) {
      setTemplateMessage(err instanceof Error ? err.message : "Couldn't save the template.");
    } finally {
      setSavingTemplate(false);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError("Enter an amount greater than 0.");
      return;
    }
    const parsedRate = currency === "USD" ? Number(exchangeRate) : null;
    if (currency === "USD" && (!Number.isFinite(parsedRate) || (parsedRate as number) <= 0)) {
      setError("Enter a valid exchange rate.");
      return;
    }
    if (description.trim().length === 0) {
      setError("Description is required.");
      return;
    }

    if (!submitLock.current.tryAcquire()) return;
    setPending(true);
    setError(null);
    try {
      await onSave({
        date,
        type,
        currency,
        amountKrw: currency === "KRW" ? parsedAmount : undefined,
        originalAmount: currency === "USD" ? parsedAmount : undefined,
        exchangeRate: currency === "USD" ? (parsedRate as number) : undefined,
        description: description.trim(),
        categoryId: categoryId || null,
        paymentMethodId: paymentMethodId || null,
        note: note.trim() || null,
      });
      onOpenChange(false);
    } catch {
      setError("Couldn't save the transaction. Try again.");
    } finally {
      submitLock.current.release();
      setPending(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 pt-1 pb-4">
        {mode === "create" && <TemplateStrip templates={templates} onApply={applyTemplate} onDelete={onDeleteTemplate} />}

        <div className="grid grid-cols-2 gap-1 rounded-xl bg-secondary/70 p-1" role="radiogroup" aria-label="Transaction type">
          {(["expense", "income"] as const).map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={type === option}
              onClick={() => handleTypeChange(option)}
              className={cn(
                "min-h-10 rounded-lg text-sm font-semibold capitalize transition-colors",
                type === option
                  ? cn("bg-background shadow-sm", option === "expense" ? "text-foreground" : "text-income")
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {option}
            </button>
          ))}
        </div>

        <div>
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="transaction-amount" className="text-muted-foreground">
              {type === "expense" ? "Amount spent" : "Amount received"}
            </Label>
            <div className="flex gap-0.5 rounded-lg bg-secondary/70 p-0.5" role="radiogroup" aria-label="Currency">
              {(["KRW", "USD"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={currency === option}
                  onClick={() => handleCurrencyChange(option)}
                  className={cn(
                    "min-h-9 min-w-12 rounded-md px-2 text-xs font-semibold transition-colors sm:min-h-7",
                    currency === option ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-1 border-b pb-1 focus-within:border-foreground/40">
            <AmountInput
              ref={amountInputRef}
              id="transaction-amount"
              value={amount}
              currency={currency}
              tone={type}
              onValueChange={setAmount}
              onEnter={handleAmountEnter}
            />
          </div>

          {currency === "USD" && (
            <div className="mt-2 space-y-2">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                {previewKrw !== null && (
                  <span className="money font-semibold text-foreground" aria-live="polite">
                    ≈ {krw.format(previewKrw)}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setRateOpen((current) => !current)}
                  aria-expanded={rateOpen}
                  aria-controls="transaction-rate-editor"
                  className="money flex min-h-9 items-center gap-1 rounded-md hover:text-foreground sm:min-h-7"
                >
                  {rateFetch.state === "loading" && !hasValidRate
                    ? "Fetching rate…"
                    : hasValidRate
                      ? `1 USD = ₩${groupAmount(exchangeRate)}`
                      : "Set exchange rate"}
                  <ChevronDown className={cn("size-3.5 transition-transform", rateOpen && "rotate-180")} aria-hidden="true" />
                </button>
                {rateFetch.fallback && <span className="text-warning">Fallback rate</span>}
                {/* Attribution required by the provider's free Open Access terms. */}
                <a href="https://www.exchangerate-api.com" target="_blank" rel="noopener noreferrer" className="ml-auto text-[11px] underline-offset-2 hover:underline">
                  Rates by Exchange Rate API
                </a>
              </div>

              {(rateOpen || rateFetch.state === "error") && (
                <div id="transaction-rate-editor" className="rounded-xl bg-secondary/50 p-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Label htmlFor="transaction-exchange-rate" className="text-xs text-muted-foreground">
                      1 USD =
                    </Label>
                    <div className="flex h-11 min-w-0 flex-1 items-center rounded-xl border border-input bg-background px-2 focus-within:ring-2 focus-within:ring-ring sm:h-9 sm:flex-none">
                      <span className="text-xs text-muted-foreground">₩</span>
                      <input
                        id="transaction-exchange-rate"
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="0.01"
                        value={exchangeRate}
                        onChange={(event) => setExchangeRate(event.target.value)}
                        required={currency === "USD"}
                        aria-label="KRW value of one US dollar"
                        className="money min-w-0 w-full bg-transparent px-1.5 text-base font-medium outline-none sm:w-24 sm:text-sm [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => void fetchLiveRate()}
                      disabled={rateFetch.state === "loading"}
                      aria-label="Refresh USD to KRW exchange rate"
                      className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs font-semibold text-foreground hover:bg-background disabled:opacity-50 sm:min-h-9"
                    >
                      <RefreshCw className={cn("size-3.5", rateFetch.state === "loading" && "animate-spin")} aria-hidden="true" />
                      {rateFetch.state === "loading" ? "Updating" : "Refresh"}
                    </button>
                  </div>
                  {rateFetch.state === "error" && (
                    <p className="mt-2 text-xs text-destructive">Couldn&apos;t fetch a live rate. You can enter the rate manually.</p>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="mt-3 flex gap-1.5 overflow-x-auto [scrollbar-width:none]" role="group" aria-label="Add to amount">
            {QUICK_AMOUNTS[currency].map((step) => (
              <button
                key={step}
                type="button"
                onClick={() => addQuickAmount(step)}
                className="money min-h-9 shrink-0 rounded-full bg-secondary/70 px-3 text-xs font-medium text-foreground transition-colors hover:bg-secondary active:scale-[0.97]"
              >
                +{currency === "USD" ? "$" : ""}
                {groupAmount(String(step))}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <p id="transaction-category-label" className="text-sm font-medium leading-none">Category</p>
            {availableCategories.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setShowAllCategories((open) => !open);
                  setCategoryQuery("");
                }}
                aria-expanded={showAllCategories}
                aria-controls="transaction-category-all"
                className="-my-2 min-h-11 rounded-md px-2 text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {showAllCategories ? "Done" : `All ${availableCategories.length}`}
              </button>
            )}
          </div>
          {availableCategories.length === 0 ? (
            <p className="text-xs text-muted-foreground">No {type} categories yet.</p>
          ) : showAllCategories ? (
            <div id="transaction-category-all" className="space-y-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input
                  type="search"
                  value={categoryQuery}
                  onChange={(event) => setCategoryQuery(event.target.value)}
                  placeholder="Search categories"
                  aria-label="Search categories"
                  className="pl-9"
                  autoComplete="off"
                />
              </div>
              <ul className="divide-y divide-border rounded-xl border" role="radiogroup" aria-labelledby="transaction-category-label">
                {[null, ...availableCategories]
                  .filter((category) => !categoryQuery.trim() || (category?.name ?? "No category").toLowerCase().includes(categoryQuery.trim().toLowerCase()))
                  .map((category) => {
                    const selected = (category?.id ?? "") === categoryId;
                    return (
                      <li key={category?.id ?? "none"}>
                        <button
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => {
                            setCategoryId(category?.id ?? "");
                            setShowAllCategories(false);
                          }}
                          className="flex min-h-12 w-full items-center gap-3 px-3 text-left text-sm transition-colors hover:bg-secondary/50"
                        >
                          {category ? (
                            <CategoryIcon icon={category.icon} color={category.color} className="size-8 text-sm" />
                          ) : (
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-secondary"><WalletCards className="size-3.5" aria-hidden="true" /></span>
                          )}
                          <span className="min-w-0 flex-1 truncate font-medium">{category?.name ?? "No category"}</span>
                          {selected && <Check className="size-4 shrink-0 text-brand-text" aria-hidden="true" />}
                        </button>
                      </li>
                    );
                  })}
              </ul>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-1.5 xs:grid-cols-3" role="radiogroup" aria-labelledby="transaction-category-label">
              {shownCategories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  role="radio"
                  onClick={() => setCategoryId(category.id)}
                  aria-checked={categoryId === category.id}
                  className={cn(
                    "flex min-h-11 min-w-0 items-center gap-2 rounded-xl border px-2 text-left text-[13px] font-medium transition-colors active:scale-[0.98]",
                    categoryId === category.id
                      ? "border-brand bg-brand/10 text-foreground ring-1 ring-brand"
                      : "border-transparent bg-secondary/60 text-foreground/80 hover:bg-secondary hover:text-foreground"
                  )}
                >
                  <CategoryIcon icon={category.icon} color={category.color} className="size-7 rounded-lg text-sm" />
                  <span className="min-w-0 flex-1 truncate">{category.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="transaction-description">Description</Label>
          <Input
            ref={descriptionInputRef}
            id="transaction-description"
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
              setSuggestionsOpen(true);
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape" && suggestionsOpen) {
                event.stopPropagation();
                setSuggestionsOpen(false);
              }
            }}
            placeholder="What was this for?"
            autoComplete="off"
            enterKeyHint="done"
            required
          />
          <DescriptionSuggestions
            query={description}
            type={type}
            open={suggestionsOpen}
            categories={categories}
            onPick={applySuggestion}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="transaction-payment-method">Paid with</Label>
            <select
              id="transaction-payment-method"
              value={paymentMethodId}
              onChange={(event) => setPaymentMethodId(event.target.value)}
              className="flex h-11 min-h-11 w-full min-w-0 rounded-xl border border-input bg-transparent px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
            >
              <option value="">None</option>
              {paymentMethods.map((method) => (
                <option key={method.id} value={method.id}>
                  {method.icon ? `${method.icon} ` : ""}
                  {method.name}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="transaction-date">Date</Label>
            <Input id="transaction-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
          </div>
        </div>
        <div className="-mt-3 flex gap-1" role="group" aria-label="Quick dates">
          {[
            { label: "Today", value: localToday() },
            { label: "Yesterday", value: localToday(1) },
          ].map((option) => (
            <button
              key={option.label}
              type="button"
              onClick={() => setDate(option.value)}
              aria-pressed={date === option.value}
              className={cn(
                "min-h-9 rounded-full px-3 text-xs font-medium transition-colors",
                date === option.value ? "bg-foreground text-background" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
              )}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div className="rounded-xl border">
          <button
            type="button"
            onClick={() => setMoreOpen((open) => !open)}
            aria-expanded={moreOpen}
            aria-controls="transaction-more-details"
            className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-3 text-left text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span>
              More details
              <span className="ml-2 text-xs font-normal text-muted-foreground">{note.trim() ? "Note added" : mode === "create" ? "Note, save as template" : "Note"}</span>
            </span>
            <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", moreOpen && "rotate-180")} aria-hidden="true" />
          </button>
          {moreOpen && (
            <div id="transaction-more-details" className="space-y-3 border-t p-3">
              <div className="space-y-1.5">
                <Label htmlFor="transaction-note">Note (optional)</Label>
                <Textarea id="transaction-note" value={note} onChange={(event) => setNote(event.target.value)} rows={2} />
              </div>
              {mode === "create" && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={handleSaveAsTemplate}
                    disabled={savingTemplate}
                    className="min-h-11 text-xs font-semibold text-foreground underline-offset-4 hover:underline disabled:opacity-50 sm:min-h-9"
                  >
                    {savingTemplate ? "Saving…" : "Save as template"}
                  </button>
                  {templateMessage && <span className="text-xs text-muted-foreground" role="status">{templateMessage}</span>}
                </div>
              )}
            </div>
          )}
        </div>

        {error && (
          <p className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive" role="alert">
            {error}
          </p>
        )}
      </div>

      <SheetFooter>
        {mode === "edit" && onDelete && (
          <Button type="button" variant="ghost" size="icon" onClick={onDelete} disabled={pending} aria-label="Delete transaction" className="size-11 shrink-0 text-destructive hover:bg-destructive/10 sm:size-11">
            <Trash2 />
          </Button>
        )}
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending} className="min-h-11 flex-1">
          Cancel
        </Button>
        <Button type="submit" disabled={pending} className="min-h-11 flex-1">
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
          {mode === "create" ? "Add transaction" : "Save changes"}
        </Button>
      </SheetFooter>
    </form>
  );
}
