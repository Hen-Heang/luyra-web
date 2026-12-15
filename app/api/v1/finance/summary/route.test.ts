import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));
const service = vi.hoisted(() => ({ getFinanceMonthSummary: vi.fn() }));
vi.mock("@/lib/services/finance-summary-service", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/services/finance-summary-service")>()),
  getFinanceMonthSummary: service.getFinanceMonthSummary,
}));
vi.mock("@/lib/repositories/finance-summary-repository", () => ({}));

import { sha256Hex } from "@/lib/server/summary-token";
import { GET } from "./route";

const TOKEN = "synthetic-token-for-route-tests-000000000";
const USER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

function request(query = "", token: string | null = TOKEN) {
  const headers = token ? { authorization: `Bearer ${token}` } : undefined;
  return new NextRequest(`http://localhost/api/v1/finance/summary${query}`, { headers });
}

describe("GET /api/v1/finance/summary", () => {
  beforeEach(() => vi.stubEnv("LUYRA_SUMMARY_TOKENS", `${sha256Hex(TOKEN)}=${USER}`));
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetAllMocks();
  });

  it("is 503 when not configured", async () => {
    vi.stubEnv("LUYRA_SUMMARY_TOKENS", "");
    expect((await GET(request())).status).toBe(503);
  });

  it("is 401 without a valid token and never queries", async () => {
    expect((await GET(request("", null))).status).toBe(401);
    expect((await GET(request("", "wrong-token-but-long-enough-0000000000"))).status).toBe(401);
    expect(service.getFinanceMonthSummary).not.toHaveBeenCalled();
  });

  it("is 422 for a bad month", async () => {
    expect((await GET(request("?month=2026-1"))).status).toBe(422);
  });

  it("reads the token's account for the requested month, uncached", async () => {
    service.getFinanceMonthSummary.mockResolvedValue({ schemaVersion: 1 });
    const response = await GET(request("?month=2026-12"));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(service.getFinanceMonthSummary).toHaveBeenCalledWith(USER, "2026-12");
    expect(await response.json()).toEqual({ data: { schemaVersion: 1 } });
  });

  it("hides database errors behind a 500", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    service.getFinanceMonthSummary.mockRejectedValue(new Error("password authentication failed for user x"));
    const response = await GET(request("?month=2026-12"));
    expect(response.status).toBe(500);
    expect(JSON.stringify(await response.json())).not.toContain("password");
  });
});
