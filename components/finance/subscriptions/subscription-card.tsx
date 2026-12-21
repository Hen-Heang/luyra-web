"use client";

import { ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CategoryIcon } from "@/components/finance/ui/finance-primitives";
import { SUBSCRIPTION_STATUS_META } from "@/components/finance/subscriptions/subscription-status";
import { krw } from "@/lib/finance-format";
import { cn } from "@/lib/utils";
import { formatLastCharge, SUBSCRIPTION_FREQUENCY_LABEL } from "@/lib/finance/subscriptions-display";
import type { DetectedSubscription, SubscriptionStatus } from "@/types/finance";

const STATUS_OPTIONS: SubscriptionStatus[] = ["keep", "review", "plan_to_cancel", "cancelled"];

export function SubscriptionCard({
  subscription,
  saving,
  onStatusChange,
}: {
  subscription: DetectedSubscription;
  saving: boolean;
  onStatusChange: (status: SubscriptionStatus) => void;
}) {
  const status = SUBSCRIPTION_STATUS_META[subscription.status];
  const StatusIcon = status.icon;
  const cancelled = subscription.status === "cancelled";

  return (
    <li className={cn("flex items-center gap-3 px-3 py-3 sm:px-4", cancelled && "opacity-70")}>
      <CategoryIcon icon={subscription.categoryIcon} color={subscription.categoryColor} className="size-9 text-base" />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className={cn("min-w-0 truncate text-sm font-medium", cancelled && "line-through")}>{subscription.name}</p>
          <p className="money shrink-0 whitespace-nowrap text-sm font-semibold">{krw.format(subscription.latestAmountKrw)}</p>
        </div>
        <div className="mt-0.5 flex items-center justify-between gap-2">
          <p className="min-w-0 truncate text-xs text-muted-foreground" title={`Average ${krw.format(subscription.averageAmountKrw)} · estimated ${krw.format(subscription.estimatedYearlyCostKrw)} a year`}>
            {SUBSCRIPTION_FREQUENCY_LABEL[subscription.frequency]} · Last {formatLastCharge(subscription.lastPaymentDate)}
            <span className="hidden sm:inline"> · Est. {krw.format(subscription.estimatedYearlyCostKrw)}/yr</span>
          </p>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              disabled={saving}
              className={cn(
                "-my-2 -mr-1 flex min-h-11 shrink-0 items-center gap-1 rounded-full px-2 text-xs font-semibold transition-colors disabled:opacity-50",
                status.textClass,
                "hover:bg-secondary active:bg-secondary"
              )}
              aria-label={`Change status for ${subscription.name}, currently ${status.label}`}
            >
              <StatusIcon className="size-3.5" aria-hidden="true" />
              {status.label}
              <ChevronDown className="size-3.5" aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {STATUS_OPTIONS.map((option) => {
              const optionMeta = SUBSCRIPTION_STATUS_META[option];
              const OptionIcon = optionMeta.icon;
              return (
                <DropdownMenuItem key={option} onSelect={() => onStatusChange(option)} disabled={option === subscription.status}>
                  <OptionIcon className={cn("size-4", optionMeta.textClass)} aria-hidden="true" />
                  {optionMeta.label}
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
        </div>
      </div>
    </li>
  );
}
