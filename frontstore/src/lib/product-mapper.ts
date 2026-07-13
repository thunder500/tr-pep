import type { Product, Variant } from "./products";

export type DbProduct = {
  id: string; slug: string; name: string; category_id: string;
  tagline: string; badge: string | null; image_url: string | null;
  out_of_stock: boolean; sale: boolean;
  variants: Variant[]; description: string[];
  specs: { label: string; value: string }[];
  coa_url: string | null;
  coa_files: { label: string; url: string }[] | null;
  promo?: boolean;
  promo_percent?: number;
  promo_starts_at?: string | null;
  promo_ends_at?: string | null;
  sort_order: number; created_at: string;
  categories?: { name: string } | null;
};

export function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export function rowToProduct(row: DbProduct): Product {
  return {
    slug: row.slug,
    name: row.name,
    image: row.image_url ?? "",
    category: (row.categories?.name ?? "") as Product["category"],
    badge: row.badge ?? undefined,
    outOfStock: row.out_of_stock,
    sale: row.sale,
    variants: row.variants,
    tagline: row.tagline,
    description: row.description,
    specs: row.specs,
    coaUrl: row.coa_url ?? undefined,
    coaFiles: row.coa_files ?? [],
    promo: row.promo ?? false,
    promoPercent: row.promo_percent ?? 0,
    promoStartsAt: row.promo_starts_at ?? null,
    promoEndsAt: row.promo_ends_at ?? null,
  };
}

export type ProductInsert = {
  slug: string; name: string; category_id: string; tagline: string;
  badge: string | null; image_url: string | null;
  out_of_stock: boolean; sale: boolean;
  variants: Variant[]; description: string[];
  specs: { label: string; value: string }[];
  coa_url: string | null; sort_order: number;
};
