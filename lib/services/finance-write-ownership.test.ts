import { afterEach, describe, expect, it, vi } from "vitest";

// Regression tests for the ownership guard on every finance write that stores
// a category or payment-method id. Each case uses another user's id (the
// lookup returns null) and checks that the write is rejected BEFORE any
// repository write runs. Synthetic ids only.

vi.mock("server-only", () => ({}));
vi.mock("@/lib/repositories/finance-lookup-repository");
vi.mock("@/lib/repositories/finance-transaction-repository");
vi.mock("@/lib/repositories/finance-transaction-template-repository");
vi.mock("@/lib/repositories/finance-budget-repository");
vi.mock("@/lib/repositories/finance-recurring-repository");
vi.mock("@/lib/services/finance-exchange-rate-service");

import { AppError } from "@/lib/errors";
import * as lookupRepo from "@/lib/repositories/finance-lookup-repository";
import * as txRepo from "@/lib/repositories/finance-transaction-repository";
import * as templateRepo from "@/lib/repositories/finance-transaction-template-repository";
import * as budgetRepo from "@/lib/repositories/finance-budget-repository";
import * as recurringRepo from "@/lib/repositories/finance-recurring-repository";
import { addTransaction, editTransaction } from "@/lib/services/finance-transaction-service";
import { addTemplate } from "@/lib/services/finance-transaction-template-service";
import { upsertBudget } from "@/lib/services/finance-budget-service";
import { createRecurringRule, updateRecurringRule } from "@/lib/services/finance-recurring-service";

const USER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const FOREIGN_CATEGORY = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const FOREIGN_METHOD = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const TX_ID = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";

const transactionInput = {
  date: "2026-12-01",
  type: "expense" as const,
  categoryId: FOREIGN_CATEGORY,
  description: "Lunch",
  currency: "KRW" as const,
  amountKrw: 9_000,
  paymentMethodId: null,
  note: null,
};

async function expect422(promise: Promise<unknown>) {
  const error = await promise.then(() => null, (e: unknown) => e);
  expect(error).toBeInstanceOf(AppError);
  expect((error as AppError).status).toBe(422);
}

afterEach(() => vi.resetAllMocks());

describe("finance writes reject another user's category or payment method", () => {
  it("addTransaction: foreign category", async () => {
    vi.mocked(lookupRepo.findCategoryById).mockResolvedValue(null);
    await expect422(addTransaction(USER, transactionInput as never));
    expect(txRepo.createTransaction).not.toHaveBeenCalled();
  });

  it("addTransaction: foreign payment method", async () => {
    vi.mocked(lookupRepo.findPaymentMethodById).mockResolvedValue(null);
    await expect422(addTransaction(USER, { ...transactionInput, categoryId: null, paymentMethodId: FOREIGN_METHOD } as never));
    expect(txRepo.createTransaction).not.toHaveBeenCalled();
  });

  it("editTransaction: foreign category", async () => {
    vi.mocked(lookupRepo.findCategoryById).mockResolvedValue(null);
    await expect422(editTransaction(USER, TX_ID, transactionInput as never));
    expect(txRepo.updateTransaction).not.toHaveBeenCalled();
  });

  it("addTemplate: foreign category", async () => {
    vi.mocked(templateRepo.countTemplatesByUser).mockResolvedValue(0);
    vi.mocked(lookupRepo.findCategoryById).mockResolvedValue(null);
    await expect422(addTemplate(USER, { ...transactionInput } as never));
    expect(templateRepo.createTemplate).not.toHaveBeenCalled();
  });

  it("upsertBudget: foreign category", async () => {
    vi.mocked(lookupRepo.findCategoryById).mockResolvedValue(null);
    await expect422(upsertBudget(USER, FOREIGN_CATEGORY, 300_000));
    expect(budgetRepo.upsertBudget).not.toHaveBeenCalled();
  });

  it("createRecurringRule and updateRecurringRule: foreign category", async () => {
    vi.mocked(lookupRepo.findCategoryById).mockResolvedValue(null);
    const rule = { ...transactionInput, frequency: "monthly", nextDate: "2026-12-01" };
    await expect422(createRecurringRule(USER, rule as never));
    vi.mocked(recurringRepo.findRuleById).mockResolvedValue({ id: TX_ID } as never);
    await expect422(updateRecurringRule(USER, TX_ID, rule as never));
    expect(recurringRepo.createRule).not.toHaveBeenCalled();
    expect(recurringRepo.updateRule).not.toHaveBeenCalled();
  });

  it("a write with the user's own category reaches the repository", async () => {
    vi.mocked(lookupRepo.findCategoryById).mockResolvedValue({ id: FOREIGN_CATEGORY, name: "Food", type: "expense" } as never);
    vi.mocked(txRepo.createTransaction).mockResolvedValue({ id: TX_ID } as never);
    await expect(addTransaction(USER, transactionInput as never)).resolves.toEqual({ id: TX_ID });
    expect(txRepo.createTransaction).toHaveBeenCalledWith(USER, expect.objectContaining({ categoryId: FOREIGN_CATEGORY, amountKrw: 9_000 }));
  });
});
