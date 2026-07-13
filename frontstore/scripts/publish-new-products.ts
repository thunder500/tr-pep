// Publishes the 14 catalog products added by apply-inventory-reconcile.ts
// (flips status draft -> published) after the owner approved the modeled prices.
// Idempotent. Usage: cd frontstore && bun run scripts/publish-new-products.ts
import { SQL } from "bun";

const url = process.env.SUPABASE_DB_URL;
if (!url) { console.error("SUPABASE_DB_URL not set (frontstore/.env)"); process.exit(1); }

const SLUGS = [
  "bpc-157", "b12", "bpc-157-ghk-cu-kpv", "mgf", "peg-mgf", "hcg", "glutathione",
  "hgh", "igf-1-lr3", "kpv", "ll-37", "l-carnitine", "lemon-bottle", "acetic-acid-1",
];

const db = new SQL(url);
let published = 0;
const missing: string[] = [];
for (const s of SLUGS) {
  const r = await db.unsafe(`update products set status='published' where slug=$1 returning slug`, [s]);
  if (r.length) published += r.length; else missing.push(s);
}

const live = await db.unsafe(`select count(*)::int as n from products where status='published'`);
const drafts = await db.unsafe(`select name from products where status='draft' order by name`);
await db.end();

console.log(`Publish complete.`);
console.log(`  set published this run: ${published}/${SLUGS.length}`);
if (missing.length) console.log(`  slug not found: ${missing.join(", ")}`);
console.log(`  total published products: ${(live[0] as any).n}`);
console.log(`  remaining drafts: ${(drafts as any[]).map((d) => d.name).join(", ") || "none"}`);
