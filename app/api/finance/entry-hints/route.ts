import { ensureAppUserId } from "@/lib/auth/ensure-app-user";
import { apiError, apiSuccess } from "@/lib/http";
import { getEntryHints } from "@/lib/services/finance-transaction-service";

// Ordering hints for the Add sheet (recent categories, most-used payment
// method) for the signed-in user only. Ids, no amounts.
export async function GET() {
  try {
    const userId = await ensureAppUserId();
    return apiSuccess(await getEntryHints(userId));
  } catch (error) {
    return apiError(error);
  }
}
