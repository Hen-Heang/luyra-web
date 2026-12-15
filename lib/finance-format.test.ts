import { describe, expect, it } from "vitest";
import { signedKrw, splitCurrency } from "@/lib/finance-format";

describe("signedKrw", () => {
  it("marks gains with + and losses with a true minus", () => {
    expect(signedKrw(1500)).toBe("+₩1,500");
    expect(signedKrw(-48800)).toBe("\u2212₩48,800");
  });
  it("leaves zero unsigned", () => {
    expect(signedKrw(0)).toBe("₩0");
  });
  it("splits back into sign, symbol and digits for AmountText", () => {
    expect(splitCurrency(signedKrw(-48800))).toEqual({ sign: "\u2212", symbol: "₩", digits: "48,800" });
  });
});
