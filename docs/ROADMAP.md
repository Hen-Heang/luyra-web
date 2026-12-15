# Roadmap

## Current focus: restart Luyra as the one finance app

Luyra becomes the only personal finance app. H-Space keeps productivity and
learning, and shows a read-only finance summary that links here. The detailed
flow, decision gates and exit checks are in
[RESTART-PLAN.md](./RESTART-PLAN.md).

| Phase | Goal | Status |
| --- | --- | --- |
| P0 | Freeze and verify: list deployments and crons, keep one cron owner | Not started |
| P1 | Back up every finance store and test the restores | Not started |
| P2 | Choose the one database (D1), re-sync and reconcile | Not started |
| P3 | Harden writes, constraints, database roles, cron auth | Not started |
| P4 | Cutover: Luyra is the only writer; H-Space shows a summary | Not started |
| P5 | Simplify: no paid AI, fewer jobs, one alert pipeline | Not started |
| P6 | Mobile-first navigation and UI | Not started |
| P7 | Retire legacy stores and code; fix docs | Not started |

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

## Paused (code kept, routes redirect to `/finance`)

Today, Tasks, Goals, Habits, Learning. H-Space owns these. Removing them from
this repo is decision D3 in the restart plan.

## Not planned

- Paid AI APIs (the AI Money Coach is scheduled for archive, decision D4)
- A separate backend service for Luyra (the Spring Boot plan is on hold)
