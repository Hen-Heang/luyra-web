import { describe, expect, it } from "vitest";
import { addMoney, fromMinorUnits, normaliseMoney, subtractMoney, toMinorUnits } from "@/lib/finance/money-decimal";

describe("money-decimal", () => {
  it("does not suffer float error (0.1 + 0.2 territory)", () => {
    expect(subtractMoney("0.30", "0.10", "USD")).toBe("0.20");
    expect(subtractMoney("1000000.07", "0.01", "USD")).toBe("1000000.06");
    expect(addMoney("0.10", "0.20", "USD")).toBe("0.30");
  });

  it("keeps KRW whole and USD at cents", () => {
    expect(normaliseMoney("12000", "KRW")).toBe("12000");
    expect(normaliseMoney("12.3", "USD")).toBe("12.30");
    expect(normaliseMoney("5", "USD")).toBe("5.00");
  });

  it("rounds half away from zero, like Postgres round()", () => {
    expect(normaliseMoney("1.005", "USD")).toBe("1.01");
    expect(normaliseMoney("-1.005", "USD")).toBe("-1.01");
    expect(normaliseMoney("1499.5", "KRW")).toBe("1500");
    expect(normaliseMoney("1499.4", "KRW")).toBe("1499");
  });

  it("handles negatives and values beyond Number precision", () => {
    expect(subtractMoney("100", "250", "KRW")).toBe("-150");
    expect(subtractMoney("0.05", "0.10", "USD")).toBe("-0.05");
    expect(fromMinorUnits(toMinorUnits("90071992547409931", 0) + BigInt(1), 0)).toBe("90071992547409932");
  });

  it("rejects anything that isn't a plain decimal", () => {
    expect(() => toMinorUnits("1e3", 0)).toThrow();
    expect(() => toMinorUnits("NaN", 2)).toThrow();
    expect(() => toMinorUnits("", 2)).toThrow();
  });
});
