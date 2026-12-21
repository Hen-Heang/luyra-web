"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import { BUDGET_PREFERENCES_FORM_ID, BudgetPreferencesForm } from "@/components/finance/budgets/budget-preferences-form";

/** Budget preferences in a drawer (desktop) or bottom sheet (phone). Used by Budget and Settings. */
export function BudgetPreferencesSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [pending, setPending] = useState(false);

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Budget preferences"
      description="Targets, money rule and warning thresholds."
      footer={
        <>
          <Button type="button" variant="outline" className="min-h-11 flex-1" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" form={BUDGET_PREFERENCES_FORM_ID} className="min-h-11 flex-1" disabled={pending}>
            {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
            {pending ? "Saving…" : "Save"}
          </Button>
        </>
      }
    >
      {open && <BudgetPreferencesForm onPendingChange={setPending} onSaved={() => onOpenChange(false)} />}
    </ResponsiveSheet>
  );
}
