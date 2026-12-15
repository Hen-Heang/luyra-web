# Luyra

Personal money tracking, budgeting, savings, analytics, and financial reviews.

Luyra is a standalone, mobile-first finance app. The earlier Hengo goals,
tasks, habits, Today and learning modules were removed from the source on
`feature/luyra-v2-standalone` (H-Space owns them; their database tables and
migrations are untouched). Authenticated visits start at `/finance`; the old
routes redirect there.

Navigation: **Home, Transactions, Add, Budget, Reports**. Savings sits under
Budget; Monthly review and Subscriptions under Reports; Settings and Account
in the profile menu.

See [docs/ROADMAP.md](docs/ROADMAP.md) for the current focus and
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the existing system boundaries.

> **Restart in progress.** Luyra is being restarted as the one finance app,
> with H-Space showing a read-only summary. Until phase P2 of
> [docs/RESTART-PLAN.md](docs/RESTART-PLAN.md) re-syncs the data, this app's
> database is behind the H-Space Finance database. It is not yet the source
> of truth.

## Tech stack

- Next.js 16 (App Router) + React 19 + TypeScript
- Tailwind CSS 4, shadcn/ui-style components
- Supabase Auth (`@supabase/ssr`, `@supabase/supabase-js`) — authentication only
- Supabase Postgres (`pg`) — application data, in the `luyra` schema of the `money-flow` project
- Zod for request validation
- Vercel Workflow (`workflow`) and Vercel Cron for scheduled jobs
- Optional integrations: Telegram, Resend email, Web Push (`web-push`).
  No paid AI APIs.
- Vitest for unit tests

## Local development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm test` | Vitest unit tests |

CI (`.github/workflows/ci.yml`) runs lint and build on every pull request and
on pushes to `main`.

`package.json` has an `allowScripts` block listing the dependencies whose
install scripts npm may run (`esbuild`, `@swc/core`, `unrs-resolver`,
`cbor-extract`). Approvals are pinned to exact versions; if npm warns about
unreviewed install scripts after an upgrade, review them with
`npm install-scripts ls` and approve the new versions.

### Corporate network / TLS inspection

If `next dev` (or any Neon/Supabase CLI) fails with `SELF_SIGNED_CERT_IN_CHAIN`
or "self-signed certificate in certificate chain", your network is doing TLS
inspection (observed here: Somansa DLP) and Node doesn't trust its root CA —
even though your OS and browser already do. Fix it for Node specifically:

1. Export the intercepting root CA to a PEM file (ask IT, or export it from
   Windows' trusted root store / your browser's certificate settings).
2. Set `NODE_EXTRA_CA_CERTS=/path/to/that.pem` before running `npm run dev`,
   `next build`, or any Neon/Supabase CLI — Node ignores the OS trust store,
   so this has to be explicit. Keep the PEM out of git; it's machine/network
   specific.

## Environment variables

Copy `.env.example` to `.env.local` and fill in real values. Never commit
`.env.local`.

| Variable | Where it's used | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | browser + server | safe to expose |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | browser + server | safe to expose |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Primary Google Identity Services login | safe to expose |
| `DATABASE_URL` | server only | Supabase transaction-pooler URL for the `luyra_app` role — never prefix with `NEXT_PUBLIC_` |

`.env.example` is the authoritative list and also documents the optional
keys, each of which degrades gracefully when unset:

- `CRON_SECRET` — authorizes the scheduled `/api/cron/*` routes
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` —
  browser push notifications
- `EXCHANGE_RATE_API_KEY` — higher-limit USD→KRW rate; without it the
  provider's free daily keyless endpoint is used
- `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`,
  `NEXT_PUBLIC_TELEGRAM_BOT_USERNAME` — Telegram reports and alerts
- `LUYRA_SUMMARY_TOKENS` — enables the read-only H-Space summary endpoint;
  see [docs/HSPACE-SUMMARY-CONTRACT.md](docs/HSPACE-SUMMARY-CONTRACT.md)
- `RESEND_API_KEY`, `RESEND_FROM_EMAIL` — email reports

## Supabase Auth setup

1. Use your existing Supabase project.
2. Copy the project URL and publishable (anon) key from Project Settings →
   API into `.env.local`.
3. The primary (`hengo`) project handles the application session. Data lives
   in a different Supabase project; see "Database setup" below.

## Database setup

Application data lives in the Supabase project **`money-flow`**
(`lqjjabfmaweztxkvfrsq`, Seoul), in its own **`luyra`** schema. (Auth is a
different Supabase project — see above.) The app connects as the dedicated
`luyra_app` role, whose default `search_path` is `luyra`, so queries use bare
table names and cannot reach money-flow's own `public` tables. TLS is verified
against the Supabase root CA bundled in `lib/db/supabase-ca.ts`.

The data was moved here from Neon in November 2026 because the Neon free plan
ran out of monthly compute. Schema changes are plain SQL files in
[db/migrations](db/migrations), applied manually and in order — see
[db/README.md](db/README.md).

`DATABASE_URL` format (transaction pooler; no `sslmode` parameter, it would
override the bundled CA):

```
postgresql://luyra_app.lqjjabfmaweztxkvfrsq:<password>@aws-1-ap-northeast-2.pooler.supabase.com:6543/postgres
```

## Deployment

Luyra is deployed on Vercel (project `luyra`, functions in the Seoul region
`icn1`). Every pull request gets a preview deployment and merges to `main`
deploy to production. [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) is the
step-by-step guide: Vercel project settings, the environment-variable matrix
per environment, the database connection string, Supabase Auth redirect
URLs, Google Identity Services origins, Telegram webhook registration, and a
post-deploy verification checklist.

Scheduled jobs run on Vercel Cron, configured in [vercel.json](vercel.json):
budget alerts (Telegram and push), spending-spike alerts, daily logging
reminders, the weekly summary, and the monthly report. Schedules are in UTC;
the routes do their date math in Asia/Seoul. See the "Scheduled
notifications" section of the deployment guide.

Security headers are not set yet — see the end of that guide. The wider
feature backlog is in
[docs/FINANCE-GAP-ANALYSIS.md](docs/FINANCE-GAP-ANALYSIS.md).

## Next: restart plan

The step-by-step plan is [docs/RESTART-PLAN.md](docs/RESTART-PLAN.md): freeze,
back up, re-sync to one database, harden, cut over, simplify, mobile-first UI,
then retire legacy stores. Every phase has an exit check and waits for
approval. A Spring Boot backend is on hold; see
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
