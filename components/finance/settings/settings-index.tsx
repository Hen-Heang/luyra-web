"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CreditCard, FileDown, FileText, Gauge, Palette, ShieldCheck, Tags } from "lucide-react";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { BudgetPreferencesSheet } from "@/components/finance/budgets/budget-preferences-sheet";
import { FinanceReportsSection } from "@/components/finance/settings/finance-reports-section";
import { SettingsGroup, SettingsRow } from "@/components/finance/settings/settings-row";
import { krw } from "@/lib/finance-format";
import { toMoneyRule } from "@/lib/finance/financial-health";
import { useCategories, usePaymentMethods, usePreferences } from "@/lib/query/finance-queries";
import type { FinancePreferences } from "@/types/finance";

type Panel = "budget" | "reports" | "export" | null;

// The long Settings page used to be one scroll of anchored sections. Old
// links to those anchors still work: each now opens the screen or panel
// that holds the section.
const HASH_ROUTES: Record<string, string> = {
  "#settings-categories": "/finance/settings/categories",
  "#settings-payment-methods": "/finance/settings/payment-methods",
  "#settings-telegram": "/finance/settings/notifications#settings-telegram",
  "#settings-push-notifications": "/finance/settings/notifications#settings-push-notifications",
  "#settings-email-reports": "/finance/settings/notifications#settings-email-reports",
  "#settings-reviews": "/finance/settings/notifications#settings-reviews",
};
const HASH_PANELS: Record<string, Panel> = {
  "#settings-goals": "budget",
  "#settings-money-rule": "budget",
  "#settings-budget-controls": "budget",
  "#settings-reports": "reports",
  "#settings-export": "export",
};

function countLabel(count: number | undefined, singular: string, plural: string): string | undefined {
  if (count === undefined) return undefined;
  return `${count} ${count === 1 ? singular : plural}`;
}

function budgetSummary(preferences: FinancePreferences | undefined): string | undefined {
  if (!preferences) return undefined;
  const rule = toMoneyRule(preferences.essentialTargetPct, preferences.targetSavingsRate);
  const limit = preferences.monthlySpendingLimitKrw != null ? `${krw.format(preferences.monthlySpendingLimitKrw)} limit` : "No monthly limit";
  return `${limit} · ${rule.essentialPct}/${rule.lifestylePct}/${rule.futurePct} rule`;
}

function notificationSummary(preferences: FinancePreferences | undefined): string | undefined {
  if (!preferences) return "Email, Telegram and push";
  const email = [preferences.weeklyReportEmailEnabled && "weekly", preferences.monthlyReportEmailEnabled && "monthly"].filter(Boolean);
  return email.length > 0 ? `Email ${email.join(" and ")} reports · Telegram · Push` : "Email off · Telegram · Push";
}

export function SettingsIndex() {
  const router = useRouter();
  const [panel, setPanel] = useState<Panel>(null);
  const { data: categories } = useCategories();
  const { data: paymentMethods } = usePaymentMethods();
  const { data: preferences } = usePreferences();

  useEffect(() => {
    const hash = window.location.hash;
    if (!hash) return;
    if (HASH_ROUTES[hash]) {
      router.replace(HASH_ROUTES[hash]);
      return;
    }
    // Opening a panel from an old anchor link is a one-off sync with the URL.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (HASH_PANELS[hash]) setPanel(HASH_PANELS[hash]);
    else document.querySelector(hash)?.scrollIntoView({ block: "center" });
  }, [router]);

  const close = (open: boolean) => !open && setPanel(null);

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <SettingsGroup title="Finance">
        <SettingsRow icon={Tags} title="Categories" value={countLabel(categories?.length, "category", "categories")} href="/finance/settings/categories" />
        <SettingsRow icon={CreditCard} title="Payment methods" value={countLabel(paymentMethods?.length, "method", "methods")} href="/finance/settings/payment-methods" />
        <SettingsRow id="settings-goals" icon={Gauge} title="Budget preferences" value={budgetSummary(preferences)} onClick={() => setPanel("budget")} />
      </SettingsGroup>

      <SettingsGroup title="Preferences">
        <li id="settings-appearance" className="flex flex-col gap-3 px-4 py-3 xs:flex-row xs:items-center xs:justify-between">
          <span className="flex items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-secondary">
              <Palette className="size-4" aria-hidden="true" />
            </span>
            <span className="text-sm font-medium">Appearance</span>
          </span>
          <ThemeToggle className="w-full xs:w-64" />
        </li>
        <SettingsRow icon={Bell} title="Notifications" value={notificationSummary(preferences)} href="/finance/settings/notifications" />
      </SettingsGroup>

      <SettingsGroup title="Data">
        <SettingsRow id="settings-reports" icon={FileText} title="Reports" value="Weekly and monthly digests to print or send" onClick={() => setPanel("reports")} />
        <SettingsRow id="settings-export" icon={FileDown} title="Export" value="CSV or JSON of every transaction" onClick={() => setPanel("export")} />
      </SettingsGroup>

      <SettingsGroup title="Account">
        <SettingsRow icon={ShieldCheck} title="Profile and security" value="Sign-in methods and password" href="/account/security" />
      </SettingsGroup>

      <BudgetPreferencesSheet open={panel === "budget"} onOpenChange={close} />

      <ResponsiveSheet open={panel === "reports"} onOpenChange={close} title="Reports" description="Print a digest or send it to Telegram or email." size="full">
        {panel === "reports" && <FinanceReportsSection />}
      </ResponsiveSheet>

      <ResponsiveSheet open={panel === "export"} onOpenChange={close} title="Export" description="Your full transaction history.">
        <div className="grid gap-2">
          <a href="/api/finance/export?format=csv" className="flex min-h-14 items-center gap-3 rounded-xl border px-4 text-sm font-medium transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <FileDown className="size-4 shrink-0" aria-hidden="true" />
            <span className="flex-1">Download CSV</span>
            <span className="text-xs text-muted-foreground">Spreadsheets</span>
          </a>
          <a href="/api/finance/export?format=json" className="flex min-h-14 items-center gap-3 rounded-xl border px-4 text-sm font-medium transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <FileDown className="size-4 shrink-0" aria-hidden="true" />
            <span className="flex-1">Download JSON</span>
            <span className="text-xs text-muted-foreground">Backups and tools</span>
          </a>
          <p className="pt-1 text-xs text-muted-foreground">For a printable report, open Reports and choose Print.</p>
        </div>
      </ResponsiveSheet>
    </div>
  );
}
