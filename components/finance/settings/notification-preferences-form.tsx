"use client";

import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { FinanceErrorState } from "@/components/finance/ui/finance-primitives";
import { updatePreferences } from "@/lib/api/finance";
import { financeKeys, invalidateAfter, usePreferences } from "@/lib/query/finance-queries";
import type { FinancePreferences } from "@/types/finance";

/**
 * Email reports and the Monthly review switch. Values are only sent when
 * "Save" is pressed, and only these four fields.
 */
export function NotificationPreferencesForm() {
  const preferences = usePreferences();
  if (preferences.isError && !preferences.data) {
    return (
      <FinanceErrorState
        title="Preferences unavailable"
        description="We couldn't load your notification preferences. Try again in a moment."
        onRetry={() => void preferences.refetch()}
      />
    );
  }
  if (!preferences.data) {
    return <div className="h-56 rounded-2xl bg-secondary motion-safe:animate-pulse" aria-busy="true" aria-label="Loading notification preferences" />;
  }
  return <Fields initial={preferences.data} />;
}

function ToggleRow({ id, label, hint, checked, onChange }: { id: string; label: string; hint?: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-2">
      <div className="min-w-0">
        <p id={id} className="text-sm font-medium">{label}</p>
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </div>
      <Switch checked={checked} onCheckedChange={onChange} aria-labelledby={id} />
    </div>
  );
}

function Fields({ initial }: { initial: FinancePreferences }) {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState(initial.financeReportEmail ?? "");
  const [weekly, setWeekly] = useState(initial.weeklyReportEmailEnabled);
  const [monthly, setMonthly] = useState(initial.monthlyReportEmailEnabled);
  const [reviewEnabled, setReviewEnabled] = useState(initial.monthlyReviewEnabled);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dirty =
    email.trim() !== (initial.financeReportEmail ?? "") ||
    weekly !== initial.weeklyReportEmailEnabled ||
    monthly !== initial.monthlyReportEmailEnabled ||
    reviewEnabled !== initial.monthlyReviewEnabled;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmedEmail = email.trim();
    if (trimmedEmail !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Enter a valid email address, or leave it blank to use your account email.");
      return;
    }
    setPending(true);
    setError(null);
    setSaved(false);
    try {
      const updated = await updatePreferences({
        monthlyReviewEnabled: reviewEnabled,
        financeReportEmail: trimmedEmail === "" ? null : trimmedEmail,
        weeklyReportEmailEnabled: weekly,
        monthlyReportEmailEnabled: monthly,
      });
      queryClient.setQueryData(financeKeys.preferences(), updated);
      void invalidateAfter(queryClient, "preferences");
      setSaved(true);
    } catch {
      setError("Couldn't save your notification settings. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <section id="settings-email-reports" aria-labelledby="email-reports-title" className="space-y-2">
        <h3 id="email-reports-title" className="px-1 text-sm font-semibold">Email reports</h3>
        <div className="divide-y divide-border rounded-2xl border bg-card">
          <ToggleRow id="weekly-email-label" label="Weekly summary" checked={weekly} onChange={setWeekly} />
          <ToggleRow id="monthly-email-label" label="Monthly report" checked={monthly} onChange={setMonthly} />
          {(weekly || monthly) && (
            <div className="space-y-1.5 px-4 py-3">
              <Label htmlFor="finance-report-email">Send to</Label>
              <Input id="finance-report-email" type="email" autoComplete="email" placeholder="Your account email" value={email} onChange={(e) => setEmail(e.target.value)} />
              <p className="text-xs text-muted-foreground">Leave blank to use your account email.</p>
            </div>
          )}
        </div>
      </section>

      <section id="settings-reviews" aria-labelledby="reviews-title" className="space-y-2">
        <h3 id="reviews-title" className="px-1 text-sm font-semibold">Reviews</h3>
        <div className="rounded-2xl border bg-card">
          <ToggleRow id="monthly-review-label" label="Monthly review" hint="Show the Monthly review screen in Reports." checked={reviewEnabled} onChange={setReviewEnabled} />
        </div>
      </section>

      {error && (
        <p className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="sm" disabled={pending || !dirty} className="min-h-11 px-5">
          {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
          {pending ? "Saving…" : "Save"}
        </Button>
        {saved && !dirty && !error && (
          <p className="flex items-center gap-1.5 text-sm text-success" role="status">
            <CheckCircle2 className="size-4" aria-hidden="true" />
            Saved
          </p>
        )}
      </div>
    </form>
  );
}
