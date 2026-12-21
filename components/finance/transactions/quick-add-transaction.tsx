"use client";

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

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
 * The globally-mounted "add a transaction" sheet. It has no button of its own:
 * the mobile bar's centre button and the tablet/desktop header's "Add
 * transaction" open it via `openQuickAdd()`, so each viewport shows one Add.
 */
export function QuickAddTransaction() {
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
  );
}
