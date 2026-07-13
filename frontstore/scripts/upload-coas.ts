// Uploads every COA PDF from C:\NEW FOLDER\renamed_COAs to the Supabase `coa`
// storage bucket and populates products.coa_files (array of { label, url }) plus
// products.coa_url (primary = first file). Idempotent (upsert on storage + full
// array overwrite per product). Reports products still missing a COA.
// Usage: cd frontstore && bun run scripts/upload-coas.ts
import { SQL } from "bun";
import { createClient } from "@supabase/supabase-js";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const COA_DIR = "C:/NEW FOLDER/renamed_COAs";
const BUCKET = "coa";

const dbUrl = process.env.SUPABASE_DB_URL;
const sbUrl = process.env.VITE_SUPABASE_URL;
const svcKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!dbUrl || !sbUrl || !svcKey) {
  console.error("Need SUPABASE_DB_URL, VITE_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY in frontstore/.env");
  process.exit(1);
}

// filename -> product slug. Multiple files can map to one slug (multi-COA).
const MAP: Record<string, string> = {
  "5-Amino-1MQ_10mg_COA.pdf": "5-amino-1mq",
  "Bacteriostatic_Water_10mL_COA.pdf": "bac-water",
  "BPC-157_10mg_COA.pdf": "bpc-157",
  "CJC-1295_DAC_5mg_COA.pdf": "cjc-1295-with-dac-5mg",
  "CJC-1295_Ipamorelin_10mg_COA.pdf": "cjc-1295-ipamorelin",
  "CJC-1295_noDAC_10mg_COA.pdf": "cjc-1295-without-dac",
  "CJC-1295_noDAC_Ipamorelin_10mg_COA.pdf": "cjc-1295-ipamorelin",
  "GHK-Cu_50mg_COA.pdf": "ghk-cu",
  "GLOW_70mg_COA.pdf": "glow-protocol",
  "Glutathione_1500mg_COA.pdf": "glutathione",
  "Glutathione_600mg_COA.pdf": "glutathione",
  "Ipamorelin_10mg_COA.pdf": "ipamorelin",
  "KLOW_80mg_Blend_COA.pdf": "klow",
  "KPV_10mg_COA.pdf": "kpv",
  "MOTS-c_10mg_Full_Panel_COA.pdf": "mots-c",
  "MOTS-C_40mg_COA.pdf": "mots-c",
  "NAD_1000mg_COA.pdf": "nad",
  "NAD+_500mg_COA.pdf": "nad",
  "NAD+_500mg_COA_2.pdf": "nad",
  "Retatrutide_10mg_COA.pdf": "retatrutide",
  "Retatrutide_10mg_Heavy_Metals_COA.pdf": "retatrutide",
  "Retatrutide_10mg_Sterility_Screen_COA.pdf": "retatrutide",
  "Retatrutide_20mg_COA.pdf": "retatrutide",
  "Retatrutide_30mg_COA.pdf": "retatrutide",
  "Retatrutide_30mg_COA_2.pdf": "retatrutide",
  "Selank_10mg_COA.pdf": "selank",
  "Semaglutide_30mg_COA.pdf": "sema",
  "Semax_10mg_COA.pdf": "semax",
  "TB-500_10mg_COA.pdf": "tb-500",
  "TB-500_5mg_COA.pdf": "tb-500",
  "Tesamorelin_10mg_COA.pdf": "tesamorelin",
  "Tirzepatide_30mg_COA.pdf": "tirz",
  "Tirzepatide_60mg_COA.pdf": "tirz",
  "Wolverine_Blend_BPC157_TB500_10_10mg_COA.pdf": "tb-500-bpc-157-20mg",
};

// Human label for a COA link, derived from the filename.
function labelFor(fname: string): string {
  return fname
    .replace(/\.pdf$/i, "")
    .replace(/_/g, " ")
    .replace(/\s*\bCOA\b\s*/i, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const sb = createClient(sbUrl, svcKey, { auth: { persistSession: false } });

// 1. Upload each PDF; collect { slug -> [{label, url}] }.
const files = readdirSync(COA_DIR).filter((f) => f.toLowerCase().endsWith(".pdf"));
const bySlug: Record<string, { label: string; url: string }[]> = {};
let uploaded = 0;
const unmapped: string[] = [];

for (const fname of files) {
  const slug = MAP[fname];
  if (!slug) { unmapped.push(fname); continue; }
  const bytes = readFileSync(join(COA_DIR, fname));
  const path = `${slug}/${fname}`;
  const { error } = await sb.storage.from(BUCKET).upload(path, bytes, {
    contentType: "application/pdf",
    upsert: true,
  });
  if (error) { console.error(`upload failed for ${fname}: ${error.message}`); process.exit(1); }
  const publicUrl = sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  (bySlug[slug] ??= []).push({ label: labelFor(fname), url: publicUrl });
  uploaded++;
}

// 2. Write coa_files (all) + coa_url (primary) per product.
const db = new SQL(dbUrl);
let updated = 0;
const slugMissing: string[] = [];
for (const [slug, list] of Object.entries(bySlug)) {
  list.sort((a, b) => a.label.localeCompare(b.label));
  const res = await db.unsafe(
    `update products set coa_files = $2, coa_url = $3 where slug = $1 returning slug`,
    [slug, list, list[0].url]
  );
  if (res.length) updated++; else slugMissing.push(slug);
}

// 3. Report which PUBLISHED products still have no COA.
const missing = await db.unsafe(
  `select name from products
   where status = 'published' and (coa_files = '[]'::jsonb or coa_files is null)
   order by name`
);
const withCoa = await db.unsafe(
  `select count(*)::int as n from products where jsonb_array_length(coa_files) > 0`
);
await db.end();

console.log(`Uploaded ${uploaded}/${files.length} PDFs to bucket '${BUCKET}'.`);
if (unmapped.length) console.log(`  UNMAPPED files (skipped): ${unmapped.join(", ")}`);
console.log(`  products updated with COAs: ${updated}`);
if (slugMissing.length) console.log(`  slugs not found in DB: ${slugMissing.join(", ")}`);
console.log(`  products now carrying >=1 COA: ${(withCoa[0] as any).n}`);
console.log(`\nPUBLISHED products still MISSING a COA (${missing.length}):`);
console.log("  " + (missing as any[]).map((m) => m.name).join(", "));
