// Exact money arithmetic on decimal strings, for values read from Postgres
// `numeric` as text. Amounts become integer minor units (bigint) — won for
// KRW, cents for USD — so adding and subtracting never meets a float.
//
// Rounding rule (documented in docs/HSPACE-SUMMARY-CONTRACT.md): extra
// fraction digits are rounded half away from zero, the same as Postgres
// round(numeric, n).

export const CURRENCY_SCALE = { KRW: 0, USD: 2 } as const;
export type MoneyCurrency = keyof typeof CURRENCY_SCALE;

const DECIMAL = /^(-)?(\d+)(?:\.(\d+))?$/;

export function toMinorUnits(value: string, scale: number): bigint {
  const match = DECIMAL.exec(value.trim());
  if (!match) throw new Error(`Not a decimal amount: ${JSON.stringify(value)}`);
  const [, sign, whole, fraction = ""] = match;
  const kept = fraction.slice(0, scale).padEnd(scale, "0");
  let minor = BigInt(whole + kept);
  // Half away from zero on the first dropped digit.
  if (fraction.length > scale && Number(fraction[scale]) >= 5) minor += BigInt(1);
  return sign && minor !== BigInt(0) ? -minor : minor;
}

export function fromMinorUnits(minor: bigint, scale: number): string {
  const negative = minor < BigInt(0);
  const digits = (negative ? -minor : minor).toString().padStart(scale + 1, "0");
  const whole = scale === 0 ? digits : digits.slice(0, -scale);
  const fraction = scale === 0 ? "" : `.${digits.slice(-scale)}`;
  return `${negative ? "-" : ""}${whole}${fraction}`;
}

/** a + b for two decimal strings in the given currency, as a decimal string. */
export function addMoney(a: string, b: string, currency: MoneyCurrency): string {
  const scale = CURRENCY_SCALE[currency];
  return fromMinorUnits(toMinorUnits(a, scale) + toMinorUnits(b, scale), scale);
}

/** a − b for two decimal strings in the given currency, as a decimal string. */
export function subtractMoney(a: string, b: string, currency: MoneyCurrency): string {
  const scale = CURRENCY_SCALE[currency];
  return fromMinorUnits(toMinorUnits(a, scale) - toMinorUnits(b, scale), scale);
}

/** Normalises a decimal string to the currency's scale ("12.3" → "12.30" for USD). */
export function normaliseMoney(value: string, currency: MoneyCurrency): string {
  const scale = CURRENCY_SCALE[currency];
  return fromMinorUnits(toMinorUnits(value, scale), scale);
}
