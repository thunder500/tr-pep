// Adds research_purpose + ruo_acknowledged to orders, capturing the customer's
// Research-Use-Only acknowledgment and stated research purpose at checkout (proof
// for compliance / merchant underwriting). Idempotent.
// Usage: cd frontstore && bun run scripts/apply-checkout-compliance.ts
import { SQL } from "bun";

const url = process.env.SUPABASE_DB_URL;
if (!url) { console.error("SUPABASE_DB_URL not set (frontstore/.env)"); process.exit(1); }

const db = new SQL(url);
await db.unsafe(`alter table orders add column if not exists research_purpose text`);
await db.unsafe(`alter table orders add column if not exists ruo_acknowledged boolean not null default false`);

const cols = await db.unsafe(
  `select column_name from information_schema.columns
   where table_schema='public' and table_name='orders'
     and column_name in ('research_purpose','ruo_acknowledged')`
);
await db.end();

console.log(`orders compliance columns present: ${(cols as any[]).map((c) => c.column_name).join(", ")}`);
if (cols.length < 2) { console.error("Verification failed."); process.exit(1); }
console.log("All checks passed.");
