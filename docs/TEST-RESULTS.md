# Test results — `feature/luyra-v2-standalone`

Run locally on 2026-12-15 (Windows, Node 26). All data in tests is synthetic.

| Check | Command | Before the branch | After |
| --- | --- | --- | --- |
| Lint | `npm run lint` | pass | **pass**, 0 warnings |
| Types | `npx tsc --noEmit` | pass (after a build generates route types) | **pass** |
| Unit tests | `npx vitest run` | 12 files, 130 tests | **25 files, 203 tests, all passed** |
| Build | `npm run build` | 55 pages | **pass**, 56 pages (adds `/api/v1/finance/summary`) |

## Regression coverage added

| Area the brief asked for | Test file | What it proves |
| --- | --- | --- |
| Category / payment-method ownership | `lib/services/finance-ownership.test.ts`, `lib/services/finance-write-ownership.test.ts` | Foreign ids → 422 before any repository write, for transaction create/edit, template, recurring create/update, budget upsert; wrong category type rejected |
| Transaction create | `finance-write-ownership.test.ts` | An owned category reaches the repository with the won amount |
| Duplicate submissions | `lib/submit-lock.test.ts` | Second submit while saving is dropped; retry after failure works |
| Currency precision | `lib/finance/money-decimal.test.ts`, `lib/services/finance-summary-service.test.ts` | No float error; KRW whole won, USD cents; half-away-from-zero; KRW and USD kept apart |
| Budget and savings calculations | `finance-summary-service.test.ts`, `lib/finance/overview-display.test.ts` | Remaining budget incl. overspend; savings-rate guard; budget headline by total |
| Recurring duplication | existing `lib/finance/recurring-schedule.test.ts` + DB unique index `(recurring_id, date)` | Schedule math; the index prevents duplicate occurrences (not unit-testable without a DB) |
| Subscriptions | `lib/finance/subscription-frequency.test.ts`, `lib/finance/subscriptions-display.test.ts` | Regular vs irregular; irregular excluded from totals |
| Auth / account isolation (API) | `lib/server/summary-token.test.ts`, `app/api/v1/finance/summary/route.test.ts` | Unset config → 503; bad token → 401 with no query; a token reads only its own account |
| Empty states | `finance-summary-service.test.ts`, `subscriptions-display.test.ts` | Empty month is well-formed |
| Failed API requests | `route.test.ts`, `finance-summary-service.test.ts` | DB failure → 500 with no leaked detail |
| Navigation | `lib/navigation.test.ts` | Exactly one destination lit per route; Settings in no tab |

## Browser check at target widths (2026-12-15)

Method: a temporary, uncommitted dev-only page rendered the real app shell
with Home, Budget and Subscriptions on a query cache seeded with **synthetic
data** (long category names, a USD entry, an over-budget category). API calls
were stubbed to fail, so failure states were exercised too. Measured in a
headless browser at 320, 375, 390, 428, 768, 1024 and 1440 px.

| Check | Result |
| --- | --- |
| Horizontal page scroll | none, 21/21 screen × width combinations |
| Elements clipped past the viewport | 0 after fixes |
| Navigation labels cut off | 0 after fixes |
| Add sheet at 320 px | amount first; recent categories first; most-used payment method and today preselected |

Fixed as a result:

- A long category name in Home's Spending list (and Analytics' distribution)
  overflowed and was clipped at 320 px instead of truncating.
- "Transactions" doesn't fit a phone tab or the 80 px tablet rail; both use
  the short label "Activity" (full name in the sidebar, page title, tooltip
  and accessible name).
- The service worker was registered in development and served stale
  `/_next/static` chunks cache-first, so local edits didn't show up. It now
  registers in production only and removes a leftover worker in development.

## Not tested here (manual or later)

- Transactions and Reports (Trends, Monthly review) screens were not in the
  browser check.
- Component rendering (no React Testing Library in the project).
- Database constraints (unique indexes, FKs) — need a disposable database.
