# Luyra restart plan

Status: **code work in progress on `feature/luyra-v2-standalone` (local).**
No production step has been executed: no migration, cutover, database
connection change, cron change or data deletion. Each production phase still
starts only after the previous exit check passes and the owner approves it.

### Progress (2026-12-15)

| Item | State |
| --- | --- |
| Remove paused Hengo modules and AI Money Coach from source (D3, D4) | Done on branch |
| Ownership guard on every write that stores a category / payment method (P3) | Done on branch, tested |
| Duplicate-submit lock on money forms | Done on branch, tested |
| Asia/Seoul month boundaries in push alerts and savings; shared cron auth | Done on branch |
| Stricter subscription detection from H-Space | Done on branch, tested |
| Mobile shell: Home, Transactions, Add, Budget, Reports | Done on branch |
| Read-only H-Space summary endpoint (P4 contract) | Built, not deployed |
| Reconciliation dry run (P2) | Done — snapshots are clean prefixes of live |
| Database chosen (D1): Supabase, 2026-12-15. Backups (P1), copy, cutover: [CUTOVER-SUPABASE.md](./CUTOVER-SUPABASE.md) | **Needs approval** |
| Composite `(id, user_id)` FKs, idempotency keys, atomic report markers | Proposed |

Goal: restart Luyra as the one clean, mobile-first personal finance app.

- **Luyra owns personal finance**: data, screens, scheduled jobs.
- **H-Space owns productivity and learning.** It shows a read-only finance
  summary and links to Luyra.
- No paid AI APIs, no new microservices, no new infrastructure unless
  justified.

Private details (row counts, project ids, reconciliation numbers, security
findings) are kept in the owner's private notes, not in this public repo.

---

## 1. Where things stand (December 2026)

```mermaid
flowchart LR
  subgraph Apps
    L[Luyra<br/>this repo]
    H[H-Space /finance<br/>h-space apps/web]
    M[Money Flow<br/>archived repo]
  end
  subgraph Data
    S[(Supabase money-flow<br/>schema luyra)]
    N[(H-Space finance DB<br/>Neon)]
    O[(Old Luyra Neon DB)]
    P[(Supabase money-flow<br/>schema public)]
  end
  L --> S
  H --> N
  M -.-> P
  O -. copied .-> N
  N -. copied Nov 2026 .-> S
```

| Store | Used by | State |
| --- | --- | --- |
| Supabase `money-flow`, schema `luyra` | Luyra (this repo) since 2026-11-25 | Copy, **behind** the H-Space store |
| H-Space finance DB (Neon) | H-Space `/finance` | **Newest data**: where entries have been made since mid-November |
| Old Luyra Neon DB | nothing (pre-November Luyra) | Archive |
| Supabase `money-flow`, schema `public` | legacy Money Flow app | Frozen since 2026-08-19 |

Three things follow from this:

1. **Luyra must not be used as the main app until its data is re-synced.**
   Otherwise newer entries are missing.
2. **Do not pause or delete the `money-flow` Supabase project.** Luyra's
   `luyra` schema lives there. (This replaces step 5 of "Retiring Money Flow" in
   [APP-MIGRATION.md](APP-MIGRATION.md).)
3. **Three apps carry nearly the same scheduled jobs** (Luyra, H-Space and
   possibly the legacy Money Flow deployment). Each reads a different store, so
   alerts and reports can arrive more than once, with different numbers.

---

## 2. Target

```mermaid
flowchart TB
  Phone[Phone / browser PWA] --> L[Luyra on Vercel icn1<br/>only finance writer<br/>only finance cron owner]
  L -->|Supabase Auth| A[(Auth)]
  L --> DB[(ONE finance database)]
  H[H-Space] -->|GET /api/finance/summary<br/>read-only, server-to-server| L
  H -->|link| L
```

- One finance database. The recommended choice is **Supabase `money-flow` /
  `luyra`**: Seoul region (same as the functions), the code is already on it,
  and there is no Neon free-plan compute limit. The alternative is the H-Space
  Neon store. This is an owner decision (Gate D1).
- One writer and one scheduler. H-Space never writes finance data after
  cutover.
- H-Space reads one small, read-only summary endpoint (month spent, budget,
  left) and links to Luyra. It never connects to the finance database directly.
- The Spring Boot `hub-api` finance module stays a sandbox and is not
  connected to Luyra. Revisit only if a Spring rewrite becomes a goal of its
  own.

---

## 3. Decision gates

