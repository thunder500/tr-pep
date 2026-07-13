import { createServerFn } from "@tanstack/react-start";
import Stripe from "stripe";
import { getAnonClient } from "@/lib/supabase/server";
import { validateVoucher } from "@/server/vouchers";
import {
  buildLineItems,
  computeTotals,
  genOrderNumber,
  verifyUserId,
  type CartLine,
} from "@/server/orders";

// Server-only Stripe client. Constructed lazily so a missing key surfaces as a
// clear error at call time rather than crashing module import. SERVER ONLY:
// STRIPE_SECRET_KEY has no VITE_ prefix and is never bundled to the browser.
let stripeClient: Stripe | null = null;
export function getStripe(): Stripe {
  if (!stripeClient) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) {
      throw new Error(
        "Missing STRIPE_SECRET_KEY. Set it in frontstore/.env to enable checkout."
      );
    }
    stripeClient = new Stripe(key);
  }
  return stripeClient;
}

// Same customer/shipping fields as OrderInput, plus the optional access token of
// a logged-in customer and the browser origin (window.location.origin) used to
// build the Stripe success/cancel URLs.
export type CheckoutInput = {
  email: string;
  name: string;
  address1: string;
  address2?: string;
  city: string;
  state: string;
  zip: string;
  country: string;
  phone?: string;
  researchPurpose?: string;
  ruoAcknowledged?: boolean;
  voucherCode?: string;
  items: CartLine[];
  accessToken?: string;
  origin: string;
};

// Creates the order as 'pending_payment' and a hosted Stripe Checkout Session,
// then returns the Stripe-hosted URL for the browser to redirect to. Prices and
// shipping are recomputed server-side; client-supplied prices are ignored. The
// session is created BEFORE the insert so its id can be stored on the order in a
// single insert (orders RLS only grants anon INSERT, not UPDATE).
export const createCheckoutSessionFn = createServerFn({ method: "POST" })
  .inputValidator((d: CheckoutInput) => d)
  .handler(async ({ data }): Promise<{ url: string }> => {
    // 1. Validate the required shipping fields.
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
    if (!data.origin || !/^https?:\/\//.test(data.origin)) {
      throw new Error("Invalid request origin.");
    }
    if (!data.ruoAcknowledged) {
      throw new Error("Please confirm the products are for research use only.");
    }

    // 2. Server-side price + shipping recompute (security-critical).
    const lineItems = await buildLineItems(data.items);
    const supabase = getAnonClient();
    // Re-validate the voucher server-side; the client percent is never trusted.
    const voucher = await validateVoucher(supabase, data.voucherCode);
    const { subtotal, discount, shippingFee, total } = await computeTotals(
      supabase,
      lineItems,
      voucher?.percent ?? 0
    );

    // 3. Server-verified user id (nullable) + server-generated identifiers.
    const userId = await verifyUserId(supabase, data.accessToken);
    const orderId = crypto.randomUUID();
    const orderNumber = genOrderNumber();

    // 4. Build Stripe line items. Amounts are integer CENTS.
    const stripe = getStripe();
    const line_items: Stripe.Checkout.SessionCreateParams.LineItem[] =
      lineItems.map((li) => ({
        price_data: {
          currency: "usd",
          product_data: { name: `${li.product_name} (${li.variant})` },
          unit_amount: Math.round(li.unit_price * 100),
        },
        quantity: li.qty,
      }));
    if (shippingFee > 0) {
      line_items.push({
        price_data: {
          currency: "usd",
          product_data: { name: "Shipping" },
          unit_amount: Math.round(shippingFee * 100),
        },
        quantity: 1,
      });
    }

    // 4b. If a voucher applies, subtract the exact discount with a one-time
    // Stripe coupon (amount_off in cents). This guarantees the card is charged
    // precisely the `total` we record, with no per-line rounding drift.
    let discounts: Stripe.Checkout.SessionCreateParams.Discount[] | undefined;
    if (voucher && discount > 0) {
      const coupon = await stripe.coupons.create({
        amount_off: Math.round(discount * 100),
        currency: "usd",
        duration: "once",
        name: `Voucher ${voucher.code}`,
      });
      discounts = [{ coupon: coupon.id }];
    }

    // 5. Create the hosted Checkout Session first so we can persist its id.
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      line_items,
      discounts,
      customer_email: data.email.trim(),
      metadata: { order_id: orderId, order_number: orderNumber },
      // value + cur let the confirmation page fire a compliant Meta Pixel
      // Purchase event (amount only, no product data).
      success_url: `${data.origin}/order/success?order=${orderNumber}&value=${total}&cur=usd`,
      cancel_url: `${data.origin}/checkout`,
    });
    if (!session.url) {
      throw new Error("Stripe did not return a checkout URL.");
    }

    // 6. Insert the order (pending_payment) including the Stripe session id.
    // No .select() afterward; anon cannot read orders back.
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
      research_purpose: data.researchPurpose?.trim() || null,
      ruo_acknowledged: true,
      payment_method: "stripe",
      subtotal,
      discount,
      voucher_code: voucher?.code ?? null,
      shipping_fee: shippingFee,
      total,
      stripe_session_id: session.id,
    });
    if (orderError) throw new Error(orderError.message);

    // 7. Insert the line items.
    const { error: itemsError } = await supabase
      .from("order_items")
      .insert(lineItems.map((li) => ({ order_id: orderId, ...li })));
    if (itemsError) throw new Error(itemsError.message);

    // 8. The browser redirects to this hosted Stripe page.
    return { url: session.url };
  });
