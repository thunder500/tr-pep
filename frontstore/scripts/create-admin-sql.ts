// Creates a confirmed admin user directly in the Supabase auth tables
// (bypasses GoTrue's email-domain validation). Login works normally after.
// Usage: cd frontstore && bun run scripts/create-admin-sql.ts [email] [password]
import { SQL } from "bun";

const email = (process.argv[2] ?? "admin@trusted-pep.com").toLowerCase();
const password = process.argv[3] ?? "TrustedPepAdmin2026!";
const db = new SQL(process.env.SUPABASE_DB_URL!);
const e = email.replace(/'/g, "''");
const p = password.replace(/'/g, "''");

const existing = await db`select id from auth.users where lower(email) = ${email}`;
let id: string;
if (existing.length) {
  id = existing[0].id;
  await db.unsafe(
    `update auth.users set encrypted_password = crypt('${p}', gen_salt('bf')),
       email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now()
     where id = '${id}'`
  );
  console.log("updated existing user", id);
} else {
  const r = await db.unsafe(
    `insert into auth.users
       (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        created_at, updated_at, raw_app_meta_data, raw_user_meta_data,
        confirmation_token, recovery_token, email_change, email_change_token_new)
     values
       ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
        '${e}', crypt('${p}', gen_salt('bf')), now(),
        now(), now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
        '', '', '', '')
     returning id`
  );
  id = r[0].id;
  await db.unsafe(
    `insert into auth.identities
       (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
     values
       (gen_random_uuid(), '${id}',
        jsonb_build_object('sub', '${id}', 'email', '${e}'),
        'email', '${id}', now(), now(), now())`
  );
  console.log("created user", id);
}
await db.end();
console.log(`ADMIN READY\n  email: ${email}\n  password: ${password}`);
