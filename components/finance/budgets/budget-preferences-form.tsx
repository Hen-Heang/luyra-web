"use client";

import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FinanceErrorState } from "@/components/finance/ui/finance-primitives";
import { updatePreferences } from "@/lib/api/finance";
import { toMoneyRule } from "@/lib/finance/financial-health";
import { financeKeys, invalidateAfter, usePreferences } from "@/lib/query/finance-queries";
import { cn } from "@/lib/utils";
import type { FinancePreferences } from "@/types/finance";

// Preset money rules from AGENTS.md's Financial Health spec. Lifestyle is
// never one of these numbers directly — it's always 100 - essential - future
// (see toMoneyRule) — so a preset only needs to name the two stored values.
const MONEY_RULE_PRESETS = [
  { label: "Balanced", essentialTargetPct: 50, targetSavingsRate: 20 },
  { label: "Growth", essentialTargetPct: 50, targetSavingsRate: 25 },
  { label: "Future Focus", essentialTargetPct: 45, targetSavingsRate: 35 },
] as const;

export const BUDGET_PREFERENCES_FORM_ID = "budget-preferences-form";

/**
 * Monthly target, savings target, money rule and warning thresholds. Moved
 * out of the long Settings page so Budget and Settings share one form. It
 * sends only these fields; opening it never saves anything.
 */
export function BudgetPreferencesForm({ onSaved, onPendingChange }: { onSaved?: () => void; onPendingChange?: (pending: boolean) => void }) {
  const preferences = usePreferences();

  if (preferences.isError && !preferences.data) {
    return (
      <FinanceErrorState
        title="Preferences unavailable"
        description="We couldn't load your budget preferences. Try again in a moment."
        onRetry={() => void preferences.refetch()}
      />
    );
  }
  if (!preferences.data) {
    return <div className="h-72 rounded-2xl bg-secondary motion-safe:animate-pulse" aria-busy="true" aria-label="Loading budget preferences" />;
  }
  return <Fields initial={preferences.data} onSaved={onSaved} onPendingChange={onPendingChange} />;
}

