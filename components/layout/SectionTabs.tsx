"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { getSectionTabs, linkPath } from "@/lib/navigation";
import { cn } from "@/lib/utils";

/**
 * Segmented links across the pages of one section — Budget | Savings, and
 * Trends | Monthly review | Subscriptions under Reports. Renders nothing on a
 * single-page section. Scrolls sideways instead of wrapping at 320px.
 */
export function SectionTabs({ className }: { className?: string }) {
  const pathname = usePathname();
  const tabs = getSectionTabs(pathname);
  if (!tabs) return null;

  return (
    <nav aria-label="Section" className={cn("-mx-1 overflow-x-auto px-1 [scrollbar-width:none]", className)}>
      <ul className="inline-flex min-w-full gap-1 rounded-xl bg-secondary p-1 sm:min-w-0">
        {tabs.map((tab) => {
          const active = pathname === linkPath(tab.href) || pathname.startsWith(`${linkPath(tab.href)}/`);
          return (
            <li key={tab.href} className="flex-1 sm:flex-none">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-10 items-center justify-center whitespace-nowrap rounded-lg px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
                  active ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
