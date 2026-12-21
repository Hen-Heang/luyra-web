"use client";

import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import { MerchantNamesSection } from "@/components/finance/subscriptions/merchant-names-section";

/**
 * Merchant name cleanup (merge spelling variants so their payments count
 * together), moved off the Subscriptions screen into its own panel. Nothing
 * merges without the user confirming each suggestion.
 */
export function MerchantNamesSheet({ open, onOpenChange, onChanged }: { open: boolean; onOpenChange: (open: boolean) => void; onChanged?: () => void }) {
  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Manage merchants"
      description="Merge different names for the same merchant. Transactions keep their original descriptions."
      size="full"
    >
      {open && (
        <MerchantNamesSection onChanged={() => onChanged?.()} />
      )}
    </ResponsiveSheet>
  );
}
