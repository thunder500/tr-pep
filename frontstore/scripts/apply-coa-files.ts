// Adds products.coa_files: a jsonb array of { label, url } so a product can carry
// MULTIPLE Certificates of Analysis (per dosage / per test panel). coa_url is kept
// as the "primary" COA for the existing product-page button. Idempotent.
// Usage: cd frontstore && bun run scripts/apply-coa-files.ts
import { SQL } from "bun";

const url = process.env.SUPABASE_DB_URL;
if (!url) { console.error("SUPABASE_DB_URL not set (frontstore/.env)"); process.exit(1); }

const db = new SQL(url);
await db.unsafe(`alter table products add column if not exists coa_files jsonb not null default '[]'::jsonb`);

const col = await db.unsafe(
  `select column_name from information_schema.columns
   where table_schema='public' and table_name='products' and column_name='coa_files'`
);
await db.end();

console.log(`coa_files column present: ${col.length > 0}`);
if (col.length === 0) { console.error("Verification failed."); process.exit(1); }
console.log("All checks passed.");