| Gate | Decision | Needed before |
| --- | --- | --- |
| D1 | Which database is the single finance store. **Decided 2026-12-15: Supabase** (see `CUTOVER-SUPABASE.md`) | Phase 2 |
| D2 | Which notification channel(s) to keep: Telegram, Web Push, email | Phase 5 |
| D3 | Archive the paused Hengo modules (goals, tasks, habits, today, learning) from this repo | Phase 5 |
| D4 | Archive the AI Money Coach (paid API) | Phase 5 |
| D5 | When to retire legacy stores (archive or pause, never delete without separate approval) | Phase 7 |

Record each decision with date and reason in the owner's decisions log.

---

## 4. The whole flow

```mermaid
flowchart TD
  P0[P0 Freeze and verify<br/>read-only checks, stop duplicate jobs] --> G0{Exit check}
  G0 -->|pass| P1[P1 Back up every store]
  P1 --> G1{Restore test OK?}
  G1 -->|yes| D1{{Gate D1: choose database}}
  D1 --> P2[P2 Re-sync and reconcile]
  P2 --> G2{Counts and sums match?}
  G2 -->|no| P2
  G2 -->|yes| P3[P3 Harden Luyra]
  P3 --> P4[P4 Cutover: Luyra is the only writer]
  P4 --> G4{7 quiet days?}
  G4 -->|no, problem| RB[Rollback, see section 6]
  G4 -->|yes| P5[P5 Simplify features]
  P5 --> P6[P6 Mobile-first UI]
  P6 --> P7[P7 Retire legacy and fix docs]
```

### P0: Freeze and verify (read-only)

Purpose: know exactly what is running before touching anything.

1. List every Vercel project that serves finance (Luyra, H-Space, legacy Money
   Flow). For each project, record:
   - domain
   - production branch
   - root directory
   - whether `CRON_SECRET` is set
   - the cron list from its `vercel.json`
2. Confirm which source the Luyra Vercel project builds. It could be this repo
   or the old `apps/luyra` folder in the h-space monorepo.
3. Confirm the Telegram bot's webhook target (`getWebhookInfo`). Only one app
   should receive it.
4. Choose one cron owner for the transition. Until cutover, that is the
   deployment attached to the newest data (H-Space).
5. Turn the other deployments' crons off by removing `CRON_SECRET` from them.
   The routes then fail closed with 503. Do not delete the routes.

**Exit check:** a table of projects, crons and domains exists. Exactly one
deployment answers finance crons with 200. No duplicate Telegram message
arrives for 48 hours.

### P1: Back up every store

1. `pg_dump --format=custom` of each finance store: the Supabase `luyra`
   schema, the Supabase `public` schema, the H-Space Neon DB and the old Neon DB.
2. On Neon, also create a branch named after the timestamp. On Supabase, note
   the PITR timestamp if the plan has one.
3. Store the dumps encrypted, outside any git repository and outside the notes
   vault.
4. Restore each dump into a scratch database and compare row counts per table.

**Exit check:** every store has a dump that restores cleanly, and the
per-table row counts match.

### P2: Re-sync and reconcile (Gate D1 decided)

```mermaid
sequenceDiagram
  participant Owner
  participant H as H-Space (current writer)
  participant Src as Source DB (newest data)
  participant Dst as Target DB
  Owner->>H: Enable finance read-only mode (writes return 503)
  Owner->>Src: Reconcile script, record "before" snapshot
  Owner->>Dst: Copy finance tables (single transaction per table)
  Owner->>Dst: Reconcile script, compare with "before"
  alt everything matches
    Owner->>Owner: Record result in decisions log
  else mismatch
    Owner->>Dst: Roll back the copy, investigate, repeat
  end
```

1. Freeze writes: H-Space `/finance` goes read-only (or its database variable
   is unset, so writes fail closed). No crons run.
2. Run the reconcile script on the source. It is read-only and prints
   aggregates only:
   - per user × month × currency × type: row count, `sum(amount_krw)`,
     `sum(amount_usd)`
   - per table: row count and an ordered checksum
3. Copy the source into the target. Map users by id only, never by email.
   Users that cannot be mapped stop the copy.
4. Run the reconcile script on the target and compare.
5. Explain every known historical difference before continuing. Known items
   to check are an old row difference from the August copy and an unusually
   large month of USD entries.

**Exit check:** all aggregates and checksums match, or each difference has a
written explanation.

### P3: Harden Luyra

