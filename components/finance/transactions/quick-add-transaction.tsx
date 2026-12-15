"use client";

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";

import { TransactionSheet } from "@/components/finance/transactions/transaction-sheet";
import { createTransaction } from "@/lib/api/finance";
import { emitTransactionChanged } from "@/lib/finance-events";
import { QUICK_ADD_EVENT } from "@/lib/quick-add";
import {
  placeTransactionInLists,
  useCategories,
  useEntryHints,
  usePaymentMethods,
  useTemplateActions,
  useTemplates,
} from "@/lib/query/finance-queries";
import type { CreateTransactionInput } from "@/lib/validation/finance";

/**
 * The globally-mounted "add a transaction" sheet. On mobile the bottom bar's
 * center Add button opens it (via `openQuickAdd()`); on tablet/desktop a
 * floating button at the window's bottom-right does.
 */
export function QuickAddTransaction({ hideButton = false }: { hideButton?: boolean }) {
  const [open, setOpen] = useState(false);
  // Fetched on first open, then served from the shared cache. If a lookup
  // fails the sheet still works with an empty picker; reopening retries.
  const { data: categories = [] } = useCategories({ enabled: open });
  const { data: paymentMethods = [] } = usePaymentMethods({ enabled: open });
  const { data: templates = [] } = useTemplates({ enabled: open });
  const { data: entryHints } = useEntryHints({ enabled: open });
  const { saveTemplate, removeTemplate } = useTemplateActions();
  const queryClient = useQueryClient();

  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(QUICK_ADD_EVENT, show);
    return () => window.removeEventListener(QUICK_ADD_EVENT, show);
  }, []);

  async function handleSave(input: CreateTransactionInput) {
    placeTransactionInLists(queryClient, await createTransaction(input));
    emitTransactionChanged();
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Add transaction"
        hidden={hideButton}
        className="fixed right-6 bottom-6 z-40 hidden size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-black/15 outline-none transition-transform active:scale-95 focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none md:flex"
      >
        <Plus className="size-5.5" strokeWidth={2.4} aria-hidden />
      </button>

      <TransactionSheet
        mode="create"
        categories={categories}
        paymentMethods={paymentMethods}
        templates={templates}
        open={open}
        onOpenChange={setOpen}
        onSave={handleSave}
        onSaveTemplate={saveTemplate}
        onDeleteTemplate={removeTemplate}
        entryHints={entryHints}
      />
    </>
  );
}
