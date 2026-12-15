import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/repositories/finance-transaction-repository");
vi.mock("@/lib/repositories/finance-lookup-repository");

import * as txRepo from "@/lib/repositories/finance-transaction-repository";
import { getEntryHints } from "@/lib/services/finance-transaction-service";

// Synthetic ids only.
const USER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

describe("getEntryHints", () => {
  it("splits recent categories by type, keeping recency order, for this user only", async () => {
    vi.mocked(txRepo.findEntryHints).mockResolvedValue({
      recent: [
        { type: "expense", category_id: "cafe" },
        { type: "income", category_id: "salary" },
        { type: "expense", category_id: "taxi" },
      ],
      frequentPaymentMethodId: "card",
    });
    await expect(getEntryHints(USER)).resolves.toEqual({
      recentCategoryIds: { expense: ["cafe", "taxi"], income: ["salary"] },
      frequentPaymentMethodId: "card",
    });
    expect(txRepo.findEntryHints).toHaveBeenCalledWith(USER);
  });

  it("is empty for a new user", async () => {
    vi.mocked(txRepo.findEntryHints).mockResolvedValue({ recent: [], frequentPaymentMethodId: null });
    await expect(getEntryHints(USER)).resolves.toEqual({ recentCategoryIds: { expense: [], income: [] }, frequentPaymentMethodId: null });
  });
});
