#!/usr/bin/env node
// Luyra database reconciliation — DRY RUN, READ ONLY.
//
// Compares two Luyra finance stores (e.g. the live H-Space Neon database and
// the Supabase `luyra` schema) and prints AGGREGATES ONLY: counts, per-month
// totals per currency, and id-level difference COUNTS. It never prints a
// transaction, description, amount of a single row, id, email or connection
// string, and it never writes: each connection runs inside
// `begin transaction read only` and ends with `rollback`.
//
// Usage (connection strings come from the environment, never arguments):
//   SOURCE_DATABASE_URL=... TARGET_DATABASE_URL=... \
//   SOURCE_SCHEMA=public TARGET_SCHEMA=luyra \
//   node scripts/reconcile/dry-run.mjs [--since 2026-01-01] [--json]
//
// Output is safe to paste into a private note. Keep it out of public repos
// anyway: monthly totals are still personal financial information.

import pg from "pg";

const args = process.argv.slice(2);
const since = args.includes("--since") ? args[args.indexOf("--since") + 1] : "2000-01-01";
const asJson = args.includes("--json");
if (!/^\d{4}-\d{2}-\d{2}$/.test(since)) fail("--since must be YYYY-MM-DD");

const STORES = [
  { name: "source", url: process.env.SOURCE_DATABASE_URL, schema: process.env.SOURCE_SCHEMA || "public" },
  { name: "target", url: process.env.TARGET_DATABASE_URL, schema: process.env.TARGET_SCHEMA || "public" },
];
for (const store of STORES) {
  if (!store.url) fail(`${store.name.toUpperCase()}_DATABASE_URL is not set`);
  if (!/^[a-z_][a-z0-9_]*$/.test(store.schema)) fail(`${store.name} schema name is invalid`);
}

function fail(message) {
  console.error(`reconcile: ${message}`);
  process.exit(2);
}

// Tables compared by id + a content fingerprint. The fingerprint is an md5
// of the columns that matter, computed in the database; only the digests
// leave it, and only counts are printed.
const ID_TABLES = {
  finance_transactions: `md5(concat_ws('|', user_id, date, type, category_id, description, round(amount_krw, 0), currency,
    round(amount_usd, 2), exchange_rate, payment_method_id, note, recurring_id))`,
  finance_categories: `md5(concat_ws('|', user_id, lower(name), type))`,
  finance_payment_methods: `md5(concat_ws('|', user_id, lower(name)))`,
  finance_budgets: `md5(concat_ws('|', user_id, category_id, round(amount_krw, 0)))`,
  finance_savings_goals: `md5(concat_ws('|', user_id, name, round(target_usd, 2), round(current_usd, 2)))`,
  finance_savings_contributions: `md5(concat_ws('|', goal_id, user_id, round(amount_usd, 2), contribution_month))`,
  finance_recurring_transactions: `md5(concat_ws('|', user_id, type, round(amount_krw, 0), frequency, next_date, is_active))`,
  finance_transaction_templates: `md5(concat_ws('|', user_id, type, description, round(amount_krw, 0), category_id))`,
  finance_exchange_rates: `md5(concat_ws('|', fetched_at, rate))`,
};

async function withStore(store, fn) {
  const client = new pg.Client({ connectionString: store.url, ssl: { rejectUnauthorized: true } });
  await client.connect();
  try {
    await client.query("begin transaction read only");
    await client.query(`set local search_path = ${store.schema}`);
    return await fn(async (text, params = []) => (await client.query(text, params)).rows);
  } finally {
    await client.query("rollback").catch(() => {});
    await client.end();
  }
}

async function tableExists(q, table) {
  const rows = await q(`select to_regclass($1) is not null as ok`, [table]);
  return rows[0].ok;
}

