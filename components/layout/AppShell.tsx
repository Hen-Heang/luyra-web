"use client";

import { usePathname } from "next/navigation";

import { TooltipProvider } from "@/components/ui/tooltip";
import { useMobileKeyboard } from "@/hooks/useMobileKeyboard";
import { useSidebarState } from "@/hooks/useSidebarState";
import { cn } from "@/lib/utils";

import { QuickAddTransaction } from "@/components/finance/transactions/quick-add-transaction";

import { DesktopHeader } from "./DesktopHeader";
import { DesktopSidebar } from "./DesktopSidebar";
import { MobileBottomNav } from "./MobileBottomNav";
import { MobileHeader } from "./MobileHeader";
import { MobileHeaderTitleProvider } from "./mobile-header-title";
import { TabletNavigationRail } from "./TabletNavigationRail";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isKeyboardOpen = useMobileKeyboard();
  const { collapsed, toggle } = useSidebarState();

  return (
    <TooltipProvider delayDuration={200}>
      <MobileHeaderTitleProvider>
        <a
          href="#main-content"
          className="fixed left-4 top-4 z-[100] -translate-y-20 rounded-lg bg-foreground px-4 py-2 text-sm font-semibold text-background shadow-lg transition-transform focus:translate-y-0"
        >
          Skip to content
        </a>

        <div className="flex min-h-[100dvh] bg-background">
          <DesktopSidebar
            pathname={pathname}
            collapsed={collapsed}
            onToggleCollapsed={toggle}
            className="hidden nav:flex"
          />
          <TabletNavigationRail pathname={pathname} className="hidden md:flex nav:hidden" />

          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <DesktopHeader pathname={pathname} className="hidden md:flex" />
            <MobileHeader pathname={pathname} className="md:hidden" />

            <main
              id="main-content"
              tabIndex={-1}
              className={cn(
                "min-h-0 flex-1 overflow-x-clip px-4 pt-5 pb-[var(--mobile-content-inset)] outline-none sm:px-6 md:pb-8 lg:px-8",
                isKeyboardOpen && "pb-10"
              )}
            >
              <div className="mx-auto w-full max-w-6xl">{children}</div>
            </main>
          </div>
        </div>

        {!isKeyboardOpen && (
          <MobileBottomNav pathname={pathname} className="md:hidden" />
        )}

        {/* Always mounted: it owns the Add sheet's open state, and typing in the
            sheet opens the phone keyboard. Unmounting it then closed the form
            mid-entry and lost what was typed. Only its floating button hides. */}
        <QuickAddTransaction hideButton={isKeyboardOpen} />

      </MobileHeaderTitleProvider>
    </TooltipProvider>
  );
}
