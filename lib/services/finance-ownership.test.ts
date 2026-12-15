import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const lookupRepo = vi.hoisted(() => ({ findCategoryById: vi.fn(), findPaymentMethodById: vi.fn() }));
vi.mock("@/lib/repositories/finance-lookup-repository", () => lookupRepo);

import { AppError } from "@/lib/errors";
import { assertOwnedReferences } from "@/lib/services/finance-ownership";

// Synthetic ids only.
const USER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const CATEGORY = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const METHOD = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

afterEach(() => vi.resetAllMocks());

async function failure(promise: Promise<unknown>): Promise<AppError> {
  const error = await promise.then(() => null, (e: unknown) => e);
  expect(error).toBeInstanceOf(AppError);
  return error as AppError;
}

describe("assertOwnedReferences", () => {
  it("passes when both references belong to the user, looking them up with the user's id", async () => {
    lookupRepo.findCategoryById.mockResolvedValue({ id: CATEGORY, name: "Food", type: "expense" });
    lookupRepo.findPaymentMethodById.mockResolvedValue({ id: METHOD });
    await expect(assertOwnedReferences(USER, { categoryId: CATEGORY, paymentMethodId: METHOD })).resolves.toBeUndefined();
    expect(lookupRepo.findCategoryById).toHaveBeenCalledWith(CATEGORY, USER);
    expect(lookupRepo.findPaymentMethodById).toHaveBeenCalledWith(METHOD, USER);
  });

  it("skips lookups for absent or null references", async () => {
    await assertOwnedReferences(USER, { categoryId: null, paymentMethodId: undefined });
    expect(lookupRepo.findCategoryById).not.toHaveBeenCalled();
    expect(lookupRepo.findPaymentMethodById).not.toHaveBeenCalled();
  });

  it("rejects another user's category with 422", async () => {
    lookupRepo.findCategoryById.mockResolvedValue(null);
    expect((await failure(assertOwnedReferences(USER, { categoryId: CATEGORY }))).status).toBe(422);
  });

  it("rejects another user's payment method with 422", async () => {
    lookupRepo.findPaymentMethodById.mockResolvedValue(null);
    expect((await failure(assertOwnedReferences(USER, { paymentMethodId: METHOD }))).status).toBe(422);
  });

  it("rejects an expense-only category on income", async () => {
    lookupRepo.findCategoryById.mockResolvedValue({ id: CATEGORY, name: "Food", type: "expense" });
    expect((await failure(assertOwnedReferences(USER, { categoryId: CATEGORY, type: "income" }))).status).toBe(422);
  });

  it("accepts a 'both' category for either type, and skips the type check when the write has none", async () => {
    lookupRepo.findCategoryById.mockResolvedValue({ id: CATEGORY, name: "Gift", type: "both" });
    await expect(assertOwnedReferences(USER, { categoryId: CATEGORY, type: "income" })).resolves.toBeUndefined();
    lookupRepo.findCategoryById.mockResolvedValue({ id: CATEGORY, name: "Salary", type: "income" });
    await expect(assertOwnedReferences(USER, { categoryId: CATEGORY })).resolves.toBeUndefined();
  });
});
