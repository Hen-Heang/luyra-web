"use client";

import { useState } from "react";
import { Check, Search, WalletCards } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { CategoryIcon } from "@/components/finance/ui/finance-primitives";
import { cn } from "@/lib/utils";
import type { Category } from "@/types/finance";

/**
 * Every category of the entry's type, searchable, in its own sheet stacked
 * over the Add sheet. The Add sheet keeps only the usual six inline, so
 * picking a rarely used category no longer pushes Description and Save off
 * screen. Choosing one (or "No category") closes the picker; Enter in the
 * search picks the first match. Focus returns to the opener on close.
 */
export function CategoryPicker({
  open,
  onOpenChange,
  categories,
  selectedId,
  onSelect,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Already ordered (recent first). */
  categories: Category[];
  selectedId: string;
  onSelect: (categoryId: string) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      {/* Same variant as the base `h-auto`, so these heights win over it. */}
      <SheetContent
        side="bottom"
        size="form"
        className="data-[side=bottom]:h-[85dvh] data-[side=bottom]:sm:h-[min(36rem,80dvh)]"
        onOpenAutoFocus={(event) => {
          // Larger screens: the search takes focus (Radix's default). On a
          // phone that would raise the keyboard over most of the list, so
          // focus starts on the selected option instead.
          if (window.matchMedia("(min-width: 768px)").matches) return;
          event.preventDefault();
          const content = event.currentTarget as HTMLElement;
          (content.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]') ?? content.querySelector<HTMLElement>('[role="radio"]'))?.focus();
        }}
      >
        <SheetHeader className="pr-16">
          <SheetTitle className="text-[17px]">Choose category</SheetTitle>
          <SheetDescription className="sr-only">Search or pick a category for this entry.</SheetDescription>
        </SheetHeader>
        {open && <PickerBody categories={categories} selectedId={selectedId} onSelect={(id) => { onSelect(id); onOpenChange(false); }} />}
      </SheetContent>
    </Sheet>
  );
}

function PickerBody({ categories, selectedId, onSelect }: { categories: Category[]; selectedId: string; onSelect: (id: string) => void }) {
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const options = [null, ...categories].filter((category) => !term || (category?.name ?? "No category").toLowerCase().includes(term));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="px-4 pb-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                if (term && options[0] !== undefined) onSelect(options[0]?.id ?? "");
              }
            }}
            placeholder="Search categories"
            aria-label="Search categories"
            className="pl-9"
            autoComplete="off"
          />
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t px-2 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {options.length === 0 ? (
          <p className="px-2 py-6 text-center text-sm text-muted-foreground">No categories match &ldquo;{query.trim()}&rdquo;.</p>
        ) : (
          <ul role="radiogroup" aria-label="Categories">
            {options.map((category) => {
              const selected = (category?.id ?? "") === selectedId;
              return (
                <li key={category?.id ?? "none"}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => onSelect(category?.id ?? "")}
                    className={cn(
                      "flex min-h-12 w-full items-center gap-3 rounded-xl px-2 text-left text-sm transition-colors hover:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                      selected && "bg-brand/10"
                    )}
                  >
                    {category ? (
                      <CategoryIcon icon={category.icon} color={category.color} className="size-8 text-sm" />
                    ) : (
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-secondary">
                        <WalletCards className="size-3.5" aria-hidden="true" />
                      </span>
                    )}
                    <span className="min-w-0 flex-1 truncate font-medium">{category?.name ?? "No category"}</span>
                    {selected && <Check className="size-4 shrink-0 text-brand-text" aria-hidden="true" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
