import { NextResponse, type NextRequest } from "next/server";
import { appMonth, monthStart, nextMonthStart } from "@/lib/finance-cron-time";
import { requireCronAuthorization } from "@/lib/server/cron";
import { computeBudgetPerformance } from "@/lib/services/finance-budget-service";
import {
  findPushBudgetAlertStatus,
  listPushSubscriptionsForUser,
  listUsersWithPushSubscriptions,
  upsertPushBudgetAlertStatus,
  type PushBudgetAlertStatus,
} from "@/lib/repositories/push-subscription-repository";
import {
  isPushNotificationConfigured,
  sendPushToSubscriptions,
} from "@/lib/services/push-notification-service";

export const runtime = "nodejs";

const STATUS_RANK: Record<PushBudgetAlertStatus, number> = {
  watch: 1,
  near_limit: 2,
  exceeded: 3,
};

const STATUS_COPY: Record<PushBudgetAlertStatus, string> = {
  watch: "is getting close to its monthly budget",
  near_limit: "is near its monthly budget",
  exceeded: "has exceeded its monthly budget",
};

// The month in Asia/Seoul, like every other Luyra month boundary. The job
// runs on UTC servers, so a UTC month would start nine hours late and alert
// on the previous month's budgets during the first morning of a month.
function currentMonth(now: Date = new Date()): { monthKey: string; start: string; end: string } {
  const monthKey = appMonth(now);
  return { monthKey, start: monthStart(monthKey), end: nextMonthStart(monthKey) };
}

export async function GET(request: NextRequest) {
  const unauthorized = requireCronAuthorization(request);
  if (unauthorized) return unauthorized;
  if (!isPushNotificationConfigured()) {
    return NextResponse.json({ error: "Push notifications are not configured" }, { status: 503 });
  }

  const { monthKey, start, end } = currentMonth();
  const userIds = await listUsersWithPushSubscriptions();
  let notificationsSent = 0;
  let staleSubscriptionsRemoved = 0;
  let errors = 0;

  for (const userId of userIds) {
    try {
      const [budgets, subscriptions] = await Promise.all([
        computeBudgetPerformance(userId, start, end),
        listPushSubscriptionsForUser(userId),
      ]);

      for (const budget of budgets) {
        if (budget.status === "ok") continue;
        const status = budget.status as PushBudgetAlertStatus;
        const previousStatus = await findPushBudgetAlertStatus(userId, budget.categoryId, monthKey);
        if (previousStatus && STATUS_RANK[status] <= STATUS_RANK[previousStatus]) continue;

        const delivery = await sendPushToSubscriptions(
          subscriptions,
          {
            title: "Budget alert",
            body: `${budget.categoryName} ${STATUS_COPY[status]} (${budget.usagePct}% used).`,
            tag: `budget-${budget.categoryId}-${monthKey}-${status}`,
            data: { url: "/finance/budgets" },
          },
          { userId, categoryId: budget.categoryId, status }
        );
        notificationsSent += delivery.sent;
        staleSubscriptionsRemoved += delivery.staleRemoved;
        errors += delivery.failed;

        if (delivery.sent > 0) {
          await upsertPushBudgetAlertStatus(userId, budget.categoryId, monthKey, status);
        }
      }
    } catch (error) {
      errors += 1;
      console.error("Push budget alert processing failed", {
        userId,
        error: error instanceof Error ? error.message : "Unknown processing error",
      });
    }
  }

  return NextResponse.json({
    monthKey,
    usersChecked: userIds.length,
    notificationsSent,
    staleSubscriptionsRemoved,
    errors,
  });
}
