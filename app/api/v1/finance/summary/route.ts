import { NextResponse, type NextRequest } from "next/server";
import { authorizeSummaryRequest } from "@/lib/server/summary-token";
import { getFinanceMonthSummary, isSummaryMonth } from "@/lib/services/finance-summary-service";
import { appMonth } from "@/lib/finance-cron-time";

// Read-only month summary for H-Space (server-to-server). Contract and auth:
// docs/HSPACE-SUMMARY-CONTRACT.md. Not a browser API: no cookies, no CORS.
const NO_STORE = { "Cache-Control": "private, no-store" };

function error(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status, headers: NO_STORE });
}

export async function GET(request: NextRequest) {
  const auth = authorizeSummaryRequest(request.headers.get("authorization"));
  if (auth.kind === "disabled") return error(503, "NOT_CONFIGURED", "Summary access is not configured");
  if (auth.kind === "unauthorized") return error(401, "UNAUTHORIZED", "Invalid or missing token");

  const month = request.nextUrl.searchParams.get("month") ?? appMonth();
  if (!isSummaryMonth(month)) return error(422, "VALIDATION_ERROR", "month must be YYYY-MM");

  try {
    const summary = await getFinanceMonthSummary(auth.userId, month);
    return NextResponse.json({ data: summary }, { headers: NO_STORE });
  } catch (cause) {
    // Never leak database details to the caller.
    console.error("[summary] failed", cause instanceof Error ? cause.message : "unknown error");
    return error(500, "INTERNAL_ERROR", "Something went wrong");
  }
}
