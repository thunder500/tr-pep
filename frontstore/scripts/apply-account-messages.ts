// Links contact_messages to a logged-in customer (user_id) so account-based
// private messages to the admin are attributed to the sender. Idempotent.
// Usage: cd frontstore && bun run scripts/apply-account-messages.ts
import { SQL } from "bun";
const url = process.env.SUPABASE_DB_URL;
if (!url) { console.error("SUPABASE_DB_URL not set"); process.exit(1); }
const db = new SQL(url);
await db.unsafe(
  `alter table contact_messages add column if not exists user_id uuid references auth.users(id) on delete set null`
);
const col = await db.unsafe(
  `select column_name from information_schema.columns
   where table_schema='public' and table_name='contact_messages' and column_name='user_id'`
);
await db.end();
console.log(`contact_messages.user_id present: ${col.length > 0}`);
if (col.length === 0) { console.error("Verification failed."); process.exit(1); }
console.log("All checks passed.");
