"use client";

import { Plus } from "lucide-react";

import { getActiveNavItem } from "@/lib/navigation";
import { openQuickAdd } from "@/lib/quick-add";
import { cn } from "@/lib/utils";

import { ProfileMenu } from "./ProfileMenu";

/**
 * Sticky top bar for tablet + desktop. The sidebar/rail owns product branding.
 * It also owns the one "Add transaction" action at these widths. Pages never
 * add a second one, so there is exactly one per viewport (phones use the
 * bottom bar's centre button instead).
 */
export function DesktopHeader({ pathname, className }: { pathname: string; className?: string }) {
  const item = getActiveNavItem(pathname);
  const title = item?.label ?? "Luyra";

  return (
    <header className={cn("sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-border bg-background/90 px-6 py-3 backdrop-blur-sm lg:px-8", className)}>
      <div className="min-w-0">
        <h1 className="truncate text-lg font-semibold tracking-tight text-foreground">{title}</h1>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <button
          type="button"
          onClick={openQuickAdd}
          aria-haspopup="dialog"
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand px-4 text-sm font-semibold text-brand-foreground outline-none transition-[filter,transform] hover:brightness-95 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none"
        >
          <Plus className="size-4" strokeWidth={2.4} aria-hidden />
          Add transaction
        </button>
        <ProfileMenu collapsed side="bottom" align="end" className="size-10" />
      </div>
    </header>
  );
}
