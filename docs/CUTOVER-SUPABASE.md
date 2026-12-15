# Cutover: Supabase becomes the only finance store

Decision D1, made 2026-12-15 by the owner: **Supabase (schema `luyra`) is the
single finance database.** H-Space stops writing finance data and shows
Luyra's monthly summary instead. The H-Space Neon `luyra` database is retired
later (D5), archived and never deleted without separate approval.

Status: **plan only.** No step below has been run. Each step that writes to a
database, changes an environment variable or deploys needs the owner's
approval at the time it is run.

Why Supabase:

- Luyra production already reads and writes it (since PR #44, 2026-11-25), so
  Luyra needs no connection change and no redeploy for the switch.
- Login (Supabase Auth) already lives on Supabase.
- Only one writer has to stop, H-Space `/finance`, which the restart plan
  already replaces with a summary card.

Drift on 2026-12-15: after the morning's catch-up copy, Neon had no finance
rows newer than those already in Supabase. Figures are kept in the private
notes.

## Steps

```mermaid
flowchart TD
  A[1. Back up both stores] --> B[2. Freeze H-Space finance writes]
  B --> C[3. Final compare Neon vs Supabase]
  C -->|Neon-only rows| D[4. Append-only catch-up copy]
  C -->|no difference| E
  D --> E[5. Verify: digests equal]
  E --> F[6. H-Space shows Luyra summary]
  F --> G[7. Luyra is the only cron owner]
  G --> H[8. Watch 7 days]
  H --> I[9. Archive Neon, D5]
  C -->|same id, different content| X[Stop: owner decides row by row]
```

1. **Back up both stores.** `pg_dump` of Neon database `luyra` and of the
   Supabase `luyra` schema, stored privately (never in a repo). Restore each
   dump into a scratch database once to prove it works.
2. **Freeze H-Space finance writes.** In H-Space, make `/finance` read-only or
   remove its write access to `FINANCE_DATABASE_URL`, so new entries can only
   go to Luyra. This is a change in the H-Space repo and its deployment, so it
   is approved and done there.
3. **Final compare.** Run `scripts/reconcile/dry-run.mjs` (read-only, prints
   aggregates only) with Neon as source and Supabase as target, for every
   finance table of every user. Without a direct Supabase connection string,
   compute the same per-table digests with the Supabase SQL tool, as in
   `DB-RECONCILIATION.md`.
4. **Catch-up copy, only if step 3 finds Neon-only rows.** Insert them into
   Supabase in one transaction per table with `ON CONFLICT (id) DO NOTHING`.
   Never update or delete existing Supabase rows. Rows with the same id but
   different content stop the copy; the owner decides each one.
5. **Verify.** Re-run step 3. Every table's row count and content digest must
   match for the rows Neon holds. Supabase may hold more (entries made in
   Luyra).
6. **H-Space summary.** Generate a token (`openssl rand -base64 32`), put its
   SHA-256 hash in Luyra's `LUYRA_SUMMARY_TOKENS` on Vercel and the raw token
   in H-Space. H-Space `/finance` becomes a card from
   `GET /api/v1/finance/summary` with a link to Luyra. See
   `HSPACE-SUMMARY-CONTRACT.md`.
7. **Cron ownership.** Luyra keeps `CRON_SECRET` and is the only app running
   finance crons (reports, budget alerts, recurring entries). Remove finance
   crons and their secret from H-Space.
8. **Watch for 7 days.** Daily, read-only: Neon's newest finance timestamps
   must not change, and the H-Space card must match Luyra's Home figures.
9. **Retire Neon (gate D5).** Keep the step 1 dump. Archive or pause the Neon
   database; deleting it needs separate approval.

## Rollback

| Failure | Undo |
| --- | --- |
| Catch-up copy wrong | Delete exactly the ids inserted in step 4 (the list is saved before inserting); Supabase returns to its step 1 state |
| H-Space card broken | Show a plain link to Luyra; no data is at risk |
| Supabase unusable | Restore the step 1 dump; for a longer outage, point Luyra at Neon after copying back the Supabase-only rows (same append-only method, reversed) |

## Check before step 2

- **User ids (checked 2026-12-15, read-only).** Luyra keys finance rows by
  the signed-in user id and mirrors it into `luyra.users` on first sign-in.
  The finance rows and the mirrored user share one id, and no user row exists
  for the id seen earlier in a different Supabase Auth project, so Luyra has
  never signed in under that other id. Still worth one look: sign in and
  check that Home shows your history.
- **Exchange rates** are fetched separately in each store and are not copied;
  stored transactions keep their own rate, so totals are unaffected.
