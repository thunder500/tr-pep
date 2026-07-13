// One-off: pull supplier (Profound Aminos, same source) batch COAs, host them on
// our own Supabase `coa` bucket, and set each product's coa_url. Idempotent
// (upsert). Run: cd frontstore && bun run scripts/import-coas.ts
import { SQL } from "bun";
import { createClient } from "@supabase/supabase-js";

const url = process.env.VITE_SUPABASE_URL!;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const dbUrl = process.env.SUPABASE_DB_URL!;
if (!url || !serviceKey || !dbUrl) {
  console.error("Missing VITE_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY / SUPABASE_DB_URL");
  process.exit(1);
}

const supabase = createClient(url, serviceKey);
const db = new SQL(dbUrl);

// slug -> source COA file (direct PDF/PNG from the supplier's test-results page).
const FILES: Record<string, string> = {
  "aod-9604": "https://profoundaminos.com/wp-content/uploads/2025/03/AOD-Lavender-Cap.pdf",
  "ara-290": "https://profoundaminos.com/wp-content/uploads/2025/05/ARA-290-10mg-COA-4.25.pdf",
  cagrilintide: "https://profoundaminos.com/wp-content/uploads/2025/11/SPL-2215.pdf",
  dsip: "https://profoundaminos.com/wp-content/uploads/2026/06/Prof2606260074.pdf",
  epithalon: "https://profoundaminos.com/wp-content/uploads/2026/05/Prof2605200036.pdf",
  "igf-1-lr3": "https://profoundaminos.com/wp-content/uploads/2025/09/IGF-1LRF-1-Jano.png",
  kisspeptin: "https://profoundaminos.com/wp-content/uploads/2025/05/Kisspeptin-10mg-COA-4.25.pdf",
  "melanotan-1": "https://profoundaminos.com/wp-content/uploads/2025/05/MT1-COA-4.25.pdf",
  "melanotan-2": "https://profoundaminos.com/wp-content/uploads/2025/05/MT2-COA-4.25.pdf",
  oxytocin: "https://profoundaminos.com/wp-content/uploads/2026/06/COA_Oxytocin_5mg_quant_2025-05-02-2.pdf",
  "pt-141": "https://profoundaminos.com/wp-content/uploads/2026/06/zyntro-pt141-6.26.pdf",
  sermorelin: "https://profoundaminos.com/wp-content/uploads/2026/06/Prof2605250004.pdf",
  "snap-8": "https://profoundaminos.com/wp-content/uploads/2025/05/SNAP-8-COA-4.25.pdf",
  "ss-31": "https://profoundaminos.com/wp-content/uploads/2025/05/SS-31-COA-4.25.pdf",
  "tb-500-bpc-157-10mg": "https://profoundaminos.com/wp-content/uploads/2025/05/BCP-157-TB500-10mg-COA-4.25.pdf",
  vip: "https://profoundaminos.com/wp-content/uploads/2026/02/VIP-COA-PMP.pdf",
};

// No downloadable file (lab portal page only) -> link directly.
const DIRECT: Record<string, string> = {
  "thymosin-alpha-1": "https://janoshik.com/tests/113650-Thymosin_Alpha1_10mg_5JLD3I5P87W6",
};

const ok: string[] = [];
const failed: string[] = [];

for (const [slug, src] of Object.entries(FILES)) {
  try {
    const ext = src.toLowerCase().endsWith(".png") ? "png" : "pdf";
    const contentType = ext === "png" ? "image/png" : "application/pdf";
    const res = await fetch(src, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (!res.ok) throw new Error(`fetch ${res.status}`);
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.byteLength < 1000) throw new Error(`too small (${buf.byteLength}B)`);
    const path = `${slug}.${ext}`;
    const up = await supabase.storage.from("coa").upload(path, buf, { contentType, upsert: true });
    if (up.error) throw up.error;
    const publicUrl = supabase.storage.from("coa").getPublicUrl(path).data.publicUrl;
    await db.unsafe(`update products set coa_url = $1 where slug = $2`, [publicUrl, slug]);
    ok.push(`${slug} (${Math.round(buf.byteLength / 1024)}KB)`);
    console.log("OK", slug, "->", publicUrl);
  } catch (e) {
    failed.push(`${slug}: ${(e as Error).message}`);
    console.log("FAIL", slug, (e as Error).message);
  }
}

for (const [slug, link] of Object.entries(DIRECT)) {
  await db.unsafe(`update products set coa_url = $1 where slug = $2`, [link, slug]);
  ok.push(`${slug} (external link)`);
  console.log("OK", slug, "-> (direct)", link);
}

console.log("\n=== DONE ===");
console.log("succeeded:", ok.length, "\n  " + ok.join("\n  "));
if (failed.length) console.log("failed:", failed.length, "\n  " + failed.join("\n  "));
await db.end();
process.exit(0);
