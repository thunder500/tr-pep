import postgres from "postgres";
import { getStripe } from "@/server/stripe";
import type Stripe from "stripe";

// Handles the Stripe webhook POST. SERVER ONLY. Reached exclusively through a
// dynamic import inside the server route handler, so it never enters the
// browser bundle.
//
// The orders table RLS only grants anon INSERT (admin-only UPDATE), so the
// anon Supabase client cannot flip the order to 'paid'. We therefore update via
// a direct Postgres connection over SUPABASE_DB_URL using the `postgres` driver
// (Node-compatible, so it runs on Vercel; the tagged-template API matches the
// scripts in frontstore/scripts).
export async function handleStripeWebhook(request: Request): Promise<Response> {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return new Response("Stripe webhook secret not configured.", {
      status: 500,
    });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return new Response("Missing stripe-signature header.", { status: 400 });
  }

  // Stripe requires the RAW request body for signature verification.
  const rawBody = await request.text();

  let event: Stripe.Event;
  try {
    const stripe = getStripe();
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    const message = err instanceof Error ? err.message : "invalid signature";
    return new Response(`Webhook signature verification failed: ${message}`, {
      status: 400,
    });
  }

  // Flip the matching order to 'paid' once payment completes. Idempotent: the
  // WHERE clause only touches rows still in 'pending_payment', so replays of the
  // same event (or a later session event) are no-ops.
  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const orderId = session.metadata?.order_id;
    // Only mark paid when the session actually collected payment (guards against
    // completed-but-unpaid sessions, e.g. async/delayed payment methods).
    if (session.payment_status !== "paid") {
      return new Response(JSON.stringify({ received: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    const paymentIntent =
      typeof session.payment_intent === "string"
        ? session.payment_intent
        : (session.payment_intent?.id ?? null);

    const dbUrl = process.env.SUPABASE_DB_URL;
    if (orderId && dbUrl) {
      const db = postgres(dbUrl, { ssl: "require" });
      try {
        await db`
          update orders
             set status = 'paid',
                 stripe_payment_intent = ${paymentIntent},
                 updated_at = now()
           where id = ${orderId}::uuid
             and status = 'pending_payment'
        `;
      } finally {
        await db.end();
      }
    }
  }

  // Acknowledge all events quickly. Unhandled types are intentional no-ops.
  return new Response(JSON.stringify({ received: true }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}
