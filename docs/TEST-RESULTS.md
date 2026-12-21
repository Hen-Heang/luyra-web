# Test results — `feature/luyra-v2-standalone`

Run locally on 2026-12-15 (Windows, Node 26). All data in tests is synthetic.

| Check | Command | Before the branch | After |
| --- | --- | --- | --- |
| Lint | `npm run lint` | pass | **pass**, 0 warnings |
| Types | `npx tsc --noEmit` | pass (after a build generates route types) | **pass** |
| Unit tests | `npx vitest run` | 12 files, 130 tests | **26 files, 210 tests, all passed** |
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

## iPhone 15 Pro Max size and popups (2026-12-15)

Same method (temporary page, synthetic data; this time the app's API calls
were answered with synthetic data so the screens and popups loaded as in
use), at 430 × 932 CSS px plus the earlier widths, now including
Transactions.

| Check | Result |
| --- | --- |
| Home, Transactions, Budget, Subscriptions at 320–1440 and 430 px | no horizontal scroll, nothing clipped |
| Add and Edit sheets | full screen, scroll inside, Cancel/Save pinned at the bottom |
| Recurring sheet, row action menu, delete confirmation, account menu | inside the screen; all targets 44 px tall |

Fixed as a result:

- Transactions header: the "Add transaction" button ran 42 px off the
  screen at 430 px, and the month label wrapped onto two lines up to 390 px.
  On phones the header no longer repeats Add (the bottom bar's centre
  button does it), and the month label never wraps.
- "−₩5,800" read as struck through: the minus lines up with ₩'s two bars.
  Signed amounts in rows, day totals, recent activity and recurring rules
  now go through `AmountText`, which leaves a small gap after the sign.

Not checkable in a desktop browser: safe areas (Dynamic Island, home
indicator). The app has no `viewport-fit=cover`, so its
`env(safe-area-inset-*)` padding resolves to 0 on iPhone. Check the
installed app on a real iPhone before changing it.

## Reports and the Add sheet's categories (2026-12-15)

Same method. Trends (analytics) and Monthly review at 320–1440 and 430 px.

- Trends: at 390 px and narrower the Category distribution card was 393 px
  wide in a 360 px column. The two-column grid had no column below `lg`,
  so its single implicit column grew to the longest legend label; it now
  uses `grid-cols-1`. Clean at every width afterwards.
- Monthly review: plan rows squeezed category names to "Food & gro…" at
  430 px. They now stack name over amounts until 640 px.
- Signed deltas in Review ("Where spending changed", the plan) used Intl's
  hyphen and touched ₩. A shared `signedKrw()` gives "+₩…"/"−₩…" and they
  render through `AmountText`; Home's net cash flow uses it too.
- Add sheet: the category picker was a capped box scrolling inside the
  scrolling sheet, labelled "Scroll to see all" even when everything fit.
  It now shows the 6 most relevant (recent first, plus the selected one)
  with "Show all N" expanding in place; no inner scroll.

The Transactions and Reports screens have now all been checked, so the
"not in the browser check" line below is gone.

## Final UX simplification pass (2026-12-21)

Method: a production build (`next build` + `next start`) rendering the real
app shell against **synthetic fixtures** answered in the browser; Supabase
env vars were placeholders pointing at an unused local port, so nothing
could reach a real project. Playwright (Chromium) at 430×932, 768×1024 and
1440×900, light and dark, before and after the change.

| Measure | Before | After |
| --- | --- | --- |
| Recent activity top (phone / tablet / desktop) | 661 / 696 / 441 px | 661 / 696 / 441 px (already first after summary and budget) |
| Home page height (phone) | 1183 px | 1097 px |
| Settings content height (phone) | 764 px, 8 rows | 701 px, 7 rows |
| Visible "Add transaction" buttons | 1 on every screen | 1 on every screen |
| Horizontal overflow | 0 of 54 screen/size/theme combinations | 0 of 54; also 0 at 320 px on Home, Trends, Review, Settings |
| Add sheet body when all categories open (phone) | grows 735 → 1625 px | stays 735 px (picker is its own sheet) |
| Quick entry, frequent category | 5 interactions | 5 interactions |
| Quick entry, category outside the first six | 7 interactions | 7 interactions |
| Trends page height (phone) | 2211 px | 1869 px |
| Monthly review height (phone) | 2159 px | 2073 px |

Changes: Home no longer repeats Trends' largest-category fact; Settings no
longer has a Reports panel (the weekly/monthly digests open from Monthly
review → "Print or send", and the old `#settings-reports` link redirects
there); Monthly review no longer shows next month's plan (Budget does);
the Add sheet keeps six categories inline and "All N" opens a searchable
picker; Trends shows each share once (donut legends removed).

Functional checks (60/60 passed at the three sizes): picker search, no-match
message, Enter picks the first match, Escape closes only the picker, focus
returns to "All", "No category" clears the choice, search focused on tablet
and up but not on phones (keyboard); "Print or send" opens on the reviewed
month and the weekly summary is still reachable.

Not covered: the `#settings-reports` redirect was only seen leaving the
preview for the sign-in gated route; the phone keyboard over the picker
needs a real device.

## Not tested here (manual or later)

- Component rendering (no React Testing Library in the project).
- Database constraints (unique indexes, FKs) — need a disposable database.