1. Every finance write checks that each referenced record belongs to the
   signed-in user before saving. That covers categories, payment methods and
   savings goals, the same guard H-Space uses. Add tests for foreign ids.
2. Database constraints back this up: composite `(id, user_id)` foreign keys.
3. Split database roles. An owner role runs migrations; the runtime role can
   only select, insert, update and delete.
4. One shared cron-authorization helper for every cron route.
5. Report sends claim their "sent" marker atomically, so two overlapping runs
   cannot both send.
6. Lint, tests and build pass.

**Exit check:** foreign ids are rejected on every write route. The runtime
role cannot `DROP` or `TRUNCATE`. CI is green.

### P4: Cutover

```mermaid
sequenceDiagram
  participant Owner
  participant L as Luyra
  participant H as H-Space
  participant DB as Finance DB (target)
  Owner->>L: Point DATABASE_URL at the target (if changed), deploy
  Owner->>L: Set CRON_SECRET (Luyra becomes the only cron owner)
  Owner->>H: Remove CRON_SECRET and finance write access
  Owner->>H: Replace /finance with summary card and link
  L->>DB: Normal use for 7 days
  Owner->>DB: Reconcile daily: other stores' latest timestamps unchanged
```

**Exit check:** for 7 days, only the target store gets new rows. The H-Space
summary matches Luyra's Home figures.

### P5: Simplify (Gates D2–D4)

- Remove the AI Money Coach and its environment variables.
- Merge the two daily reminders into one evening check-in.
- Build one alert pipeline with a per-user, per-day dedupe key across
  channels.
- Merge Analytics and Review into one Insights screen.
- Tag the repo, then remove the paused Hengo modules. Git history keeps them.

**Exit check:** five or fewer scheduled jobs. No paid AI keys in use. Each
notification type is sent at most once per user per day.

### P6: Mobile-first UI

Bottom bar, five slots, with Add in the centre:

| Slot | Screen | Contains |
| --- | --- | --- |
| Home | Overview | Left to spend this month, one "needs attention" item, recent entries |
| Activity | Transactions | Grouped by day, filters, bulk actions |
| ＋ | Add sheet | Amount pad (KRW/USD), category chips, templates |
| Plan | Budgets, Savings, Subscriptions & Recurring | Next-month plan lives in Budgets |
| More | Insights, Settings, Export, Notifications | |

Bring over the H-Space Finance improvements:
- stricter subscription detection
- same-days month comparison
- savings-rate guard
- row layout that fits 320 px
- their tests

**Exit check:** every screen is usable at 320 px with no truncated amounts.
Lighthouse mobile accessibility is 95 or higher.

### P7: Retire legacy and fix docs (Gate D5)

- Archive (read-only or paused, **not deleted**) the stores that are no
  longer used, and the old `apps/luyra` folder in the h-space monorepo.
- Point the legacy Money Flow domain at Luyra, or take it down.
- Update every document that still names the old store.

---

## 5. Scheduled job ownership

| Job | Today | Target owner | Idempotency |
| --- | --- | --- | --- |
| recurring | Luyra and H-Space (and legacy Money Flow) | Luyra | Unique `(recurring_id, date)` + `ON CONFLICT DO NOTHING`; `next_date` compare-and-set |
| budget alerts (Telegram) | Luyra and H-Space | Luyra, merged into one alert job | Stored alert level per budget per month |
| budget alerts (push) | Luyra | Luyra, merged into the same job | Same dedupe key as above |
| spending spike | Luyra and H-Space | Luyra, opt-in | Per-user, per-day sent marker |
| daily reminder + daily log reminder | Luyra and H-Space | Luyra, one job | Per-user, per-day sent marker |
| weekly summary | Luyra and H-Space | Luyra | Atomic claim of the week marker |
| monthly report | Luyra and H-Space | Luyra | Atomic claim of the month marker |

---

## 6. Backup, reconciliation and rollback rules

- No write phase starts without a fresh, restore-tested backup of every
  affected store.
- The reconcile script is read-only and prints aggregates only, never
  descriptions, notes or emails. Run it before a copy, right after it, and
  24 hours after cutover.
- Until P4's seven quiet days are over, the old store stays untouched. Rollback
  means:
  1. Point the database variable back.
  2. Move `CRON_SECRET` back to the old owner.
  3. Replay any rows written to the target after cutover, exported with the
     reconcile tooling.
- Never delete, drop or pause a store based on its name alone. Check what
  connects to it first.
