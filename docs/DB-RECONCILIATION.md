# Database reconciliation (dry run)

Status: **read-only analysis done; no data moved.** Production migration,
cutover and connection changes need separate approval.

Figures (row counts, monthly totals) are personal financial information and
live in the private notes, not in this public repo.

## Stores

| Store | Role today |
| --- | --- |
| H-Space Neon database `luyra` | **Live**, written by H-Space `/finance` (`FINANCE_DATABASE_URL`). Most entries since late November were made here |
| Supabase project, schema `luyra` | **Live**, written by luyra-web production since 2026-11-25 (PR #44, after Neon's free-plan compute ran out), connecting as `luyra_app` through the pooler |
| Neon project `luyra` | Older snapshot |
| Supabase `public` schema (money-flow) | Archived legacy app |

Both live stores take writes, so they drift apart again unless one is
retired. Entries made in luyra-web go to Supabase; entries made in H-Space
`/finance` go to Neon. On 2026-12-15 the owner had the transactions that
existed only in Neon appended to Supabase (append-only, verified equal
afterwards). That is a one-time catch-up, not a sync.

## Method

`scripts/reconcile/dry-run.mjs` connects to two stores with connection strings
from the environment, opens `begin transaction read only`, and ends with
`rollback`. It prints only:

- row counts per finance table;
- id-level comparison per table — counts of ids that are identical, changed
  (same id, different content fingerprint), only in source, only in target.
  Fingerprints are md5 digests computed inside the database; ids and digests
  are never printed;
- per-month totals per currency and type (entries, won, USD) — mismatches only;
- data-quality counts: duplicate groups, cross-user category / payment-method
  references, missing categories, USD rows without original amount or rate,
  fractional won, unknown currencies, duplicate recurring occurrences.

For stores without a direct connection string (Supabase), the same digests
were computed per month through the Supabase SQL tool: `md5` of the sorted ids,
and of ids + content fingerprints.

## Findings (2026-12-15)

1. **Both snapshots are clean prefixes of live.** Every transaction in the
   Supabase `luyra` copy and in the Neon `luyra` copy exists in live with
   identical content. Nothing was edited or deleted in place after copying.
2. The Supabase copy equals live as of its last copy (mid-November); the Neon
   `luyra` copy equals live as of early November. The earlier "November
   matches neither" note was timing, not divergence.
3. Categories, payment methods, budgets, savings goals and contributions are
   identical between the Neon stores. Recurring rules and templates: none.
4. Exchange-rate history differs (rates are fetched per store); it does not
   affect stored transactions, which keep their own rate.
5. Data quality is the same in both stores: no cross-user references, no USD
   row without its original amount or rate, no fractional won. Two groups of
   look-alike duplicate transactions exist in all copies (same day, amount,
   description) — they predate any copy and need a human decision; possibly
   genuine repeat purchases.

## Proposed migration (needs approval)

Append-only, because nothing diverged:

1. Freeze writes in H-Space finance (or note the cut-off time).
2. Re-run the dry run to confirm "only in source" is still the only difference.
3. Copy rows created after the target's last `created_at` for transactions and
   any changed lookup rows, in one transaction, inside a database branch first.
4. Re-run the dry run; expect zero differences.
5. Point luyra-web at the chosen store; keep the old store read-only for the
   rollback window (see RESTART-PLAN.md).

Which store becomes the single production database is still open.

## Rollback

Nothing has been changed, so there is nothing to roll back today. For the
future migration: it is append-only into a branch; rollback = discard the
branch, or delete the appended ids recorded by the copy step.
