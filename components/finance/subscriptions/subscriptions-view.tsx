"use client";

import { useCallback, useEffect, useState } from "react";
import { Repeat, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FinanceEmptyState, FinanceErrorState, FinanceMetricGrid } from "@/components/finance/ui/finance-primitives";
import { SubscriptionsSummary } from "@/components/finance/subscriptions/subscriptions-summary";
import { SubscriptionCard } from "@/components/finance/subscriptions/subscription-card";
import { MerchantNamesSheet } from "@/components/finance/subscriptions/merchant-names-sheet";
import { ScheduledTransactionsSection } from "@/components/finance/subscriptions/scheduled-transactions-section";
import { PossibleRecurring } from "@/components/finance/subscriptions/possible-recurring";
import { sortSubscriptions, splitSubscriptions } from "@/lib/finance/subscriptions-display";
import { listDetectedSubscriptions, setSubscriptionStatus } from "@/lib/api/finance";
import type { DetectedSubscription, SubscriptionStatus } from "@/types/finance";

function SubscriptionsLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading subscriptions">
      <FinanceMetricGrid>
        {[0, 1, 2, 3].map((card) => (
          <div key={card} className="h-24 rounded-2xl bg-secondary motion-safe:animate-pulse" />
        ))}
      </FinanceMetricGrid>
      <div className="space-y-3">
        {[0, 1, 2].map((card) => (
          <div key={card} className="h-28 rounded-2xl bg-secondary motion-safe:animate-pulse" />
        ))}
      </div>
    </div>
  );
}

// Detected from repeated payments to the same merchant (see
// lib/services/finance-subscription-service.ts). Spelling variants group
// automatically; the Merchant names section below merges the rest.
export function SubscriptionsView() {
  const [reloadToken, setReloadToken] = useState(0);
  const [subscriptions, setSubscriptions] = useState<DetectedSubscription[]>([]);
  const [result, setResult] = useState<{ key: number; error: string | null }>({ key: -1, error: null });
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [merchantsOpen, setMerchantsOpen] = useState(false);
  const loading = result.key !== reloadToken;

  const load = useCallback(() => {
    listDetectedSubscriptions()
      .then((data) => {
        setSubscriptions(data);
        setResult({ key: reloadToken, error: null });
      })
      .catch(() => setResult({ key: reloadToken, error: "We couldn't load your subscriptions. Try again in a moment." }));
  }, [reloadToken]);

  useEffect(() => {
    load();
  }, [load]);

  function refresh() {
    setReloadToken((token) => token + 1);
  }

  async function updateStatus(subscription: DetectedSubscription, status: SubscriptionStatus) {
    if (subscription.status === status) return;
    setSavingKey(subscription.key);
    setActionError(null);
    setSubscriptions((prev) => prev.map((s) => (s.key === subscription.key ? { ...s, status } : s)));
    try {
      await setSubscriptionStatus(subscription.key, { displayName: subscription.name, status });
    } catch {
      setSubscriptions((prev) => prev.map((s) => (s.key === subscription.key ? { ...s, status: subscription.status } : s)));
      setActionError("Couldn't save that change. Try again.");
    } finally {
      setSavingKey(null);
    }
  }

  const { confirmed, possible } = splitSubscriptions(subscriptions);
  const sorted = sortSubscriptions(confirmed);

  return (
    <div className="space-y-8">
      <ScheduledTransactionsSection />

      <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold">Subscriptions</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Detected from repeated payments over the last 6 months. Luyra never cancels anything for you.
          </p>
        </div>
        {!result.error && !loading && (
          <Button variant="outline" size="sm" className="min-h-11 shrink-0" onClick={() => setMerchantsOpen(true)}>
            <Store />
            <span className="hidden xs:inline">Merchants</span>
            <span className="sr-only xs:hidden">Manage merchants</span>
          </Button>
        )}
      </div>

      {result.error ? (
        <FinanceErrorState title="Subscriptions unavailable" description={result.error} onRetry={refresh} />
      ) : loading ? (
        <SubscriptionsLoading />
      ) : subscriptions.length === 0 ? (
        <FinanceEmptyState
          icon={Repeat}
          title="No recurring payments found"
          description="Once a payment repeats on a steady schedule, it shows up here."
        />
      ) : (
        <>
          <section id="subscriptions-summary" aria-label="Subscriptions summary">
            <SubscriptionsSummary subscriptions={subscriptions} />
          </section>

          {actionError && (
            <p className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive" role="alert">
              {actionError}
            </p>
          )}

          <section id="subscriptions-list" aria-label="Detected subscriptions">
            <ul className="divide-y divide-border overflow-hidden rounded-2xl border bg-card">
              {sorted.map((subscription) => (
                <SubscriptionCard
                  key={subscription.key}
                  subscription={subscription}
                  saving={savingKey === subscription.key}
                  onStatusChange={(status) => updateStatus(subscription, status)}
                />
              ))}
            </ul>
            <div className="mt-4">
              <PossibleRecurring items={possible} savingKey={savingKey} onStatusChange={updateStatus} />
            </div>
          </section>
        </>
      )}

      </div>

      <MerchantNamesSheet open={merchantsOpen} onOpenChange={setMerchantsOpen} onChanged={refresh} />
    </div>
  );
}
