# Feature matrix

Where each finance feature lives, which implementation is best, and what
happens to it in Luyra v2. Sources compared (read-only):

- **LW** — this repo, `luyra-web`
- **HW** — H-Space `apps/web` finance (newest finance work)
- **HL** — H-Space `apps/luyra` (an identical copy of LW; nothing to port)
- **HA** — `h-space-api` `hub-api` finance module (Spring/JPA sandbox)
- **MF** — `money-flow` (archived Next.js app, legacy `public` schema)
- **MFA** — `money-flow-api` (empty skeleton)

Action: **Keep** as is · **Merge** two implementations · **Improve** in place ·
**Remove** · **Defer** to a later phase.
Status: ✅ done on `feature/luyra-v2-standalone` · ⏳ proposed · ⛔ needs approval.

## P0

| Feature | Where | Best | Action | Status | Acceptance |
| --- | --- | --- | --- | --- | --- |
| Auth (Supabase, reset, security page) | LW, HL | LW | Keep | ✅ | Unauthenticated `/finance/*` redirects to `/login`; API returns 401 |
| Account isolation | LW, HW, HA (composite FKs) | HW guard + HA FKs | Merge | ✅ guard / ⏳ FKs | Foreign category/payment-method id → 422 on every write (`finance-write-ownership.test.ts`) |
| Home / dashboard | LW, HW | HW display rules on LW | Merge | ✅ | One defined hero number; savings rate "too early" before day 7; budget headline by total |
| Add transaction | LW (sheet + templates + amount keypad), HW, MF | LW | Improve | ✅ | Center Add button on mobile; recent categories first, most-used payment method preselected, today by default; duplicate submit dropped (`submit-lock.test.ts`, `entry-hints.test.ts`) |
| History, daily groups + totals | LW, HW | LW (already grouped) | Keep | ✅ | Each day shows income/expense totals |
| Edit / delete, bulk actions | LW, HW | LW | Keep | ✅ | Bulk recategorize checks ownership and type |
| Categories, payment methods | LW, HW, MF | LW | Keep | ✅ | Case-insensitive unique names per user |
| KRW / USD | LW, HW, MF | LW (per-entry rate) | Improve | ✅ | USD keeps original amount + day rate; won = round(usd × rate) on server |
| Monthly budgets | LW, HW, HA | LW | Keep | ✅ | Budget upsert rejects foreign category |
| Search / filters | LW, HW | LW | Keep | ✅ | Date, category, currency, type filters |
| Export (CSV/JSON, print) | LW | LW | Keep | ✅ | Export downloads only the signed-in user's rows |

## P1

| Feature | Where | Best | Action | Status | Acceptance |
| --- | --- | --- | --- | --- | --- |
| Savings goals + contributions | LW, HW, MF | LW | Improve | ✅ | Contribution + goal total in one DB transaction, Seoul month |
| Recurring rules | LW, HW | LW (unique `(recurring_id, date)`) | Keep | ✅ | Re-running a day never duplicates an occurrence |
| Subscriptions | LW, HW | HW detection | Merge | ✅ | ≥3 payments, steady gap, amounts within 15%; irregular → "Possible recurring", not counted |
| Reports (analytics + monthly review) | LW | LW | Merge (one Reports section) | ✅ nav / ⏳ single page | Reports tab lights for Trends, Monthly review, Subscriptions |
| Exchange rates | LW, HW | LW | Keep | ✅ | Fallback rate flagged; past entries never re-rated |
| Templates | LW, HW | LW | Merge into quick add | ✅ | Templates shown above the amount in the Add sheet |
| 50/30/20 health | LW | LW | Move to Budget | ✅ | Shown under Budget, removed from Home |
| Next-month planning | LW | LW | Show on Budget (also kept in Monthly review) | ✅ | Plan applies only categories from the computed plan; nothing changes until confirmed |

## P2

| Feature | Where | Best | Action | Status | Acceptance |
| --- | --- | --- | --- | --- | --- |
| Telegram reports/alerts | LW | LW | Keep, Defer changes | — | One owner deployment for crons |
| Web Push budget alerts | LW | LW | Improve | ✅ | Seoul month, shared cron auth |
| Email reports | LW | LW | Keep | ⏳ atomic sent-markers | No double send on overlapping runs |
| H-Space summary | — | new | New | ✅ built / ⛔ deploy | See HSPACE-SUMMARY-CONTRACT.md |
| MCP tools | HW (`lib/mcp`) | HW | Defer | — | Read-only, after cutover |

## Removed

| Item | Where | Reason | Status |
| --- | --- | --- | --- |
| Goals, tasks, habits, Today, learning, vocab/flashcards | LW | Owned by H-Space; paused since the restart | ✅ removed from source; tables kept |
| AI Money Coach (`@anthropic-ai/sdk`) | LW | No paid AI APIs | ✅ |
| `@neondatabase/serverless` | LW | Unused (only in a comment) | ✅ |
| "More" sheet navigation | LW | Replaced by 4 destinations + section tabs | ✅ |
| `apps/luyra` copy | HL | Duplicate of LW | ⛔ H-Space repo, not touched |
| money-flow app / api | MF, MFA | Archived / empty | ⛔ not touched |

## Dependencies

No new runtime dependency was added. Removed: `@anthropic-ai/sdk`,
`@neondatabase/serverless`. Playwright is not installed; adding it for
viewport tests is proposed (dev-only) but not done.
