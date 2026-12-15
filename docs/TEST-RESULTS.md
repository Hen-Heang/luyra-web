# Test results — `feature/luyra-v2-standalone`

Run locally on 2026-12-15 (Windows, Node 26). All data in tests is synthetic.

| Check | Command | Before the branch | After |
| --- | --- | --- | --- |
| Lint | `npm run lint` | pass | **pass**, 0 warnings |
| Types | `npx tsc --noEmit` | pass (after a build generates route types) | **pass** |
| Unit tests | `npx vitest run` | 12 files, 130 tests | **23 files, 197 tests, all passed** |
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

## Not tested here (manual or later)

- **Responsive layouts at 320/375/390/428/768/1024/1440 px** were not checked
  in a browser: the app needs a signed-in session against real data, and no
  synthetic database is set up. Layout changes use the existing wrapping and
  truncation patterns; verify manually (see the checklist in the final report)
  or add Playwright with a seeded test database.
- Component rendering (no React Testing Library in the project).
- Database constraints (unique indexes, FKs) — need a disposable database.
