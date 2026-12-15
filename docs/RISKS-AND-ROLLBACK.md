# Risks and rollback — Luyra v2

## Code changes on `feature/luyra-v2-standalone`

All changes are local commits on one branch; nothing is pushed, merged or
deployed. **Rollback = do not merge**, or `git revert` the specific commit.
No commit changes the database schema or data.

| Change | Risk | Mitigation / rollback |
| --- | --- | --- |
| Ownership guard on writes | A legitimate write that used a shared category id would now get 422 | Reconciliation found 0 cross-user references in every store; revert the commit if needed |
| Category-type check on writes | Old clients posting income with an expense-only category get 422 | Same rule bulk recategorize already enforced; revert the commit if needed |
| Stricter subscriptions | Some items move to "Possible recurring" and drop out of the totals | Users can "Mark as subscription"; revert the commit if needed |
| Removed Hengo modules | Someone still used `/tasks` etc. | Routes redirect to `/finance`; H-Space owns these features; code in git history |
| New navigation | Users look for Savings/Settings in old places | Section tabs and the profile menu; nothing removed |
| Summary endpoint | Token leak gives read access to one account's monthly totals | Hash-only storage, per-account binding, rotate by editing the env var; disabled when unset |
| Seoul month in push alerts | One-off: alerts already sent under a UTC month key may repeat once on the 1st | Acceptable; status table is keyed by month |

## Known gaps (not fixed in this branch)

- Report sent-markers are written after delivery (check → send → mark), so two
  overlapping runs could double-send. Proposed: claim-then-send with release on
  failure.
- No server-side idempotency key on transaction create; the client lock covers
  double taps but not a retried request after a network timeout. Proposed: an
  `idempotency_key` column with a unique index per user (schema change).
- No composite `(id, user_id)` foreign keys; isolation relies on the service guard.
- RLS is enabled with no policies; the app role owns the tables. Proposed: a
  non-owner app role.
- Two alert pipelines (Telegram budget alerts and push budget alerts) still run
  separately at the same time of day.
- Transfers between own accounts are not modelled; a transfer must be entered
  as income/expense or left out.
- Summary endpoint has no rate limit or audit log yet.
- UI not verified in a browser at the target widths (see TEST-RESULTS.md).

## Production steps (each needs separate approval)

1. Back up every finance store and test a restore.
2. Choose the single database (D1). Done 2026-12-15: Supabase; steps in [CUTOVER-SUPABASE.md](./CUTOVER-SUPABASE.md).
3. Append the missing rows (dry run shows append-only is enough) in a branch,
   re-run `scripts/reconcile/dry-run.mjs`, expect zero differences.
4. Point luyra-web at it; make exactly one deployment own the crons.
5. Configure `LUYRA_SUMMARY_TOKENS`; build the H-Space card.
6. Keep old stores read-only for the agreed rollback window, then retire.

Rollback for 3–4: switch the connection back; the old stores were never
written to.
