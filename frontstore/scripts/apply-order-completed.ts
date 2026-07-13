// Adds a 'completed' order status (delivered/received) and a SECURITY DEFINER
// RPC `mark_order_received` so a signed-in customer can move ONLY their own
// 'shipped' order to 'completed' (Shopee-style "Order Received"), without a
// broad owner-update policy. The admin sets 'completed' too via its update policy.
// Idempotent. Usage: cd frontstore && bun run scripts/apply-order-completed.ts
import { SQL } from "bun";

const url = process.env.SUPABASE_DB_URL;
if (!url) { console.error("SUPABASE_DB_URL not set (frontstore/.env)"); process.exit(1); }

const statements = [
  // (a) allow 'completed' in the status check. Drop the existing status check
  // (auto-named) and re-add a named one including 'completed'. Idempotent.
  `do $$
   declare c record;
   begin
     for c in
       select conname from pg_constraint
       where conrelid = 'orders'::regclass and contype = 'c'
         and pg_get_constraintdef(oid) ilike '%status%'
         and pg_get_constraintdef(oid) ilike '%pending_payment%'
     loop
       execute format('alter table orders drop constraint %I', c.conname);
     end loop;
     if not exists (
       select 1 from pg_constraint
       where conrelid = 'orders'::regclass and conname = 'orders_status_chk'
     ) then
       alter table orders add constraint orders_status_chk
         check (status in ('pending_payment','paid','shipped','cancelled','completed'));
     end if;
   end $$`,

  // (b) RPC: owner marks their own shipped order as completed. SECURITY DEFINER
  // so it runs with table rights, but the WHERE clause pins it to the caller's
  // own order and only the shipped -> completed transition.
  `create or replace function public.mark_order_received(p_order_id uuid)
     returns text language plpgsql security definer set search_path = public as $fn$
   declare new_status text;
   begin
     update orders set status = 'completed', updated_at = now()
      where id = p_order_id and user_id = auth.uid() and status = 'shipped'
      returning status into new_status;
     return coalesce(new_status, 'noop');
   end $fn$`,
  `revoke all on function public.mark_order_received(uuid) from public`,
  `grant execute on function public.mark_order_received(uuid) to authenticated`,
];

const db = new SQL(url);
for (const s of statements) await db.unsafe(s);

const chk = await db.unsafe(
  `select pg_get_constraintdef(oid) as def from pg_constraint
   where conrelid='orders'::regclass and conname='orders_status_chk'`
);
const fn = await db.unsafe(
  `select 1 from pg_proc where proname='mark_order_received'`
);
await db.end();

const def = (chk[0] as any)?.def ?? "";
console.log("Applied order-completed migration.");
console.log(`  status check: ${def}`);
console.log(`  mark_order_received function present: ${fn.length > 0}`);
if (!def.includes("completed") || fn.length === 0) {
  console.error("Verification failed.");
  process.exit(1);
}
console.log("All checks passed.");
