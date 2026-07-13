import reta from "@/assets/product-reta.png";
import derm from "@/assets/product-dermorphin.png";
import thy from "@/assets/product-thymalin.png";
import adi from "@/assets/product-adipotide.png";
import tb from "@/assets/product-tb500.png";
import sema from "@/assets/product-sema.png";
import type { Product } from "@/lib/products";

// The bundled vials have a product name printed on the label, so a vial only
// fits the product it is named after. We keep the bundled image ONLY for those
// exact matches; every other product shows a neutral placeholder until a real
// photo is uploaded. This way no product ever shows a vial labeled with a
// different product's name.
const EXACT: Record<string, string> = {
  reta: reta,
  sema: sema,
  dermorphin: derm,
  "adipotide ftpp": adi,
  "tb-500": tb,
  thymalin: thy,
};

const PLACEHOLDER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
  <g fill="none" stroke="#2f7d57" stroke-width="6" stroke-linejoin="round" stroke-linecap="round" opacity="0.5">
    <rect x="118" y="104" width="164" height="132" rx="14"/>
    <circle cx="162" cy="150" r="13"/>
    <path d="M130 228l46-48 30 28 36-42 30 36v26z"/>
  </g>
  <text x="200" y="296" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="22" font-weight="600" fill="#2f7d57" opacity="0.65">Photo coming soon</text>
</svg>`;

const PLACEHOLDER = `data:image/svg+xml,${encodeURIComponent(PLACEHOLDER_SVG)}`;

export function resolveImage(p: Pick<Product, "name" | "image">): string {
  if (p.image) return p.image;
  return EXACT[p.name.trim().toLowerCase()] ?? PLACEHOLDER;
}

// Like resolveImage but returns null instead of the placeholder when there is no
// real photo, so callers can fall back to a generated <ProductVial> instead.
export function resolvePhoto(p: Pick<Product, "name" | "image">): string | null {
  if (p.image) return p.image;
  return EXACT[p.name.trim().toLowerCase()] ?? null;
}
