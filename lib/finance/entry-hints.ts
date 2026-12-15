// Ordering and defaults for the Add sheet, so a frequent expense takes a few
// taps: the categories used most recently come first, and the payment method
// used most often is preselected. Pure functions; the hints come from
// GET /api/finance/entry-hints (last 90 days of the user's own entries).
import type { TransactionType } from "@/types/finance";

export interface EntryHints {
  /** Category ids by most recent use, per transaction type. */
  recentCategoryIds: Record<TransactionType, string[]>;
  /** The payment method used most for expenses, or null. */
  frequentPaymentMethodId: string | null;
}

export const EMPTY_ENTRY_HINTS: EntryHints = { recentCategoryIds: { income: [], expense: [] }, frequentPaymentMethodId: null };

/** Recently used first (most recent first), then the rest in their original order. Unknown ids are ignored. */
export function orderByRecentUse<T extends { id: string }>(items: T[], recentIds: string[]): T[] {
  const rank = new Map(recentIds.map((id, index) => [id, index]));
  return items
    .map((item, index) => ({ item, index, rank: rank.get(item.id) }))
    .sort((a, b) => {
      if (a.rank !== undefined && b.rank !== undefined) return a.rank - b.rank;
      if (a.rank !== undefined) return -1;
      if (b.rank !== undefined) return 1;
      return a.index - b.index;
    })
    .map(({ item }) => item);
}

/** The most-used method if it still exists, else one named "Bank", else none. */
export function defaultPaymentMethodId(methods: { id: string; name: string }[], hints: EntryHints | undefined): string {
  const frequent = hints?.frequentPaymentMethodId;
  if (frequent && methods.some((method) => method.id === frequent)) return frequent;
  return methods.find((method) => method.name.trim().toLowerCase() === "bank")?.id ?? "";
}

/** How many categories the Add sheet shows before "Show all". */
export const COLLAPSED_CATEGORY_COUNT = 6;

/**
 * The categories to show while the picker is collapsed: the first `limit`
 * (already ordered recent-first), plus the selected one if it sits further
 * down, so editing an entry never hides its own category. `hiddenCount` is
 * what "Show all" would add.
 */
export function collapsedCategories<T extends { id: string }>(
  ordered: T[],
  selectedId: string,
  limit = COLLAPSED_CATEGORY_COUNT
): { visible: T[]; hiddenCount: number } {
  if (ordered.length <= limit) return { visible: ordered, hiddenCount: 0 };
  const visible = ordered.slice(0, limit);
  const selected = selectedId ? ordered.find((item) => item.id === selectedId) : undefined;
  if (selected && !visible.includes(selected)) visible.push(selected);
  return { visible, hiddenCount: ordered.length - visible.length };
}
