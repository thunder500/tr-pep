import reta from "../assets/product-reta.png";
import derm from "../assets/product-dermorphin.png";
import thy from "../assets/product-thymalin.png";
import adi from "../assets/product-adipotide.png";
import bpc from "../assets/product-bpc157.png";
import tb from "../assets/product-tb500.png";
import sema from "../assets/product-sema.png";

// Show the uploaded photo if present, otherwise the bundled vial chosen by name
// (matches the storefront so the admin previews look the same).
const RULES: [RegExp, string][] = [
  [/water|vial|sterile|ga water/i, tb],
  [/bpc|tb-?500|slu|tesofensine|mk-?677/i, bpc],
  [/sema|cagri|survo|mazdu/i, sema],
  [/reta|tirz/i, reta],
  [/derm|ghk|pt-?141|melanotan|klow|snap|oxytocin|glow/i, derm],
  [/adipotide|lipo|aod|5-amino/i, adi],
];

export function resolveImage(p: { name: string; image_url?: string | null }): string {
  if (p.image_url) return p.image_url;
  for (const [re, img] of RULES) if (re.test(p.name)) return img;
  return thy;
}
