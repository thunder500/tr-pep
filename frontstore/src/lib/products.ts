import productReta from "@/assets/product-reta.png";
import productDermorphin from "@/assets/product-dermorphin.png";
import productThymalin from "@/assets/product-thymalin.png";
import productAdipotide from "@/assets/product-adipotide.png";
import productBpc from "@/assets/product-bpc157.png";
import productTb500 from "@/assets/product-tb500.png";
import productSema from "@/assets/product-sema.png";

export type Variant = { label: string; price: number };
export type ProductCategory =
  | "Compounds"
  | "Incretin Mimetics"
  | "Capsules & Tablets"
  | "Supplies";

export type Product = {
  slug: string;
  name: string;
  image: string;
  category: ProductCategory;
  badge?: string;
  outOfStock?: boolean;
  sale?: boolean;
  variants: Variant[];
  /** Short tagline shown under the title */
  tagline: string;
  /** Long-form research description, paragraph per entry */
  description: string[];
  /** Quick reference specifications */
  specs: { label: string; value: string }[];
  /** Public URL of the primary Certificate of Analysis PDF, if any */
  coaUrl?: string;
  /** All Certificates of Analysis for this product (per dosage / test panel) */
  coaFiles?: { label: string; url: string }[];
  /** Pinned to the top of the shop when true */
  promo?: boolean;
  /** Promo discount percent (0-95); 0 = no discount */
  promoPercent?: number;
  /** Optional promo schedule (ISO strings); outside this window the promo is inactive */
  promoStartsAt?: string | null;
  promoEndsAt?: string | null;
};

export const IMG = {
  reta: productReta,
  derm: productDermorphin,
  thy: productThymalin,
  adi: productAdipotide,
  bpc: productBpc,
  tb: productTb500,
  sema: productSema,
};

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const defaultSpecs = (extra: { label: string; value: string }[] = []) => [
  { label: "Purity", value: "≥99% (HPLC verified)" },
  { label: "Endotoxin", value: "<1.0 EU/mg" },
  { label: "Form", value: "Lyophilized white powder" },
  { label: "Solubility", value: "Sterile or bacteriostatic water" },
  { label: "Storage", value: "−20 °C, protect from light" },
  ...extra,
];

type Seed = Omit<Product, "slug" | "description" | "specs" | "tagline"> & {
  slug?: string;
  tagline?: string;
  description?: string[];
  specs?: { label: string; value: string }[];
};

const genericDescription = (name: string, category: ProductCategory): string[] => [
  `${name} is supplied as a research-grade reagent intended for in vitro and preclinical investigation only. Each batch is independently assayed for identity, purity, and endotoxin load so that experimental variability is constrained to the model, not the material.`,
  category === "Supplies"
    ? `This item is intended to support reconstitution and storage of lyophilized research peptides. It is not a therapeutic product and is not intended for human or veterinary use.`
    : `${name} ships as a lyophilized powder suitable for reconstitution in sterile or bacteriostatic water. Aliquot after reconstitution and keep cold to preserve peptide integrity across a multi-week study window.`,
  `For Research Use Only (RUO). Not for human or veterinary use. A Certificate of Analysis is available on request for every lot shipped.`,
];