async function collect(store) {
  return withStore(store, async (q) => {
    const out = { tables: {}, fingerprints: {}, monthly: [], quality: {}, latest: {} };

    for (const [table, fingerprint] of Object.entries(ID_TABLES)) {
      if (!(await tableExists(q, table))) {
        out.tables[table] = null;
        continue;
      }
      try {
        const rows = await q(`select id::text as id, ${fingerprint} as fp from ${table}`);
        out.tables[table] = rows.length;
        out.fingerprints[table] = new Map(rows.map((row) => [row.id, row.fp]));
      } catch (error) {
        // Column drift between stores: count rows, skip fingerprints.
        out.tables[table] = (await q(`select count(*)::int as n from ${table}`))[0].n;
        out.quality[`${table}_fingerprint_error`] = error.code ?? "error";
      }
    }
    out.tables.users = (await q(`select count(*)::int as n from users`))[0].n;

    out.monthly = await q(
      `select to_char(date, 'YYYY-MM') as month, currency, type, count(*)::int as entries,
         round(sum(amount_krw), 0)::text as krw,
         round(sum(case when currency = 'USD' then amount_usd end), 2)::text as usd
       from finance_transactions where date >= $1 group by 1, 2, 3 order by 1, 2, 3`,
      [since]
    );

    const [latest] = await q(`select max(date)::text as latest_date, max(created_at)::text as latest_created,
      max(updated_at)::text as latest_updated from finance_transactions`);
    out.latest = latest;

    // Data quality — counts only.
    const quality = await q(`select
      (select count(*)::int from (
        select 1 from finance_transactions
        group by user_id, date, type, round(amount_krw, 0), coalesce(description, ''), coalesce(category_id::text, '')
        having count(*) > 1) d) as duplicate_groups,
      (select count(*)::int from finance_transactions t join finance_categories c on c.id = t.category_id
        where c.user_id <> t.user_id) as tx_foreign_category,
      (select count(*)::int from finance_transactions t join finance_payment_methods p on p.id = t.payment_method_id
        where p.user_id <> t.user_id) as tx_foreign_payment_method,
      (select count(*)::int from finance_transactions t left join finance_categories c on c.id = t.category_id
        where t.category_id is not null and c.id is null) as tx_missing_category,
      (select count(*)::int from finance_budgets b join finance_categories c on c.id = b.category_id
        where c.user_id <> b.user_id) as budget_foreign_category,
      (select count(*)::int from finance_transactions where currency = 'USD' and amount_usd is null) as usd_without_original,
      (select count(*)::int from finance_transactions where currency = 'USD' and (exchange_rate is null or exchange_rate <= 0)) as usd_without_rate,
      (select count(*)::int from finance_transactions where amount_krw <> round(amount_krw, 0)) as krw_with_fraction,
      (select count(*)::int from finance_transactions where currency not in ('KRW', 'USD')) as unknown_currency`);
    Object.assign(out.quality, quality[0]);

    if (await tableExists(q, "finance_transactions") && (await tableExists(q, "finance_recurring_transactions"))) {
      const [rec] = await q(`select count(*)::int as n from (
        select recurring_id, date from finance_transactions where recurring_id is not null
        group by 1, 2 having count(*) > 1) r`);
      out.quality.recurring_duplicate_occurrences = rec.n;
    }
    return out;
  });
}

function diffIds(a, b) {
  if (!a || !b) return null;
  let onlySource = 0;
  let onlyTarget = 0;
  let same = 0;
  let changed = 0;
  for (const [id, fp] of a) {
    if (!b.has(id)) onlySource += 1;
    else if (b.get(id) === fp) same += 1;
    else changed += 1;
  }
  for (const id of b.keys()) if (!a.has(id)) onlyTarget += 1;
  return { same, changed, onlySource, onlyTarget };
}

function monthlyDiff(source, target) {
  const key = (r) => `${r.month} ${r.currency} ${r.type}`;
  const s = new Map(source.map((r) => [key(r), r]));
  const t = new Map(target.map((r) => [key(r), r]));
  const keys = [...new Set([...s.keys(), ...t.keys()])].sort();
  return keys.map((k) => {
    const a = s.get(k);
    const b = t.get(k);
    const match = a && b && a.entries === b.entries && a.krw === b.krw && a.usd === b.usd;
    return { key: k, source: a ? `${a.entries} / ₩${a.krw}${a.usd ? ` / $${a.usd}` : ""}` : "—", target: b ? `${b.entries} / ₩${b.krw}${b.usd ? ` / $${b.usd}` : ""}` : "—", match: Boolean(match) };
  });
}

const [source, target] = await Promise.all(STORES.map(collect));

const report = {
  generatedAt: new Date().toISOString(),
  readOnly: true,
  since,
  schemas: { source: STORES[0].schema, target: STORES[1].schema },
  rowCounts: Object.fromEntries(
    Object.keys({ ...source.tables, ...target.tables }).map((t) => [t, { source: source.tables[t], target: target.tables[t] }])
  ),
  idComparison: Object.fromEntries(Object.keys(ID_TABLES).map((t) => [t, diffIds(source.fingerprints[t], target.fingerprints[t])])),
  latest: { source: source.latest, target: target.latest },
  quality: { source: source.quality, target: target.quality },
  monthly: monthlyDiff(source.monthly, target.monthly),
};

if (asJson) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`Luyra reconciliation dry run (read only) — ${report.generatedAt}`);
  console.log(`schemas: source=${report.schemas.source} target=${report.schemas.target}; monthly since ${since}\n`);
  console.log("Row counts");
  for (const [t, v] of Object.entries(report.rowCounts)) console.log(`  ${t.padEnd(32)} source ${String(v.source ?? "n/a").padStart(6)}  target ${String(v.target ?? "n/a").padStart(6)}`);
  console.log("\nId comparison (same / changed / only source / only target)");
  for (const [t, v] of Object.entries(report.idComparison)) console.log(`  ${t.padEnd(32)} ${v ? `${v.same} / ${v.changed} / ${v.onlySource} / ${v.onlyTarget}` : "n/a"}`);
  console.log("\nLatest activity");
  console.log(`  source ${JSON.stringify(report.latest.source)}`);
  console.log(`  target ${JSON.stringify(report.latest.target)}`);
  console.log("\nData quality (counts)");
  console.log(`  source ${JSON.stringify(report.quality.source)}`);
  console.log(`  target ${JSON.stringify(report.quality.target)}`);
  console.log("\nMonthly totals (entries / KRW / USD) — mismatches only");
  const mismatches = report.monthly.filter((m) => !m.match);
  if (mismatches.length === 0) console.log("  none");
  for (const m of mismatches) console.log(`  ${m.key.padEnd(22)} source ${m.source.padEnd(30)} target ${m.target}`);
  console.log(`\n${report.monthly.length - mismatches.length} of ${report.monthly.length} month/currency/type buckets match.`);
}
