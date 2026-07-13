// Reconciles the live product catalog against the Tidetron master inventory:
//   (1) DELETE site products not in the catalog (all currently hidden drafts).
//   (2) ADD catalog products missing from the site, as hidden DRAFTS with
//       modeled retail prices (owner reviews the price sheet before publishing).
//   (3) UPDATE dose tiers on existing products to match the catalog's dose
//       options, and fix the Selank 10mg price (was $1, a data-entry bug).
// Idempotent; safe to re-run. Usage: cd frontstore && bun run scripts/apply-inventory-reconcile.ts
import { SQL } from "bun";

const url = process.env.SUPABASE_DB_URL;
if (!url) { console.error("SUPABASE_DB_URL not set (frontstore/.env)"); process.exit(1); }

const CAT = {
  compounds: "59fe5730-dbc6-49d0-baff-85cc9f8151a8",
  supplies: "1dddb8bd-7e5a-4a59-9466-1626eebe836d",
};

const RUO =
  "For Research Use Only (RUO). Not for human or veterinary use. A Certificate of Analysis is available for every lot shipped.";

// Peptide spec block with a product-specific extra row.
const pep = (form: string, extra: { label: string; value: string }[]) => [
  { label: "Purity", value: "≥99% (HPLC)" },
  { label: "Endotoxin", value: "<1.0 EU/mg" },
  { label: "Form", value: form },
  { label: "Solubility", value: "Sterile or bacteriostatic water" },
  { label: "Storage", value: "-20 °C, protect from light" },
  ...extra,
];

// ---------------------------------------------------------------------------
// (1) Products on the site that are NOT in the Tidetron catalog -> delete.
// All are hidden drafts today, so shoppers see no change.
// ---------------------------------------------------------------------------
const DELETE_NAMES = [
  "CagriSema", "Survo", "CagriTirz", "Mazdu", "Cerebrolysin",
  "Dermorphin", "Adipotide FTPP", "Thymalin",
  "SLU-PP-332 · Research Capsules", "BPC-157 Stable · Arg-Salt Capsules",
  "Tesofensine · Research Tablets", "MK-677 · Encapsulated Reagent",
  "5-Amino-1MQ · Research Powder Capsules",
  "Sterile Water", "3ml Vial Storage Case", "10ml Vial Storage Case",
];

// ---------------------------------------------------------------------------
// (2) Catalog products missing from the site -> add as hidden DRAFTS.
// Prices are MODELED retail (per vial), to be confirmed on the price sheet.
// ---------------------------------------------------------------------------
type NewProduct = {
  slug: string; name: string; categoryId: string; tagline: string;
  variants: { label: string; price: number }[];
  description: string[]; specs: { label: string; value: string }[];
};

