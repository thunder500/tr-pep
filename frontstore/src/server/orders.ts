import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getProductBySlug } from "@/lib/products-repo";
import { effectivePrice } from "@/lib/promo";
import { validateVoucher } from "@/server/vouchers";
import { getAnonClient } from "@/lib/supabase/server";
import { readStoreSettings, type StoreSettings } from "@/server/settings";
import type { PaymentMethod } from "@/storefront/payment-config";

export type OrderInput = {
  email: string;
  name: string;
  address1: string;
  address2?: string;
  city: string;
  state: string;
  zip: string;
  country: string;
  phone?: string;
  paymentMethod: PaymentMethod;
  // Optional voucher code (e.g. from the landing page). The percent is always
  // re-validated server-side; the client value is never trusted.
  voucherCode?: string;
  items: { slug: string; variant: string; qty: number }[];
  // Optional Supabase access token of a logged-in customer. When present the
  // user is verified server-side and the order is linked to their account.
  accessToken?: string;
};

export type OrderResult = {
  orderNumber: string;
  subtotal: number;
  shippingFee: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentLabel: string;
  paymentInstructions: string[];
};

export type LineItem = {
  product_slug: string;
  product_name: string;
  variant: string;
  unit_price: number;
  qty: number;
  line_total: number;
};

export type CartLine = { slug: string; variant: string; qty: number };

const round2 = (n: number) => Math.round(n * 100) / 100;

// Server-side line-item recompute. Looks every product/variant up in the
// catalog and prices it from the DB, ignoring any client-supplied price. Shared
// by createOrderFn and the Stripe checkout flow so both price identically.
export async function buildLineItems(items: CartLine[]): Promise<LineItem[]> {
  if (!items || items.length === 0) {
    throw new Error("Your cart is empty.");
  }
  const lineItems: LineItem[] = [];
  for (const item of items) {
    if (!item.qty || item.qty < 1) {
      throw new Error(`Invalid quantity for ${item.slug}.`);
    }
    const product = await getProductBySlug(item.slug);
    if (!product) {
      throw new Error(`Unknown product: ${item.slug}.`);
    }
    const variant = product.variants.find((v) => v.label === item.variant);
    if (!variant) {
      throw new Error(`Unknown variant "${item.variant}" for ${product.name}.`);
    }
    // Apply the product's active promo (schedule-aware) server-side so the
    // customer is charged the real discounted amount, never the client price.
    const unitPrice = effectivePrice(variant.price, product);
    lineItems.push({
      product_slug: product.slug,
      product_name: product.name,
      variant: variant.label,
      unit_price: unitPrice,
      qty: item.qty,
      line_total: round2(unitPrice * item.qty),
    });
  }
  return lineItems;
}

// Totals from the DB-driven store settings (authoritative shipping fee /
// threshold), never from the hardcoded payment-config constants. An optional
// voucher percent (0-95) is applied to the goods subtotal AFTER any per-product
// promos are already baked into the line totals, so the voucher stacks on top.
// The free-shipping threshold is checked against the pre-discount subtotal so a
// voucher never quietly removes free shipping.
export async function computeTotals(
  supabase: SupabaseClient,
  lineItems: LineItem[],
  voucherPercent = 0
): Promise<{
  subtotal: number;
  discount: number;
  shippingFee: number;
  total: number;
  settings: StoreSettings;
}> {
  const settings = await readStoreSettings(supabase);
  const subtotal = round2(lineItems.reduce((sum, li) => sum + li.line_total, 0));
  const pct = Math.max(0, Math.min(95, voucherPercent));
  const discount = round2(subtotal * (pct / 100));
  const shippingFee =
    subtotal >= settings.free_shipping_threshold ? 0 : settings.shipping_fee;
  const total = round2(subtotal - discount + shippingFee);
  return { subtotal, discount, shippingFee, total, settings };
}

// Storefront order number, e.g. "TP-1A2B3C4D".
export function genOrderNumber(): string {
  return "TP-" + crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();
}

// Server-verifies a logged-in customer's Supabase token and returns their user
// id (or null). An invalid/absent token simply leaves the order unlinked rather
// than failing checkout.
export async function verifyUserId(
  supabase: SupabaseClient,
  accessToken?: string
): Promise<string | null> {
  if (!accessToken) return null;
  const { data } = await supabase.auth.getUser(accessToken);
  return data?.user?.id ?? null;
}

// Builds the chosen method's payment instruction lines from the LIVE settings
// handles, with the generated order number baked in. The confirmation screen
// renders these verbatim.
// A handle is usable only if it is set and not still a REPLACE_ME placeholder.
const usable = (h: string | null | undefined) =>
  !!h && h.trim() !== "" && !h.toUpperCase().includes("REPLACE_ME");

