# Architecture

## Current

```
Browser (PWA)
   |
   v
Next.js on Vercel (icn1)
   |
   +---- Supabase Auth, `hengo` project (login, session, identity)
   |
   +---- Next.js Route Handlers (/api/*)
                 |
                 v
     Supabase Postgres, `money-flow` project, `luyra` schema
     (connected as the `luyra_app` role through the transaction pooler)
```

Supabase Auth provides the session, login/logout and identity (JWT
`claims.sub`). All application data, finance included, lives in the `luyra`
schema of the `money-flow` Supabase project. The data moved there from Neon on
2026-11-25; see the README's "Database setup".

> **Data freshness.** The H-Space hub (`h-space` repo, `apps/web`) also has a
> Finance module, with its own database. Since mid-November 2026 new entries
> have gone there, so this app's `luyra` schema is behind. Re-syncing is
> phase P2 of [RESTART-PLAN.md](./RESTART-PLAN.md). Until then, this app is not
> the finance source of truth.

The `money-flow` project also holds the legacy Money Flow app's own tables in
its `public` schema. `luyra_app` cannot read them. **Do not pause or delete the
`money-flow` project**: this app depends on it.

## Request flow

```
React component
    v
lib/api/*.ts          (fetch wrapper)
    v
app/api/*/route.ts    (Route Handler: validates input, checks auth)
    v
lib/services/*.ts     (business logic)
    v
lib/repositories/*.ts (SQL, snake_case <-> camelCase mapping)
    v
lib/db                (pg Pool, `sql` tagged template)
    v
Supabase Postgres (`luyra` schema)
```

Components never import a repository or `lib/db` directly.

## Identity and ownership

Supabase's authenticated user id (JWT `claims.sub`) is the canonical user
identifier. `ensureAppUser()` (`lib/auth/ensure-app-user.ts`) mirrors that id
and profile fields into the `users` table on first use. Route handlers always
derive `user_id` from the session on the server; a `user_id` sent in a request
body is never trusted.

- Every read filters by `user_id`.
- Every update and delete uses `where id = ? and user_id = ?`.
- Writes that reference other records (categories, payment methods, savings
  goals) must also confirm those records belong to the same user. The shared
  guard `assertOwnedReferences` (`lib/services/finance-ownership.ts`) runs
  before transaction, template, recurring-rule and budget writes and returns
  422 for a foreign id or a category whose type doesn't fit. Composite
  `(id, user_id)` foreign keys are proposed as a database-level backstop
  (not applied).

## Money and time rules

- Amounts in won are stored and shown as whole won. A USD entry keeps its
  original USD amount and the rate of its day; its won value is
  `round(usd × rate)`, computed once on the server.
- KRW and USD are never summed silently. Screens show won values labelled as
  converted at each entry's saved rate; the H-Space summary returns each
  currency separately plus a labelled won equivalent.
- Server-side money arithmetic on database sums uses decimal strings and
  integer minor units (`lib/finance/money-decimal.ts`), rounding half away
  from zero.
- Month and day boundaries are Asia/Seoul on the server
  (`lib/finance-cron-time.ts`), including cron jobs and savings contributions.
- Transfers between own accounts are not modelled; savings goals are tracked
  separately from income and expenses.

## External read API

`GET /api/v1/finance/summary` — read-only, per-currency month totals for
H-Space, authorized by a hashed bearer token bound to one account. See
[HSPACE-SUMMARY-CONTRACT.md](./HSPACE-SUMMARY-CONTRACT.md).

Row-level security is not the isolation boundary: the app connects with its
own database role, so isolation is enforced in the services and repositories
above.

## Scheduled jobs

Vercel Cron calls `/api/cron/*` with `Authorization: Bearer $CRON_SECRET`.
`lib/server/cron.ts` checks the header with a timing-safe comparison. When
`CRON_SECRET` is unset, the routes fail closed with 503. Exactly one deployment
may own the finance jobs at a time; see section 5 of
[RESTART-PLAN.md](./RESTART-PLAN.md).

## Target

```
Browser (PWA)
   |
Luyra (this repo) — the only finance writer and the only finance cron owner
   |
ONE finance database (decision D1 in RESTART-PLAN.md)
   ^
   | read-only summary endpoint, server-to-server
H-Space — shows this month's summary and links to Luyra
```

The earlier plan to put a Spring Boot API in front of this app (former
"Phase 4") is on hold. The `h-space-api` repository's `hub-api` finance module
stays a separate sandbox. Because `lib/api/*.ts` is the only layer components
call, a backend swap later still changes a base URL and a few server files,
not the screens.