const NEW_PRODUCTS: NewProduct[] = [
  {
    slug: "bpc-157", name: "BPC-157", categoryId: CAT.compounds,
    tagline: "Body Protection Compound-157 · 15-aa research peptide",
    variants: [{ label: "5 mg", price: 39 }, { label: "10 mg", price: 49 }, { label: "20 mg", price: 79 }],
    description: [
      "BPC-157 is a synthetic 15-amino-acid peptide derived from a protective sequence found in gastric juice, studied widely in tissue-repair and angiogenesis research models.",
      "Supplied as a lyophilized powder for reconstitution in sterile or bacteriostatic water. Aliquot after reconstitution and keep cold to preserve peptide integrity across a multi-week study window.",
      RUO,
    ],
    specs: pep("Lyophilized powder", [{ label: "Sequence length", value: "15 amino acids" }]),
  },
  {
    slug: "b12", name: "B12", categoryId: CAT.compounds,
    tagline: "Methylcobalamin · vitamin B12 research solution",
    variants: [{ label: "10 ml", price: 29 }],
    description: [
      "Methylcobalamin is the coenzyme form of vitamin B12, used as a reference reagent in cellular metabolism and cofactor research.",
      "Supplied as a ready-to-use sterile solution. Keep refrigerated and protect from light.",
      RUO,
    ],
    specs: [
      { label: "Concentration", value: "1 mg/ml" },
      { label: "Form", value: "Sterile solution" },
      { label: "Volume", value: "10 ml" },
      { label: "Storage", value: "2 to 8 °C, protect from light" },
    ],
  },
  {
    slug: "bpc-157-ghk-cu-kpv", name: "BPC-157 / GHK-Cu / KPV", categoryId: CAT.compounds,
    tagline: "Triple tissue-repair research blend",
    variants: [{ label: "70 mg · Blend", price: 99 }],
    description: [
      "A co-formulated research blend of BPC-157, the copper tripeptide GHK-Cu, and the anti-inflammatory tripeptide KPV, studied together in tissue-repair and regeneration models.",
      "Supplied as a lyophilized powder for reconstitution in sterile or bacteriostatic water.",
      RUO,
    ],
    specs: pep("Lyophilized powder", [{ label: "Composition", value: "BPC-157 · GHK-Cu · KPV" }]),
  },
  {
    slug: "mgf", name: "MGF", categoryId: CAT.compounds,
    tagline: "Mechano Growth Factor · IGF-1Ec splice variant",
    variants: [{ label: "2 mg", price: 45 }],
    description: [
      "Mechano Growth Factor is a splice variant of IGF-1 studied in mechanotransduction and muscle-tissue research models.",
      "Supplied as a lyophilized powder for reconstitution in sterile or bacteriostatic water.",
      RUO,
    ],
    specs: pep("Lyophilized powder", [{ label: "Class", value: "IGF-1Ec splice variant" }]),
  },
  {
    slug: "peg-mgf", name: "PEG-MGF", categoryId: CAT.compounds,
    tagline: "PEGylated Mechano Growth Factor · extended stability",
    variants: [{ label: "2 mg", price: 59 }],
    description: [
      "PEG-MGF is a PEGylated form of Mechano Growth Factor with extended solution stability, studied in the same mechanotransduction research models as MGF.",
      "Supplied as a lyophilized powder for reconstitution in sterile or bacteriostatic water.",
      RUO,
    ],
    specs: pep("Lyophilized powder", [{ label: "Modification", value: "PEGylated" }]),
  },
  {
    slug: "hcg", name: "HCG", categoryId: CAT.compounds,
    tagline: "Human chorionic gonadotropin · research reagent",
    variants: [{ label: "10,000 IU", price: 69 }],
    description: [
      "Human chorionic gonadotropin is a glycoprotein hormone used as a reference reagent in endocrine and receptor-signaling research.",
      "Supplied as a lyophilized powder for reconstitution in sterile or bacteriostatic water.",
      RUO,
    ],
    specs: pep("Lyophilized powder", [{ label: "Activity", value: "10,000 IU per vial" }]),
  },
  {
    slug: "glutathione", name: "Glutathione", categoryId: CAT.compounds,
    tagline: "Reduced L-glutathione · antioxidant tripeptide",
    variants: [{ label: "600 mg", price: 49 }, { label: "1500 mg", price: 69 }],
    description: [
      "Reduced L-glutathione is an endogenous antioxidant tripeptide used as a reference reagent in oxidative-stress and redox research.",
      "Supplied as a lyophilized powder for reconstitution in sterile or bacteriostatic water.",
      RUO,
    ],
    specs: pep("Lyophilized powder", [{ label: "Composition", value: "Glu-Cys-Gly tripeptide" }]),
  },
  {
    slug: "hgh", name: "HGH", categoryId: CAT.compounds,
    tagline: "Somatropin · 191-aa recombinant research protein",
    variants: [
      { label: "10 IU", price: 30 }, { label: "12 IU", price: 35 }, { label: "15 IU", price: 45 },
      { label: "24 IU", price: 65 }, { label: "36 IU", price: 89 },
    ],
    description: [
      "Somatropin is a recombinant 191-amino-acid growth hormone used as a reference protein in growth-factor and metabolic research.",
      "Supplied as a lyophilized powder for reconstitution in sterile or bacteriostatic water. Keep cold after reconstitution.",
      RUO,
    ],
    specs: pep("Lyophilized powder", [{ label: "Sequence length", value: "191 amino acids" }]),
  },
  {
    slug: "igf-1-lr3", name: "IGF-1 LR3", categoryId: CAT.compounds,
    tagline: "Long R3 insulin-like growth factor-1 · 83-aa analog",
    variants: [{ label: "1 mg", price: 89 }],
    description: [
      "IGF-1 LR3 is a long-acting 83-amino-acid analog of insulin-like growth factor-1, studied in cell-proliferation and growth-signaling research models.",
      "Supplied as a lyophilized powder for reconstitution in sterile or bacteriostatic water.",
      RUO,
    ],
    specs: pep("Lyophilized powder", [{ label: "Sequence length", value: "83 amino acids" }]),
  },
  {
    slug: "kpv", name: "KPV", categoryId: CAT.compounds,
    tagline: "α-MSH C-terminal tripeptide · Lys-Pro-Val",
    variants: [{ label: "5 mg", price: 45 }, { label: "10 mg", price: 55 }],
    description: [
      "KPV is the C-terminal tripeptide of α-MSH (Lys-Pro-Val), studied in anti-inflammatory and mucosal research models.",
      "Supplied as a lyophilized powder for reconstitution in sterile or bacteriostatic water.",
      RUO,
    ],
    specs: pep("Lyophilized powder", [{ label: "Sequence", value: "Lys-Pro-Val" }]),
  },
  {
    slug: "ll-37", name: "LL-37", categoryId: CAT.compounds,
    tagline: "Cathelicidin antimicrobial peptide fragment",
    variants: [{ label: "5 mg", price: 69 }],
    description: [
      "LL-37 is the active fragment of the human cathelicidin antimicrobial peptide, studied in innate-immunity and antimicrobial research models.",
      "Supplied as a lyophilized powder for reconstitution in sterile or bacteriostatic water.",
      RUO,
    ],
    specs: pep("Lyophilized powder", [{ label: "Sequence length", value: "37 amino acids" }]),
  },
  {
    slug: "l-carnitine", name: "L-Carnitine", categoryId: CAT.compounds,
    tagline: "L-Carnitine · metabolic research solution",
    variants: [{ label: "600 mg · 10 ml", price: 45 }],
    description: [
      "L-Carnitine is an amino-acid derivative involved in fatty-acid transport, used as a reference reagent in metabolic research.",
      "Supplied as a ready-to-use sterile solution. Keep refrigerated and protect from light.",
      RUO,
    ],
    specs: [
      { label: "Concentration", value: "60 mg/ml" },
      { label: "Form", value: "Sterile solution" },
      { label: "Volume", value: "10 ml" },
      { label: "Storage", value: "2 to 8 °C, protect from light" },
    ],
  },
  {
    slug: "lemon-bottle", name: "Lemon Bottle", categoryId: CAT.compounds,
    tagline: "Lipolytic research solution · 3.5 mg",
    variants: [{ label: "3.5 mg", price: 49 }],
    description: [
      "Lemon Bottle is a lipolytic research solution studied in adipose-tissue and lipid-metabolism models.",
      "Supplied as a ready-to-use sterile solution. Keep refrigerated and protect from light.",
      RUO,
    ],
    specs: [
      { label: "Content", value: "3.5 mg active per vial" },
      { label: "Form", value: "Sterile solution" },
      { label: "Storage", value: "2 to 8 °C, protect from light" },
    ],
  },
  {
    slug: "acetic-acid-1", name: "Acetic Acid 1%", categoryId: CAT.supplies,
    tagline: "1% acetic acid · reconstitution solvent",
    variants: [{ label: "3 ml", price: 8 }, { label: "10 ml", price: 12 }],
    description: [
      "1% acetic acid is a laboratory solvent used to reconstitute peptides with limited solubility in bacteriostatic or sterile water.",
      "Supplied as a ready-to-use sterile solution.",
      "For Research Use Only (RUO). Not for human or veterinary use.",
    ],
    specs: [
      { label: "Concentration", value: "1% acetic acid" },
      { label: "Form", value: "Sterile solution" },
      { label: "Use", value: "Peptide reconstitution solvent" },
      { label: "Storage", value: "Room temperature, keep sealed" },
    ],
  },
];