function buildPaymentInstructions(
  method: PaymentMethod,
  settings: StoreSettings,
  orderNumber: string,
  total: number
): { paymentLabel: string; paymentInstructions: string[] } {
  const amount = `$${total.toFixed(2)}`;
  // Shown when the owner has not configured the handle yet, so customers never
  // see a raw REPLACE_ME placeholder.
  const fallback = [
    `Your order total is ${amount}.`,
    `Email support@trusted-pep.com with order number ${orderNumber} and we will send payment details.`,
  ];
  switch (method) {
    case "zelle":
      return {
        paymentLabel: "Zelle",
        paymentInstructions: usable(settings.zelle)
          ? [
              `Send ${amount} to our Zelle: ${settings.zelle}`,
              `Use order number ${orderNumber} as the memo.`,
              "We confirm and ship once received.",
            ]
          : fallback,
      };
    case "cashapp":
      return {
        paymentLabel: "Cash App",
        paymentInstructions: usable(settings.cashapp)
          ? [
              `Send ${amount} to ${settings.cashapp} on Cash App`,
              `Put order number ${orderNumber} in the note.`,
              "We confirm and ship once received.",
            ]
          : fallback,
      };
    case "crypto": {
      const lines: string[] = [];
      if (usable(settings.crypto_btc)) lines.push(`BTC: ${settings.crypto_btc}`);
      if (usable(settings.crypto_usdt)) lines.push(`USDT (TRC20): ${settings.crypto_usdt}`);
      return {
        paymentLabel: "Crypto (BTC/USDT)",
        paymentInstructions: lines.length
          ? [
              ...lines,
              `Email your tx hash with order number ${orderNumber} to support@trusted-pep.com`,
            ]
          : fallback,
      };
    }
  }
}

// Places a storefront order. Customers are NOT logged in, so this runs with the
// anon Supabase client and relies on the "public create" RLS policy. Prices are
// recomputed server-side from the catalog. Client-supplied prices are ignored.
export const createOrderFn = createServerFn({ method: "POST" })
  .inputValidator((d: OrderInput) => d)
  .handler(async ({ data }): Promise<OrderResult> => {
    // 1. Validate input.
    const required: [string, string | undefined][] = [
      ["email", data.email],
      ["name", data.name],
      ["address1", data.address1],
      ["city", data.city],
      ["state", data.state],
      ["zip", data.zip],
    ];
    for (const [field, value] of required) {
      if (!value || !value.trim()) {
        throw new Error(`Missing required field: ${field}.`);
      }
    }

    // 2. Server-side price recompute (security-critical; never trust client prices).
    const lineItems = await buildLineItems(data.items);

    const supabase = getAnonClient();

    // 2b. Re-validate the voucher server-side (never trust a client percent).
    const voucher = await validateVoucher(supabase, data.voucherCode);

    // 3. Totals from the DB-driven store settings (authoritative).
    const { subtotal, discount, shippingFee, total, settings } = await computeTotals(
      supabase,
      lineItems,
      voucher?.percent ?? 0
    );

    // 4. Server-generated identifiers.
    const orderId = crypto.randomUUID();
    const orderNumber = genOrderNumber();

    // 4b. If a logged-in customer placed the order, verify their token
    // server-side and link the order to their account.
    const userId = await verifyUserId(supabase, data.accessToken);

    // 5. Insert the order. No .select() afterward; anon cannot read orders back.
    const { error: orderError } = await supabase.from("orders").insert({
      id: orderId,
      order_number: orderNumber,
      status: "pending_payment",
      user_id: userId,
      customer_email: data.email.trim(),
      customer_name: data.name.trim(),
      shipping_address1: data.address1.trim(),
      shipping_address2: data.address2?.trim() || null,
      shipping_city: data.city.trim(),
      shipping_state: data.state.trim(),
      shipping_zip: data.zip.trim(),
      shipping_country: data.country?.trim() || "USA",
      customer_phone: data.phone?.trim() || null,
      payment_method: data.paymentMethod,
      subtotal,
      discount,
      voucher_code: voucher?.code ?? null,
      shipping_fee: shippingFee,
      total,
    });
    if (orderError) throw new Error(orderError.message);

    // 6. Insert the line items.
    const { error: itemsError } = await supabase
      .from("order_items")
      .insert(lineItems.map((li) => ({ order_id: orderId, ...li })));
    if (itemsError) throw new Error(itemsError.message);

    // 7. Build the chosen method's instruction lines from the live handles.
    const { paymentLabel, paymentInstructions } = buildPaymentInstructions(
      data.paymentMethod,
      settings,
      orderNumber,
      total
    );

    // 8. Return the summary the confirmation screen needs.
    return {
      orderNumber,
      subtotal,
      shippingFee,
      total,
      paymentMethod: data.paymentMethod,
      paymentLabel,
      paymentInstructions,
    };
  });