function Fields({
  initial,
  onSaved,
  onPendingChange,
}: {
  initial: FinancePreferences;
  onSaved?: () => void;
  onPendingChange?: (pending: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [monthlyLimit, setMonthlyLimit] = useState(initial.monthlySpendingLimitKrw != null ? String(initial.monthlySpendingLimitKrw) : "");
  const [targetRate, setTargetRate] = useState(String(initial.targetSavingsRate));
  const [essentialTargetPct, setEssentialTargetPct] = useState(String(initial.essentialTargetPct));
  const [watchThreshold, setWatchThreshold] = useState(String(initial.budgetWatchThresholdPct));
  const [nearLimitThreshold, setNearLimitThreshold] = useState(String(initial.budgetNearLimitThresholdPct));
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const watchPct = Number(watchThreshold);
    const nearLimitPct = Number(nearLimitThreshold);
    if (!Number.isFinite(watchPct) || !Number.isFinite(nearLimitPct) || watchPct < 1 || watchPct > 99 || nearLimitPct < 1 || nearLimitPct > 99) {
      setAdvancedOpen(true);
      setError("Budget thresholds must be between 1 and 99.");
      return;
    }
    if (watchPct >= nearLimitPct) {
      setAdvancedOpen(true);
      setError("The watch threshold must be lower than the near-limit threshold.");
      return;
    }
    const essentialPct = Number(essentialTargetPct);
    const futurePct = Number(targetRate);
    if (!Number.isFinite(essentialPct) || essentialPct < 0 || essentialPct > 100 || !Number.isFinite(futurePct) || futurePct < 0 || futurePct > 100) {
      setError("Money rule percentages must be between 0 and 100.");
      return;
    }
    if (essentialPct + futurePct > 100) {
      setError("Essentials and Future targets can't add up to more than 100%.");
      return;
    }

    onPendingChange?.(true);
    setError(null);
    try {
      const updated = await updatePreferences({
        monthlySpendingLimitKrw: monthlyLimit.trim() === "" ? null : Number(monthlyLimit),
        targetSavingsRate: futurePct,
        essentialTargetPct: essentialPct,
        budgetWatchThresholdPct: watchPct,
        budgetNearLimitThresholdPct: nearLimitPct,
      });
      // Thresholds and the money rule refresh every view built on them.
      queryClient.setQueryData(financeKeys.preferences(), updated);
      void invalidateAfter(queryClient, "preferences");
      onSaved?.();
    } catch {
      setError("Couldn't save your preferences. Try again.");
    } finally {
      onPendingChange?.(false);
    }
  }

  const lifestylePct = toMoneyRule(Number(essentialTargetPct) || 0, Number(targetRate) || 0).lifestylePct;

  return (
    <form id={BUDGET_PREFERENCES_FORM_ID} onSubmit={handleSubmit} className="space-y-6">
      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">Targets</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="monthly-limit">Monthly spending limit (₩)</Label>
            <Input id="monthly-limit" type="number" inputMode="numeric" min="0" step="1000" placeholder="No limit" value={monthlyLimit} onChange={(e) => setMonthlyLimit(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="target-savings-rate">Savings target (%)</Label>
            <Input id="target-savings-rate" type="number" inputMode="numeric" min="0" max="100" value={targetRate} onChange={(e) => setTargetRate(e.target.value)} />
          </div>
        </div>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">Money rule</legend>
        <p className="text-xs text-muted-foreground">Essentials and Lifestyle are maximums, Future is a minimum (your savings target).</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Money rule presets">
          {MONEY_RULE_PRESETS.map((preset) => {
            const active = Number(essentialTargetPct) === preset.essentialTargetPct && Number(targetRate) === preset.targetSavingsRate;
            return (
              <button
                key={preset.label}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setEssentialTargetPct(String(preset.essentialTargetPct));
                  setTargetRate(String(preset.targetSavingsRate));
                }}
                className={cn(
                  "min-h-11 rounded-full border px-3.5 text-xs font-semibold transition-colors sm:min-h-9",
                  active ? "border-foreground bg-foreground text-background" : "bg-background text-muted-foreground hover:text-foreground"
                )}
              >
                {preset.label} <span className="money font-normal opacity-80">{preset.essentialTargetPct}/{100 - preset.essentialTargetPct - preset.targetSavingsRate}/{preset.targetSavingsRate}</span>
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="essential-target-pct">Essentials max (%)</Label>
            <Input id="essential-target-pct" type="number" inputMode="numeric" min="0" max="100" value={essentialTargetPct} onChange={(e) => setEssentialTargetPct(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <p className="text-sm font-medium leading-none">Lifestyle max</p>
            <p className="money flex h-11 items-center rounded-xl bg-secondary px-3 text-sm text-muted-foreground sm:h-9" aria-live="polite">
              {lifestylePct}% <span className="ml-1 text-xs">(the rest)</span>
            </p>
          </div>
        </div>
      </fieldset>

      <div className="rounded-xl border">
        <button
          type="button"
          onClick={() => setAdvancedOpen((open) => !open)}
          aria-expanded={advancedOpen}
          aria-controls="budget-thresholds"
          className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl px-3 text-left text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span>
            Warning thresholds
            <span className="money ml-2 text-xs font-normal text-muted-foreground">Watch {watchThreshold}% · Near limit {nearLimitThreshold}%</span>
          </span>
          <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", advancedOpen && "rotate-180")} aria-hidden="true" />
        </button>
        {advancedOpen && (
          <div id="budget-thresholds" className="space-y-3 border-t p-3">
            <p className="text-xs text-muted-foreground">When a budgeted category moves from Healthy to Watch to Near limit. Exceeded is always 100% or more.</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="watch-threshold">Watch (%)</Label>
                <Input id="watch-threshold" type="number" inputMode="numeric" min="1" max="99" value={watchThreshold} onChange={(e) => setWatchThreshold(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="near-limit-threshold">Near limit (%)</Label>
                <Input id="near-limit-threshold" type="number" inputMode="numeric" min="1" max="99" value={nearLimitThreshold} onChange={(e) => setNearLimitThreshold(e.target.value)} />
              </div>
            </div>
          </div>
        )}
      </div>

      {error && (
        <p className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
