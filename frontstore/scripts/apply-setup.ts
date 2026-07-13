import { SQL } from "bun";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const envUrl = process.env.SUPABASE_DB_URL;
if (!envUrl) {
  console.error("SUPABASE_DB_URL not set (frontstore/.env)");
  process.exit(1);
}
const sqlText = readFileSync(resolve(import.meta.dir, "../../supabase/setup.sql"), "utf8");

// Prefer the session pooler (5432) for multi-statement DDL; fall back to transaction (6543).
const sessionUrl = envUrl.replace(":6543/", ":5432/");
const txUrl = envUrl.replace(":5432/", ":6543/");
const candidates = [
  { mode: "session(5432)", url: sessionUrl },
  { mode: "transaction(6543)", url: txUrl },
];

// Split into statements. JSON values are single-line, so the only ";\n"
// sequences are true statement terminators. Strip whole-line "--" comments.
const statements = sqlText
  .split(/;\r?\n/)
  .map((chunk) =>
    chunk
      .split("\n")
      .filter((line) => !line.trim().startsWith("--"))
      .join("\n")
      .trim()
  )
  .filter((s) => s.length > 0);

for (const { mode, url } of candidates) {
  try {
    const db = new SQL(url);
    await db`select 1`;
    console.log("connected via", mode, "- running", statements.length, "statements");
    for (const stmt of statements) {
      await db.unsafe(stmt);
    }
    const [{ c }] = await db`select count(*)::int as c from products`;
    const [{ cc }] = await db`select count(*)::int as cc from categories`;
    console.log(`DONE: ${cc} categories, ${c} products`);
    await db.end();
    process.exit(0);
  } catch (e) {
    console.error(`${mode} failed: ${(e as Error).message.slice(0, 140)}`);
  }
}
console.error("All connection attempts failed.");
process.exit(1);
