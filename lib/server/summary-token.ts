import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

// Server-to-server access for GET /api/v1/finance/summary (H-Space reads a
// month's totals for one Luyra account; see docs/HSPACE-SUMMARY-CONTRACT.md).
//
// LUYRA_SUMMARY_TOKENS lists "<sha256-hex-of-token>=<luyra-user-uuid>" pairs,
// comma-separated. Only the hash is stored, so the env var alone can't be
// replayed; the caller holds the raw token. The token decides WHICH account is
// read — the request can never name a user id itself, so one token can never
// read another account. Unset = endpoint disabled (503), fail closed.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SHA256_HEX = /^[0-9a-f]{64}$/i;
// Short tokens are guessable; generate with `openssl rand -base64 32`.
const MIN_TOKEN_LENGTH = 32;

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function parseSummaryTokens(raw: string | undefined): { hash: Buffer; userId: string }[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((pair) => pair.trim())
    .filter(Boolean)
    .flatMap((pair) => {
      const [hash, userId] = pair.split("=").map((part) => part?.trim() ?? "");
      if (!SHA256_HEX.test(hash) || !UUID.test(userId)) return [];
      return [{ hash: Buffer.from(hash.toLowerCase(), "hex"), userId }];
    });
}

export type SummaryAuth = { kind: "disabled" } | { kind: "unauthorized" } | { kind: "ok"; userId: string };

export function authorizeSummaryRequest(authorization: string | null, rawConfig: string | undefined = process.env.LUYRA_SUMMARY_TOKENS): SummaryAuth {
  const entries = parseSummaryTokens(rawConfig);
  if (entries.length === 0) return { kind: "disabled" };

  const match = /^Bearer (.+)$/.exec(authorization ?? "");
  const token = match?.[1]?.trim() ?? "";
  if (token.length < MIN_TOKEN_LENGTH) return { kind: "unauthorized" };

  // Both sides are 32-byte digests, so the comparison is constant-time and
  // length-safe. Every entry is checked, so timing doesn't reveal which one matched.
  const presented = Buffer.from(sha256Hex(token), "hex");
  let userId: string | null = null;
  for (const entry of entries) {
    if (timingSafeEqual(presented, entry.hash) && userId === null) userId = entry.userId;
  }
  return userId ? { kind: "ok", userId } : { kind: "unauthorized" };
}
