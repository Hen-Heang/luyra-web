"use client";

import { useState } from "react";
import { WalletCards } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CategoryDonut } from "@/components/finance/analytics/category-donut";
import { CategoryIcon, FinanceEmptyState, FinanceProgress } from "@/components/finance/ui/finance-primitives";
import { krw } from "@/lib/finance-format";
import type { CategoryAmount } from "@/types/finance";

/** Rows shown before "Show all"; the donut always covers every category. */
const PREVIEW_COUNT = 5;

export function CategoryDistribution({ categories }: { categories: CategoryAmount[] }) {
  const [showAll, setShowAll] = useState(false);
  if (categories.length === 0) {
    return (
      <FinanceEmptyState
        icon={WalletCards}
        title="No expenses recorded"
        description="Category distribution appears once you log expenses this month."
      />
    );
  }

  const total = categories.reduce((sum, category) => sum + category.amountKrw, 0);

  return (
    <div className="overflow-hidden rounded-2xl border bg-card">
      <div className="border-b border-border p-4">
        <CategoryDonut categories={categories} />
      </div>
      <div className="divide-y divide-border">
        {(showAll ? categories : categories.slice(0, PREVIEW_COUNT)).map((category) => {
          const share = total > 0 ? (category.amountKrw / total) * 100 : 0;
          return (
            <div key={category.categoryId ?? category.categoryName} className="px-4 py-3">
              <div className="flex items-center gap-3">
                <CategoryIcon icon={category.categoryIcon} color={category.categoryColor} className="size-9 text-base" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="min-w-0 truncate text-sm font-medium">{category.categoryName}</p>
                    <p className="money shrink-0 whitespace-nowrap text-sm font-semibold">
                      {krw.format(category.amountKrw)}{" "}
                      <span className="ml-1 text-xs font-normal text-muted-foreground">{share.toFixed(0)}%</span>
                    </p>
                  </div>
                  <div className="mt-1.5">
                    <FinanceProgress value={share} label={`${category.categoryName} is ${share.toFixed(0)}% of expenses`} color={category.categoryColor} />
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {!showAll && categories.length > PREVIEW_COUNT && (
        <div className="border-t p-1">
          <Button type="button" variant="ghost" size="sm" className="min-h-11 w-full" onClick={() => setShowAll(true)}>
            Show all {categories.length} categories
          </Button>
        </div>
      )}
    </div>
  );
}
