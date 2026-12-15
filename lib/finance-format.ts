export const krw = new Intl.NumberFormat("ko-KR", {
  style: "currency",
  currency: "KRW",
  maximumFractionDigits: 0,
});

/**
 * A won amount with an explicit sign: "+₩1,000", "−₩1,000" (true minus,
 * U+2212, matching the transaction rows; Intl would give a hyphen), "₩0".
 * Render it through AmountText so the sign gets its gap before ₩.
 */
export function signedKrw(value: number): string {
  if (value > 0) return `+${krw.format(value)}`;
  if (value < 0) return `\u2212${krw.format(-value)}`;
  return krw.format(0);
}

export const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

/**
 * Splits a formatted amount into its sign, currency symbol and numerals, so a
 * caller can keep the symbol out of a monospace run. Returns null for anything
 * that doesn't start with a symbol (percentages, plain counts), which the
 * caller should then render untouched.
 */
export function splitCurrency(formatted: string): { sign: string; symbol: string; digits: string } | null {
  const match = /^([+\-\u2212]?)([^\d\s]+)(.*)$/u.exec(formatted);
  if (!match || !match[2] || !match[3]) return null;
  return { sign: match[1]!, symbol: match[2]!, digits: match[3]! };
}
