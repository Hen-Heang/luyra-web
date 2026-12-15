import { describe, expect, it } from "vitest";
import { collapsedCategories, defaultPaymentMethodId, EMPTY_ENTRY_HINTS, orderByRecentUse } from "@/lib/finance/entry-hints";

const items = [{ id: "food" }, { id: "rent" }, { id: "cafe" }, { id: "taxi" }];

describe("orderByRecentUse", () => {
  it("puts recently used first, most recent first, and keeps the rest in order", () => {
    expect(orderByRecentUse(items, ["cafe", "taxi"]).map((i) => i.id)).toEqual(["cafe", "taxi", "food", "rent"]);
  });
  it("ignores ids that no longer exist and leaves order alone without hints", () => {
    expect(orderByRecentUse(items, ["deleted", "rent"]).map((i) => i.id)).toEqual(["rent", "food", "cafe", "taxi"]);
    expect(orderByRecentUse(items, []).map((i) => i.id)).toEqual(["food", "rent", "cafe", "taxi"]);
  });
});

describe("defaultPaymentMethodId", () => {
  const methods = [
    { id: "m1", name: "Cash" },
    { id: "m2", name: " bank " },
    { id: "m3", name: "Card" },
  ];
  it("prefers the most-used method", () => {
    expect(defaultPaymentMethodId(methods, { ...EMPTY_ENTRY_HINTS, frequentPaymentMethodId: "m3" })).toBe("m3");
  });
  it("falls back to Bank, then to none", () => {
    expect(defaultPaymentMethodId(methods, { ...EMPTY_ENTRY_HINTS, frequentPaymentMethodId: "gone" })).toBe("m2");
    expect(defaultPaymentMethodId(methods, undefined)).toBe("m2");
    expect(defaultPaymentMethodId([{ id: "m1", name: "Cash" }], undefined)).toBe("");
    expect(defaultPaymentMethodId([], undefined)).toBe("");
  });
});

describe("collapsedCategories", () => {
  const many = Array.from({ length: 9 }, (_, i) => ({ id: `c${i}` }));
  it("shows everything, with nothing hidden, when the list is short", () => {
    expect(collapsedCategories(items, "", 6)).toEqual({ visible: items, hiddenCount: 0 });
  });
  it("shows the first ones and counts the rest", () => {
    const { visible, hiddenCount } = collapsedCategories(many, "", 6);
    expect(visible.map((i) => i.id)).toEqual(["c0", "c1", "c2", "c3", "c4", "c5"]);
    expect(hiddenCount).toBe(3);
  });
  it("keeps a selected category that sits further down visible", () => {
    const { visible, hiddenCount } = collapsedCategories(many, "c8", 6);
    expect(visible.map((i) => i.id)).toEqual(["c0", "c1", "c2", "c3", "c4", "c5", "c8"]);
    expect(hiddenCount).toBe(2);
  });
  it("doesn't duplicate a selected category that is already shown", () => {
    expect(collapsedCategories(many, "c1", 6).visible).toHaveLength(6);
  });
});
