// Read-only: dump the live product catalog (name, category, status, stock, variants)
// so we can reconcile against the supplier catalog. Usage: cd frontstore && bun run scripts/dump-products.ts
import { SQL } from "bun";

const url = process.env.SUPABASE_DB_URL;
if (!url) { console.error("SUPABASE_DB_URL not set (frontstore/.env)"); process.exit(1); }

const db = new SQL(url);
const rows = await db.unsafe(
  `select p.name, c.name as category, p.status, p.out_of_stock, p.sale, p.badge,
          p.coa_url is not null as has_coa, p.variants, p.sort_order
   from products p left join categories c on c.id = p.category_id
   order by p.sort_order, p.name`
);
await db.end();

let n = 0;
for (const r of rows as any[]) {
  n++;
  const variants = Array.isArray(r.variants)
    ? r.variants.map((v: any) => `${v.label}=$${v.price}`).join(", ")
    : JSON.stringify(r.variants);
  const flags = [
    r.status === "draft" ? "DRAFT" : null,
    r.out_of_stock ? "OOS" : null,
    r.sale ? "SALE" : null,
    r.badge ? `badge:${r.badge}` : null,
    r.has_coa ? "COA" : null,
  ].filter(Boolean).join(" ");
  console.log(`${String(n).padStart(3)}. [${r.category ?? "?"}] ${r.name}  {${variants}}${flags ? "  <" + flags + ">" : ""}`);
}
console.log(`\nTotal products: ${rows.length}`);
