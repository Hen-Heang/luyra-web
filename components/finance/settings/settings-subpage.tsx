"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";

import { useMobileHeaderTitle } from "@/components/layout/mobile-header-title";

/**
 * Frame for a focused Settings screen (Categories, Payment methods,
 * Notifications). Phones get the title and a back button in the shell's
 * header; wider screens get a "Settings" back link above the title.
 */
export function SettingsSubpage({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  useMobileHeaderTitle(title);

  return (
    <div className="mx-auto w-full max-w-2xl space-y-5">
      <div className="hidden md:block">
        <Link
          href="/finance/settings"
          className="-ml-2 inline-flex min-h-9 items-center gap-0.5 rounded-md px-2 text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          Settings
        </Link>
        <h2 className="mt-1 text-xl font-semibold tracking-tight">{title}</h2>
        {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {description ? <p className="text-sm text-muted-foreground md:hidden">{description}</p> : null}
      {children}
    </div>
  );
}