// ---------------------------------------------------------------------------
// (3) Dose-tier sync on existing products (full desired variant array).
// Selank 10mg corrected from $1 -> $65. New-tier prices are MODELED retail.
// ---------------------------------------------------------------------------
const TIER_UPDATES: { name: string; variants: { label: string; price: number }[] }[] = [
  { name: "SS-31", variants: [{ label: "10 mg", price: 49 }, { label: "50 mg", price: 159 }] },
  { name: "MOTS-C", variants: [{ label: "10 mg", price: 69 }, { label: "20 mg", price: 99 }, { label: "40 mg", price: 169 }] },
  { name: "Sema", variants: [{ label: "5 mg", price: 79 }, { label: "10 mg", price: 99 }, { label: "15 mg", price: 119 }, { label: "20 mg", price: 139 }, { label: "30 mg", price: 179 }] },
  { name: "Epithalon", variants: [{ label: "10 mg", price: 34 }, { label: "50 mg", price: 89 }] },
  { name: "Ipamorelin", variants: [{ label: "5 mg", price: 45 }, { label: "10 mg", price: 59 }] },
  { name: "Selank", variants: [{ label: "5 mg", price: 39 }, { label: "10 mg", price: 65 }] },
  { name: "Kisspeptin", variants: [{ label: "5 mg", price: 39 }, { label: "10 mg", price: 49 }] },
  { name: "DSIP", variants: [{ label: "5 mg", price: 39 }, { label: "10 mg", price: 69 }] },
  { name: "Tesamorelin", variants: [{ label: "5 mg", price: 59 }, { label: "10 mg", price: 74.99 }, { label: "20 mg", price: 139 }] },
  { name: "NAD+", variants: [{ label: "100 mg", price: 49 }, { label: "500 mg", price: 99 }, { label: "1000 mg", price: 149 }] },
  { name: "Semax", variants: [{ label: "5 mg", price: 39 }, { label: "10 mg", price: 59 }] },
  { name: "5-AMINO-1MQ", variants: [{ label: "5 mg", price: 49 }, { label: "10 mg", price: 74 }] },
];

