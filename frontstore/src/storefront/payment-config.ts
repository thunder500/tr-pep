// Manual payment rails the storefront offers. Mainstream card processors do not
// allow research-peptide sales, so checkout collects the order and the buyer
// pays out-of-band using one of the methods below.
//
// The actual receiver handles and the live shipping fee/threshold now come from
// the DB (store_settings). This file only carries the picker UI metadata and the
// fallback default constants used when the settings fetch fails.

export type PaymentMethod = "zelle" | "cashapp" | "crypto";

/** Fallback flat shipping fee (USD). Live value comes from store_settings. */
export const SHIPPING_FEE = 15;

/** Fallback free-shipping threshold (USD). Live value comes from store_settings. */
export const FREE_SHIPPING_THRESHOLD = 300;

/**
 * Shipping cost for a given subtotal: free at/above the threshold, else the flat
 * fee. Pass the DB-driven fee/threshold to compute the authoritative shipping;
 * with no overrides it falls back to the default constants above.
 */
export function shippingFor(
  subtotal: number,
  fee: number = SHIPPING_FEE,
  threshold: number = FREE_SHIPPING_THRESHOLD
): number {
  return subtotal >= threshold ? 0 : fee;
}

// Picker UI metadata only. Payment instruction lines (with the live handles and
// order number) are built server-side by createOrderFn from store_settings.
export const PAYMENT_METHODS: {
  id: PaymentMethod;
  label: string;
  blurb: string;
}[] = [
  {
    id: "zelle",
    label: "Zelle",
    blurb: "Pay directly from your bank app. Fast, free, and secure.",
  },
  {
    id: "cashapp",
    label: "Cash App",
    blurb: "Pay in seconds with your $cashtag.",
  },
  {
    id: "crypto",
    label: "Crypto (BTC / USDT)",
    blurb: "Pay with Bitcoin or USDT. Best for privacy.",
  },
];
