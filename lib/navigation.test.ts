import { describe, expect, it } from "vitest";
import {
  BOTTOM_ADD_SLOT,
  bottomTabs,
  getActiveBottomTabIndex,
  getActivePrimaryItem,
  getSectionTabs,
  isDetailRoute,
  primaryNavItems,
} from "@/lib/navigation";

describe("v2 navigation", () => {
  it("has exactly Home, Transactions, Budget and Reports, with Add in the middle on mobile", () => {
    expect(primaryNavItems.map((item) => item.label)).toEqual(["Home", "Transactions", "Budget", "Reports"]);
    expect(bottomTabs).toHaveLength(4);
    expect(BOTTOM_ADD_SLOT).toBe(2);
  });

  it.each([
    ["/finance", "Home"],
    ["/finance/transactions", "Transactions"],
    ["/finance/budgets", "Budget"],
    ["/finance/savings", "Budget"],
    ["/finance/analytics", "Reports"],
    ["/finance/review", "Reports"],
    ["/finance/subscriptions", "Transactions"],
  ])("lights exactly one destination for %s", (pathname, label) => {
    expect(getActivePrimaryItem(pathname)?.label).toBe(label);
    expect(bottomTabs[getActiveBottomTabIndex(pathname)].label).toBe(label);
  });

  it("lights nothing on Settings or Account (they live in the profile menu)", () => {
    expect(getActiveBottomTabIndex("/finance/settings")).toBe(-1);
    expect(getActiveBottomTabIndex("/account/security")).toBe(-1);
  });

  it("shows section tabs only for sections with several pages", () => {
    expect(getSectionTabs("/finance/savings")?.map((t) => t.label)).toEqual(["Budget", "Savings"]);
    expect(getSectionTabs("/finance/review")?.map((t) => t.href)).toEqual(["/finance/analytics", "/finance/review"]);
    expect(getSectionTabs("/finance/transactions")?.map((t) => t.label)).toEqual(["All", "Recurring"]);
    expect(getSectionTabs("/finance/subscriptions")?.map((t) => t.href)).toEqual(["/finance/transactions", "/finance/subscriptions"]);
    expect(getSectionTabs("/finance")).toBeNull();
    expect(getSectionTabs("/finance/settings")).toBeNull();
  });

  it("treats section pages as roots (no back button) and unknown paths as details", () => {
    expect(isDetailRoute("/finance/savings")).toBe(false);
    expect(isDetailRoute("/finance/settings")).toBe(false);
    expect(isDetailRoute("/finance/transactions/123")).toBe(true);
  });
});