// ---------------------------------------------------------------------------
const db = new SQL(url);

// (1) deletes
let deleted = 0;
const notFound: string[] = [];
for (const nm of DELETE_NAMES) {
  const found = await db.unsafe(`select id from products where name = $1`, [nm]);
  if (found.length) { await db.unsafe(`delete from products where name = $1`, [nm]); deleted += found.length; }
  else notFound.push(nm);
}

// (2) upsert new products (idempotent + self-healing). Pass RAW arrays so bun
// serializes them to jsonb arrays; do NOT JSON.stringify or ::jsonb-cast (that
// double-encodes into a jsonb string).
let inserted = 0, refreshed = 0;
for (let i = 0; i < NEW_PRODUCTS.length; i++) {
  const p = NEW_PRODUCTS[i];
  const upd = await db.unsafe(
    `update products set name=$2, category_id=$3, tagline=$4, status='draft',
       variants=$5, description=$6, specs=$7 where slug=$1 returning id`,
    [p.slug, p.name, p.categoryId, p.tagline, p.variants, p.description, p.specs]
  );
  if (upd.length) { refreshed++; continue; }
  const ins = await db.unsafe(
    `insert into products
       (slug,name,category_id,tagline,badge,image_url,out_of_stock,sale,status,variants,description,specs,coa_url,sort_order)
     values ($1,$2,$3,$4,null,null,false,false,'draft',$5,$6,$7,null,$8) returning id`,
    [p.slug, p.name, p.categoryId, p.tagline, p.variants, p.description, p.specs, 200 + i]
  );
  if (ins.length) inserted++;
}

// (3) tier updates (raw array param)
let updated = 0;
for (const t of TIER_UPDATES) {
  const res = await db.unsafe(`update products set variants = $2 where name = $1 returning id`, [t.name, t.variants]);
  updated += res.length;
}

// verification
const total = await db.unsafe(`select count(*)::int as n from products`);
const selank = await db.unsafe(`select variants from products where name = 'Selank'`);
let present = 0;
for (const p of NEW_PRODUCTS) {
  const r = await db.unsafe(`select 1 from products where slug = $1`, [p.slug]);
  if (r.length) present++;
}
// jsonb sanity: every product's variants/description/specs must be a jsonb ARRAY,
// not a double-encoded jsonb string.
const badV = await db.unsafe(`select name from products where jsonb_typeof(variants) <> 'array'`);
const badD = await db.unsafe(`select name from products where jsonb_typeof(description) <> 'array'`);
const badS = await db.unsafe(`select name from products where jsonb_typeof(specs) <> 'array'`);
await db.end();

console.log("Inventory reconciliation applied.");
console.log(`  deleted: ${deleted} rows (${DELETE_NAMES.length - notFound.length}/${DELETE_NAMES.length} names matched)`);
if (notFound.length) console.log(`  already gone: ${notFound.join(", ")}`);
console.log(`  new products present: ${present}/${NEW_PRODUCTS.length} (inserted ${inserted}, refreshed ${refreshed})`);
console.log(`  tier updates applied: ${updated}/${TIER_UPDATES.length}`);
console.log(`  Selank variants now: ${JSON.stringify((selank[0] as any)?.variants)}`);
console.log(`  total products: ${(total[0] as any).n}`);
const bad = [...(badV as any[]), ...(badD as any[]), ...(badS as any[])];
console.log(`  jsonb-type check (variants/description/specs): ${bad.length === 0 ? "all arrays OK" : "BAD: " + bad.map((b) => b.name).join(", ")}`);
if (bad.length) { console.error("Verification failed: some jsonb columns are not arrays."); process.exit(1); }
