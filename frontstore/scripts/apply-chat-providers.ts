import { SQL } from "bun";

const url = process.env.SUPABASE_DB_URL;
if (!url) { console.error("SUPABASE_DB_URL not set (frontstore/.env)"); process.exit(1); }
const db = new SQL(url.replace(":6543/", ":5432/"));

const DEFAULT_PERSONA = `You are the Trusted-pep store assistant. Be friendly, concise, and professional.
Help customers with:
- Product questions (peptides, dosages/mg options, purity, third-party testing / COAs).
- Shipping, payment, and order status.
- Pointing them to the right product for their research interest.
Always: research-use-only framing, never medical/dosing advice, never diagnose or recommend human use.
If unsure, suggest contacting support@trusted-pep.com.`;

await db.unsafe(`alter table public.chat_settings add column if not exists api_key text not null default ''`);
// The API key is a secret. A table-level SELECT grant exposes every column, so
// drop it and re-grant only the non-secret columns. The admin still UPDATEs
// api_key (write-only); the storefront server reads it via the service role.
await db.unsafe(`revoke select on public.chat_settings from anon, authenticated`);
await db.unsafe(`grant select (id, enabled, provider, model, persona) on public.chat_settings to anon, authenticated`);
await db.unsafe(`update public.chat_settings set persona = $1 where id = 1 and coalesce(persona,'') = ''`, [DEFAULT_PERSONA]);

const [row] = await db.unsafe(`select id, enabled, provider, model, length(coalesce(persona,'')) as persona_len from public.chat_settings where id = 1`);
console.log("chat_settings ready:", JSON.stringify(row));
await db.end();
process.exit(0);
