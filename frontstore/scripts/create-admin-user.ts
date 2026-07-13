// Creates (or updates) a confirmed admin auth user via the GoTrue signup
// endpoint, then confirms it over the DB so it can log in immediately.
// Usage: cd frontstore && bun run scripts/create-admin-user.ts [email] [password]
import { SQL } from "bun";

const email = (process.argv[2] ?? "admin@trusted-pep.com").toLowerCase();
const password = process.argv[3] ?? "TrustedPepAdmin2026!";
const URL = process.env.VITE_SUPABASE_URL!;
const ANON = process.env.VITE_SUPABASE_ANON_KEY!;
const DB = process.env.SUPABASE_DB_URL!;

// 1) sign up through GoTrue (it builds auth.users + auth.identities correctly)
const res = await fetch(`${URL}/auth/v1/signup`, {
  method: "POST",
  headers: { apikey: ANON, "Content-Type": "application/json" },
  body: JSON.stringify({ email, password }),
});
const body = await res.text();
console.log("signup:", res.status, body.slice(0, 160));

// 2) confirm the email + (re)set the password directly, so login works now
const db = new SQL(DB);
const e = email.replace(/'/g, "''");
const p = password.replace(/'/g, "''");
await db.unsafe(
  `update auth.users
     set email_confirmed_at = coalesce(email_confirmed_at, now()),
         encrypted_password = crypt('${p}', gen_salt('bf')),
         updated_at = now()
   where lower(email) = '${e}'`
);
const rows = await db`select id, email, email_confirmed_at is not null as confirmed from auth.users where lower(email) = ${email}`;
await db.end();
console.log("user:", JSON.stringify(rows[0]));
console.log(`ADMIN READY\n  email: ${email}\n  password: ${password}`);