const seeds: Seed[] = [
  // Incretin Mimetics
  {
    name: "Tirz",
    slug: "tirzepatide",
    image: IMG.reta,
    category: "Incretin Mimetics",
    badge: "Best Seller",
    tagline: "Dual GIP / GLP-1 receptor agonist · 39-aa unimolecular peptide",
    description: [
      "Tirz (Research Grade, RUO) is a 39-amino acid synthetic peptide engineered as a dual agonist of the glucose-dependent insulinotropic polypeptide (GIP) and glucagon-like peptide-1 (GLP-1) receptors. The molecule incorporates a C20 fatty diacid side chain for albumin binding, supporting an extended in vivo half-life in pharmacokinetic models.",
      "Supplied as a lyophilized white powder at ≥99% purity (HPLC verified) with endotoxin below 1.0 EU/mg, it is soluble in sterile or bacteriostatic water and suitable for metabolic, obesity, T2D, and hepatic-defatting research workflows.",
      "For Research Use Only (RUO). Not for human or veterinary use.",
    ],
    specs: defaultSpecs([
      { label: "Sequence length", value: "39 amino acids" },
      { label: "Mechanism", value: "Dual GIP / GLP-1 agonist" },
    ]),
    variants: [
      { label: "5 mg", price: 69 }, { label: "10 mg", price: 89 }, { label: "15 mg", price: 109 },
      { label: "20 mg", price: 129 }, { label: "30 mg", price: 169 }, { label: "40 mg", price: 199 },
      { label: "60 mg · 3ml", price: 249 }, { label: "75 mg · 5ml", price: 289 },
      { label: "100 mg · 3ml", price: 319 }, { label: "100 mg · 5ml", price: 319 },
      { label: "100 mg · 10ml", price: 329 }, { label: "120 mg · 10ml", price: 349 },
    ],
  },
  {
    name: "Reta",
    slug: "retatrutide",
    image: IMG.reta,
    category: "Incretin Mimetics",
    badge: "Popular",
    tagline: "Triple GIP / GLP-1 / Glucagon receptor agonist",
    description: [
      "Reta (Research Grade, RUO) is a 39-amino acid unimolecular peptide engineered as a triple agonist of the GIP, GLP-1, and glucagon (GCG) receptors. A C20 fatty diacid moiety supports albumin binding and extended stability in pharmacokinetic models.",
      "Each lot is supplied as a lyophilized white powder at ≥99% HPLC purity with endotoxin <1.0 EU/mg, suitable for metabolic, obesity, T2D, and hepatic-defatting research models.",
      "For Research Use Only (RUO). Not for human or veterinary use.",
    ],
    specs: defaultSpecs([
      { label: "Sequence length", value: "39 amino acids" },
      { label: "Mechanism", value: "Triple GIP / GLP-1 / GCG agonist" },
    ]),
    variants: [
      { label: "5 mg", price: 69 }, { label: "10 mg", price: 89 }, { label: "12 mg", price: 99 },
      { label: "15 mg", price: 119 }, { label: "20 mg", price: 139 }, { label: "30 mg", price: 179 },
      { label: "40 mg", price: 209 }, { label: "50 mg", price: 239 }, { label: "60 mg", price: 269 },
    ],
  },
  {
    name: "Sema",
    image: IMG.sema,
    category: "Incretin Mimetics",
    badge: "Popular",
    tagline: "Long-acting GLP-1 receptor agonist analog",
    description: [
      "Sema (Research Grade, RUO) is a 31-amino acid GLP-1 receptor agonist analog featuring a fatty diacid side chain for albumin binding and an extended in vivo half-life in pharmacokinetic models.",
      "Supplied as a lyophilized powder at ≥99% HPLC purity with endotoxin <1.0 EU/mg. Reconstitute in sterile or bacteriostatic water for downstream metabolic and obesity research.",
      "For Research Use Only (RUO). Not for human or veterinary use.",
    ],
    variants: [
      { label: "5 mg", price: 79 }, { label: "10 mg", price: 99 },
      { label: "15 mg", price: 119 }, { label: "20 mg", price: 139 },
    ],
  },
  {
    name: "Cagri",
    slug: "cagrilintide",
    image: IMG.sema,
    category: "Incretin Mimetics",
    tagline: "Long-acting amylin analog",
    description: [
      "Cagri (Research Grade, RUO) is a long-acting amylin analog studied for satiety, gastric emptying, and energy-balance research models.",
      "Lyophilized powder, ≥99% HPLC purity, endotoxin <1.0 EU/mg. Reconstitute with sterile or bacteriostatic water.",
      "For Research Use Only (RUO). Not for human or veterinary use.",
    ],
    variants: [{ label: "5 mg", price: 69 }, { label: "10 mg", price: 89 }],
  },
  {
    name: "CagriSema",
    image: IMG.sema,
    category: "Incretin Mimetics",
    sale: true,
    tagline: "Co-formulated amylin + GLP-1 analog blend",
    variants: [{ label: "10 mg", price: 99 }, { label: "20 mg", price: 129 }],
  },
  {
    name: "Survo",
    slug: "survodutide",
    image: IMG.sema,
    category: "Incretin Mimetics",
    sale: true,
    tagline: "Dual GLP-1 / Glucagon receptor agonist",
    variants: [{ label: "10 mg", price: 79 }, { label: "12 mg", price: 99 }],
  },
  {
    name: "CagriTirz",
    image: IMG.sema,
    category: "Incretin Mimetics",
    outOfStock: true,
    tagline: "Research blend: amylin analog + dual incretin agonist",
    variants: [{ label: "10 mg", price: 139 }, { label: "20 mg", price: 229 }],
  },
  {
    name: "Mazdu",
    slug: "mazdutide",
    image: IMG.sema,
    category: "Incretin Mimetics",
    tagline: "Dual GLP-1 / Glucagon receptor agonist (oxyntomodulin analog)",
    variants: [{ label: "10 mg", price: 99 }],
  },

  // Compounds
  { name: "NAD+", image: IMG.reta, category: "Compounds", tagline: "Nicotinamide adenine dinucleotide · cellular cofactor", variants: [{ label: "500 mg", price: 99 }] },
  { name: "GLOW Protocol", image: IMG.derm, category: "Compounds", tagline: "Blended regimen: GHK-Cu · BPC-157 · TB-500", variants: [{ label: "70 mg", price: 99 }] },
  { name: "GHK-CU", image: IMG.derm, category: "Compounds", tagline: "Copper tripeptide-1 · skin & tissue research", variants: [{ label: "50 mg", price: 49 }, { label: "100 mg", price: 69 }] },
  { name: "Tesamorelin", image: IMG.thy, category: "Compounds", tagline: "GHRH analog · 44-aa peptide", variants: [{ label: "5 mg", price: 59 }, { label: "10 mg", price: 74.99 }] },
  { name: "MOTS-C", image: IMG.thy, category: "Compounds", tagline: "Mitochondrial-derived 16-aa peptide", variants: [{ label: "10 mg", price: 69 }] },
  { name: "LIPO-C", image: IMG.adi, category: "Compounds", tagline: "Lipotropic injection blend · MIC + B12", variants: [{ label: "5 ml", price: 89 }] },
  { name: "TB-500 / BPC-157 10mg", image: IMG.bpc, category: "Compounds", tagline: "Co-formulated thymosin-β4 fragment + BPC-157", variants: [{ label: "10 mg", price: 89 }] },
  { name: "TB-500 / BPC-157 20mg", image: IMG.bpc, category: "Compounds", tagline: "Co-formulated thymosin-β4 fragment + BPC-157", variants: [{ label: "20 mg", price: 139 }] },
  { name: "Ipamorelin", image: IMG.thy, category: "Compounds", tagline: "Selective GH secretagogue · 5-aa peptide", variants: [{ label: "10 mg", price: 59 }] },
  { name: "AOD-9604", image: IMG.adi, category: "Compounds", tagline: "Modified hGH fragment 176-191", variants: [{ label: "2 mg", price: 29 }, { label: "5 mg", price: 49 }, { label: "10 mg", price: 69 }] },
  { name: "Sermorelin", image: IMG.thy, category: "Compounds", tagline: "GHRH (1-29) analog", variants: [{ label: "5 mg", price: 43 }, { label: "10 mg", price: 69 }] },
  { name: "SS-31", image: IMG.thy, category: "Compounds", tagline: "Mitochondria-targeted tetrapeptide (Elamipretide)", variants: [{ label: "10 mg", price: 49 }] },
  { name: "CJC-1295 with DAC 5mg", image: IMG.thy, category: "Compounds", tagline: "GHRH analog with drug-affinity complex", variants: [{ label: "5 mg", price: 39 }] },
  { name: "CJC-1295 without DAC", image: IMG.thy, category: "Compounds", tagline: "Modified GHRH analog (Mod-GRF 1-29)", variants: [{ label: "5 mg", price: 49 }, { label: "10 mg", price: 69 }] },
  { name: "CJC-1295 / Ipamorelin", image: IMG.thy, category: "Compounds", sale: true, tagline: "Co-formulated GHRH + GH secretagogue blend", variants: [{ label: "10 mg · Blend", price: 65 }] },
  { name: "PT-141", image: IMG.derm, category: "Compounds", tagline: "Melanocortin receptor agonist (Bremelanotide)", variants: [{ label: "10 mg", price: 59 }] },
  { name: "Melanotan 1", image: IMG.derm, category: "Compounds", tagline: "α-MSH analog · melanocortin research", variants: [{ label: "10 mg", price: 59 }] },
  { name: "Melanotan 2", image: IMG.derm, category: "Compounds", tagline: "Cyclic α-MSH analog · melanocortin research", variants: [{ label: "10 mg", price: 59 }] },
  { name: "TB-500", image: IMG.tb, category: "Compounds", tagline: "Thymosin-β4 active fragment", variants: [{ label: "5 mg", price: 35 }, { label: "10 mg", price: 59 }] },
  { name: "Epithalon", image: IMG.thy, category: "Compounds", tagline: "Synthetic tetrapeptide · telomerase research", variants: [{ label: "10 mg", price: 34 }] },
  { name: "Selank", image: IMG.thy, category: "Compounds", tagline: "Synthetic tuftsin analog · 7-aa peptide", variants: [{ label: "10 mg", price: 39 }] },
  { name: "Klow", image: IMG.derm, category: "Compounds", outOfStock: true, tagline: "GHK-Cu · BPC-157 · TB-500 · KPV co-formulation", variants: [{ label: "Blend", price: 119 }] },
  { name: "Semax", image: IMG.thy, category: "Compounds", sale: true, tagline: "Heptapeptide ACTH (4-10) analog", variants: [{ label: "10 mg", price: 59 }] },
  { name: "5-AMINO-1MQ", image: IMG.adi, category: "Compounds", sale: true, tagline: "Selective NNMT inhibitor", variants: [{ label: "5 mg", price: 49 }, { label: "50 mg", price: 119 }] },
  { name: "Kisspeptin", image: IMG.thy, category: "Compounds", tagline: "KISS1 receptor ligand · reproductive axis research", variants: [{ label: "10 mg", price: 49 }] },
  { name: "Snap-8", image: IMG.derm, category: "Compounds", tagline: "Acetyl octapeptide-3 · neurocosmetic research", variants: [{ label: "10 mg", price: 39 }] },
  { name: "DSIP", image: IMG.thy, category: "Compounds", tagline: "Delta sleep-inducing peptide · 9-aa", variants: [{ label: "5 mg", price: 39 }] },
  { name: "Thymosin Alpha 1", image: IMG.thy, category: "Compounds", tagline: "28-aa thymic peptide · immunology research", variants: [{ label: "5 mg", price: 49 }, { label: "10 mg", price: 69 }] },
  { name: "Cerebrolysin", image: IMG.thy, category: "Compounds", tagline: "Porcine-derived neuropeptide preparation", variants: [{ label: "5 ml", price: 49 }] },
  { name: "ARA-290", image: IMG.thy, category: "Compounds", tagline: "11-aa EPO-derived peptide (Cibinetide)", variants: [{ label: "10 mg", price: 59 }] },
  { name: "Oxytocin", image: IMG.derm, category: "Compounds", tagline: "9-aa neuropeptide · social/behavioral research", variants: [{ label: "10 mg", price: 39 }] },
  { name: "VIP", image: IMG.thy, category: "Compounds", outOfStock: true, tagline: "Vasoactive intestinal peptide · 28-aa", variants: [{ label: "5 mg", price: 59 }] },
  { name: "LIPO-B", image: IMG.adi, category: "Compounds", sale: true, outOfStock: true, tagline: "Lipotropic injection blend with B-complex", variants: [{ label: "5 ml", price: 69 }] },
  { name: "Dermorphin", image: IMG.derm, category: "Compounds", badge: "New", tagline: "Heptapeptide opioid agonist · receptor research", variants: [{ label: "5 mg", price: 89 }] },
  { name: "Adipotide FTPP", image: IMG.adi, category: "Compounds", tagline: "Pro-apoptotic vascular-targeted peptide", variants: [{ label: "5 mg", price: 79 }] },
  { name: "Thymalin", image: IMG.thy, category: "Compounds", tagline: "Thymic peptide complex · immunology research", variants: [{ label: "10 mg", price: 49 }] },

  // Capsules & Tablets
  { name: "SLU-PP-332 · Research Capsules", image: IMG.bpc, category: "Capsules & Tablets", tagline: "ERR agonist · oral capsule format", variants: [{ label: "60 ct", price: 69 }] },
  { name: "BPC-157 Stable · Arg-Salt Capsules", image: IMG.bpc, category: "Capsules & Tablets", tagline: "Stabilized arginine-salt oral capsule", variants: [{ label: "60 ct", price: 89 }] },
  { name: "Tesofensine · Research Tablets", image: IMG.bpc, category: "Capsules & Tablets", tagline: "Monoamine reuptake inhibitor · oral tablet", variants: [{ label: "60 ct", price: 119 }] },
  { name: "MK-677 · Encapsulated Reagent", image: IMG.bpc, category: "Capsules & Tablets", tagline: "Ibutamoren · oral GH secretagogue capsule", variants: [{ label: "60 ct", price: 99 }] },
  { name: "5-Amino-1MQ · Research Powder Capsules", image: IMG.bpc, category: "Capsules & Tablets", tagline: "NNMT inhibitor · oral capsule format", variants: [{ label: "60 ct", price: 179 }] },

  // Supplies
  { name: "Bac Water", image: IMG.tb, category: "Supplies", tagline: "Bacteriostatic water · 0.9% benzyl alcohol", variants: [
    { label: "2 ml", price: 7 }, { label: "3 ml", price: 8 },
    { label: "10 ml", price: 12 }, { label: "30 ml", price: 15 },
  ]},
  { name: "GA Water (for AOD-9604)", image: IMG.tb, category: "Supplies", tagline: "Glacial acetic acid water · AOD-9604 diluent", variants: [{ label: "3 ml", price: 8 }] },
  { name: "Sterile Water", image: IMG.tb, category: "Supplies", tagline: "USP sterile water for injection", variants: [{ label: "10 ml", price: 7 }] },
  { name: "3ml Vial Storage Case", image: IMG.tb, category: "Supplies", tagline: "Foam-lined transport case · 3ml vials", variants: [{ label: "10-vial", price: 3 }] },
  { name: "10ml Vial Storage Case", image: IMG.tb, category: "Supplies", tagline: "Foam-lined transport case · 10ml vials", variants: [{ label: "10-vial", price: 4 }] },
];

export const products: Product[] = seeds.map((s) => {
  const slug = s.slug ?? slugify(s.name);
  return {
    ...s,
    slug,
    tagline: s.tagline ?? `${s.category} · research-grade reagent`,
    description: s.description ?? genericDescription(s.name, s.category),
    specs: s.specs ?? (s.category === "Supplies"
      ? [
          { label: "Form", value: "Sealed sterile vial" },
          { label: "Use", value: "Reconstitution / storage support" },
          { label: "Storage", value: "Room temperature, dry" },
        ]
      : defaultSpecs()),
  };
});

export const categories = [
  "All",
  "Incretin Mimetics",
  "Compounds",
  "Capsules & Tablets",
  "Supplies",
] as const;

export const getProductBySlug = (slug: string) =>
  products.find((p) => p.slug === slug);