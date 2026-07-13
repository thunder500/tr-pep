// Adds Stripe reference columns to the orders table.
// Mirrors scripts/apply-admin-suite.ts: reads SUPABASE_DB_URL from frontstore/.env
// and runs over bun SQL (session pooler). Safe to re-run (all statements are idempotent).
// Usage: cd frontstore && bun run scripts/apply-stripe.ts
import { SQL } from "bun";

const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error("SUPABASE_DB_URL not set (frontstore/.env)");
  process.exit(1);
}

const statements = [
  // (a) stripe_session_id -------------------------------------------------------
  // Stores the Stripe Checkout Session id (cs_test_... / cs_live_...) returned
  // when the order is created. Used to correlate the webhook event back to the
  // order row without exposing it in the URL.
  `alter table orders add column if not exists stripe_session_id text`,

  // (b) stripe_payment_intent ---------------------------------------------------
  // Stores the PaymentIntent id (pi_...) populated from the
  // checkout.session.completed webhook payload (session.payment_intent).
  // Useful for refunds, disputes, and admin reconciliation in the Stripe dashboard.
  `alter table orders add column if not exists stripe_payment_intent text`,

  // (c) payment_method constraint ----------------------------------------------
  // The original orders schema only allowed the manual rails
  // ('zelle','cashapp','crypto'). Stripe-only checkout writes payment_method =
  // 'stripe', so widen the CHECK constraint to include it (idempotent: drop then
  // re-add). Keeps the legacy values so historical orders still validate.
  `alter table orders drop constraint if exists orders_payment_method_chk`,
  `alter table orders add constraint orders_payment_method_chk check (payment_method in ('zelle','cashapp','crypto','stripe'))`,
];

const db = new SQL(url);
for (const s of statements) await db.unsafe(s);

// Verify: both columns now exist in information_schema.
const cols = await db.unsafe(
  `select column_name, data_type, is_nullable
   from information_schema.columns
   where table_schema = 'public'
     and table_name   = 'orders'
     and column_name  in ('stripe_session_id', 'stripe_payment_intent')
   order by column_name`
);

await db.end();

console.log("Applied Stripe columns to orders.");
console.log("Verification (information_schema.columns):");
for (const c of cols) {
  console.log(`  ${c.column_name}: ${c.data_type}, nullable=${c.is_nullable}`);
}

const found = cols.map((c: { column_name: string }) => c.column_name);
const missing = ["stripe_payment_intent", "stripe_session_id"].filter(
  (n) => !found.includes(n)
);
if (missing.length > 0) {
  console.error(`Verification failed: missing columns: ${missing.join(", ")}`);
  process.exit(1);
}
console.log("All checks passed.");
