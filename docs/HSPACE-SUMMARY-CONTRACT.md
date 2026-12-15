# H-Space ↔ Luyra summary contract

Status: **implemented on `feature/luyra-v2-standalone`, not deployed.** H-Space
code is unchanged; this document is what H-Space would build against.

## Purpose

H-Space shows a small "this month in Luyra" card. It must not hold Luyra's
database credentials, must not see individual transactions, and must keep
working when Luyra is down.

## Endpoint

```
GET /api/v1/finance/summary?month=YYYY-MM
Authorization: Bearer <token>
```

- `month` is optional; it defaults to the current month in **Asia/Seoul**.
- Read-only. No request body. No cookies, no CORS — server-to-server only.
- Responses carry `Cache-Control: private, no-store`.

### Responses

| Status | Body `error.code` | When |
| --- | --- | --- |
| 200 | — | `{ "data": FinanceMonthSummary }` |
| 401 | `UNAUTHORIZED` | Missing, short, or unknown token |
| 422 | `VALIDATION_ERROR` | `month` is not `YYYY-MM` |
| 503 | `NOT_CONFIGURED` | `LUYRA_SUMMARY_TOKENS` is empty (fail closed) |
| 500 | `INTERNAL_ERROR` | Anything else; no database detail is returned |

### `FinanceMonthSummary` (schemaVersion 1)

```jsonc
{
  "schemaVersion": 1,
  "period": { "month": "2026-12", "start": "2026-12-01", "endExclusive": "2027-01-01", "timeZone": "Asia/Seoul" },
  "currencies": [
    { "currency": "KRW", "totalIncome": "3000000", "totalExpenses": "1250000", "net": "1750000", "entries": 21 },
    { "currency": "USD", "totalIncome": "0.00", "totalExpenses": "30.10", "net": "-30.10", "entries": 2 }
  ],
  "krwEquivalent": {
    "currency": "KRW", "method": "historical_rate_per_entry",
    "totalIncome": "3000000", "totalExpenses": "1291538", "savings": "1708462"
  },
  "budget": { "currency": "KRW", "total": "900000", "spent": "912345", "remaining": "-12345" },
  "savingsGoals": { "currency": "USD", "saved": "1200.50", "target": "5000.00", "goals": 1 },
  "warnings": [],
  "lastUpdated": "2026-12-10T03:00:00.000Z"
}
```
(Synthetic numbers.)

## Money rules

- **Amounts are decimal strings**, never JSON numbers: KRW in whole won
  (`"12000"`), USD in cents (`"12.30"`). Sums are computed in Postgres
  `numeric` and subtracted in integer minor units (`lib/finance/money-decimal.ts`),
  so no value passes through a float.
- **Rounding:** half away from zero, as Postgres `round(numeric, n)`.
- **KRW and USD are never added together** in `currencies`. Each USD entry
  keeps its original USD amount and the won value saved at the rate of the day
  it was entered. Only `krwEquivalent` adds the two, and it says how
  (`historical_rate_per_entry`). Today's rate is never applied to past entries.
- `krwEquivalent.savings` = income − expenses for the month. It is cash flow,
  not a balance; transfers are not modelled in Luyra today (see Risks).
- `budget` is null when no budget is set. Budgets are KRW limits; `spent` is
  expenses **in budgeted categories** at their saved won value, so it can
  differ from `krwEquivalent.totalExpenses`.
- `savingsGoals` sums all goals (USD).
- `warnings` lists data-quality notes, e.g. legacy USD rows with no original
  USD amount (counted in `krwEquivalent` only).

## Authentication — options considered

| Option | Verdict |
| --- | --- |
| Shared database credentials | Rejected: breaks isolation, H-Space could read everything. |
| Forward the user's Supabase session | Rejected: H-Space and Luyra use different Supabase Auth projects; user ids differ. |
| OAuth client-credentials / signed JWT (e.g. Vercel KMS) | Viable later; more moving parts than one read-only card needs. |
| HMAC-signed requests (timestamp + body) | Stronger replay protection; more code on both sides. |
| **Static bearer token bound to one Luyra account** | **Chosen**: simplest secure option. |

How the chosen option works (`lib/server/summary-token.ts`):

1. Generate a random token (≥ 32 chars, e.g. `openssl rand -base64 32`).
2. H-Space stores the raw token in its **server** env (never in the browser).
3. Luyra stores only `sha256(token)=<luyra-user-uuid>` in `LUYRA_SUMMARY_TOKENS`.
4. On each request Luyra hashes the presented token and compares it in
   constant time with every configured hash. **The token decides the account**;
   the request can't name a user id, so one token can never read another
   account.
5. Rotation: add the new pair, deploy, switch H-Space, then remove the old pair.
   Revocation: remove the pair.

Not yet built (needed before production): rate limiting per token, and an
audit log line per request (time, account, status — no amounts).

## H-Space side (proposed, not implemented)

- Call from a server component or route with a short timeout (≈ 2 s).
- On timeout, 5xx or 503: show "Luyra is unavailable" and the last cached
  value if any; never block the dashboard.
- On 401: show "Luyra link needs attention" (token revoked or rotated).
- Display `currencies` separately; if showing one total, label it
  "≈ in won, at each entry's rate".

## Tests

- `lib/server/summary-token.test.ts` — disabled when unset, per-account
  mapping, wrong/short/missing tokens, stored hash not accepted as a token.
- `lib/services/finance-summary-service.test.ts` — currency separation,
  exact arithmetic, empty month, overspent budget, legacy-row warning,
  DB failure.
- `app/api/v1/finance/summary/route.test.ts` — 503/401/422/200/500, no-store
  header, no leaked DB error text.
