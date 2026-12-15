# Roadmap

## Current focus: restart Luyra as the one finance app

Luyra becomes the only personal finance app. H-Space keeps productivity and
learning, and shows a read-only finance summary that links here. The detailed
flow, decision gates and exit checks are in
[RESTART-PLAN.md](./RESTART-PLAN.md).

| Phase | Goal | Status |
| --- | --- | --- |
| P0 | Freeze and verify: list deployments and crons, keep one cron owner | Not started (needs approval) |
| P1 | Back up every finance store and test the restores | Not started (needs approval) |
| P2 | Choose the one database (D1), re-sync and reconcile | Dry run done — snapshots are clean prefixes of live ([DB-RECONCILIATION.md](./DB-RECONCILIATION.md)); Supabase chosen 2026-12-15 ([CUTOVER-SUPABASE.md](./CUTOVER-SUPABASE.md)); backup, copy and cutover need approval |
| P3 | Harden writes, constraints, database roles, cron auth | Code done on branch: ownership guard, duplicate-submit lock, Seoul months, shared cron auth. Composite FKs and DB roles pending |
| P4 | Cutover: Luyra is the only writer; H-Space shows a summary | Summary endpoint built ([HSPACE-SUMMARY-CONTRACT.md](./HSPACE-SUMMARY-CONTRACT.md)); cutover needs approval |
| P5 | Simplify: no paid AI, fewer jobs, one alert pipeline | AI Money Coach removed; alert pipelines still two |
| P6 | Mobile-first navigation and UI | Shell and Home done on branch; Transactions/Add/Reports polish continues |
| P7 | Retire legacy stores and code; fix docs | Hengo modules removed from source; stores untouched |

Branch: `feature/luyra-v2-standalone` (local, not pushed). Feature-level
decisions: [FEATURE-MATRIX.md](./FEATURE-MATRIX.md). Test evidence:
[TEST-RESULTS.md](./TEST-RESULTS.md). Risks and rollback:
[RISKS-AND-ROLLBACK.md](./RISKS-AND-ROLLBACK.md).

## Done before the restart

- Auth (Supabase, login/logout, protected routes, password reset, security page)
- Finance: transactions, templates, recurring rules, categories, payment
  methods, budgets with next-month plan, savings goals, analytics, monthly
  review, subscriptions, merchant-name merging, KRW/USD with exchange rate,
  CSV export, printable report
- Notifications: Telegram, email reports, Web Push budget alerts
- PWA install and light/dark theme
- Database moved from Neon to Supabase (`money-flow` project, `luyra` schema),
  2026-11-25

## Removed from source (routes redirect to `/finance`)

Today, Tasks, Goals, Habits, Learning and the AI Money Coach (decisions D3,
D4). H-Space owns the productivity modules. Database tables and migrations
are kept; nothing was dropped.

## Not planned

- Paid AI APIs (the AI Money Coach was removed, decision D4)
- A separate backend service for Luyra (the Spring Boot plan is on hold)
