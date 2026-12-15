import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { authorizeSummaryRequest, parseSummaryTokens, sha256Hex } from "@/lib/server/summary-token";

// Synthetic tokens and ids only.
const TOKEN_A = "synthetic-token-for-account-a-0000000000";
const TOKEN_B = "synthetic-token-for-account-b-1111111111";
const USER_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const USER_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const CONFIG = `${sha256Hex(TOKEN_A)}=${USER_A}, ${sha256Hex(TOKEN_B)}=${USER_B}`;

describe("authorizeSummaryRequest", () => {
  it("is disabled (fail closed) when no tokens are configured", () => {
    expect(authorizeSummaryRequest(`Bearer ${TOKEN_A}`, undefined)).toEqual({ kind: "disabled" });
    expect(authorizeSummaryRequest(`Bearer ${TOKEN_A}`, "garbage")).toEqual({ kind: "disabled" });
  });

  it("maps each token to its own account only", () => {
    expect(authorizeSummaryRequest(`Bearer ${TOKEN_A}`, CONFIG)).toEqual({ kind: "ok", userId: USER_A });
    expect(authorizeSummaryRequest(`Bearer ${TOKEN_B}`, CONFIG)).toEqual({ kind: "ok", userId: USER_B });
  });

  it("rejects missing, malformed, short, or unknown tokens", () => {
    expect(authorizeSummaryRequest(null, CONFIG).kind).toBe("unauthorized");
    expect(authorizeSummaryRequest(TOKEN_A, CONFIG).kind).toBe("unauthorized");
    expect(authorizeSummaryRequest("Bearer short", CONFIG).kind).toBe("unauthorized");
    expect(authorizeSummaryRequest(`Bearer ${TOKEN_A}x`, CONFIG).kind).toBe("unauthorized");
  });

  it("does not accept the stored hash itself as a token", () => {
    expect(authorizeSummaryRequest(`Bearer ${sha256Hex(TOKEN_A)}`, CONFIG).kind).toBe("unauthorized");
  });

  it("ignores entries with a bad hash or user id", () => {
    expect(parseSummaryTokens(`nothex=${USER_A},${sha256Hex(TOKEN_A)}=not-a-uuid`)).toEqual([]);
  });
});
