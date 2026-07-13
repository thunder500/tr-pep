import type { Product } from "@/lib/products";

type P = Pick<Product, "promo" | "promoPercent" | "promoStartsAt" | "promoEndsAt">;

// A product's discount is active ONLY when the flag is on, percent > 0, and the
// current time is within the optional start/end schedule. Computed live so a
// scheduled promo auto-expires everywhere (shop + checkout) with no cron job.
export function promoActive(p: P, now = Date.now()): boolean {
  if (!p.promo || !p.promoPercent || p.promoPercent <= 0) return false;
  if (p.promoStartsAt && now < new Date(p.promoStartsAt).getTime()) return false;
  if (p.promoEndsAt && now > new Date(p.promoEndsAt).getTime()) return false;
  return true;
}

// Discounted price rounded to cents.
export function applyPromo(price: number, percent: number): number {
  return Math.round(price * (1 - percent / 100) * 100) / 100;
}

// Effective price for a variant given the product's (possibly scheduled) promo.
export function effectivePrice(price: number, p: P, now = Date.now()): number {
  return promoActive(p, now) ? applyPromo(price, p.promoPercent ?? 0) : price;
}
