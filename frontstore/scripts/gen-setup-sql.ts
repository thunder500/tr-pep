// Generates supabase/setup.sql: schema + RLS + storage bucket + all categories
// and products, ready to paste into the Supabase SQL Editor.
import { writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { products } from "../src/lib/products";

const q = (s: string) => "'" + String(s).replace(/'/g, "''") + "'";
const jb = (v: unknown) => "'" + JSON.stringify(v).replace(/'/g, "''") + "'::jsonb";
const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const CATEGORIES = [
  "Incretin Mimetics",
  "Compounds",
  "Capsules & Tablets",
  "Supplies",
];

const schema = `-- Trusted-pep: schema + RLS + storage + seed. Safe to re-run.
create extension if not exists "pgcrypto";

create table if not exists categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  sort_order int not null default 0
);

create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category_id uuid not null references categories(id),
  tagline text not null default '',
  badge text,
  image_url text,
  out_of_stock boolean not null default false,
  sale boolean not null default false,
  variants jsonb not null default '[]'::jsonb,
  description jsonb not null default '[]'::jsonb,
  specs jsonb not null default '[]'::jsonb,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists products_category_idx on products(category_id);
create index if not exists products_slug_idx on products(slug);

alter table categories enable row level security;
alter table products enable row level security;

drop policy if exists "public read categories" on categories;
create policy "public read categories" on categories for select using (true);
drop policy if exists "public read products" on products;
create policy "public read products" on products for select using (true);

insert into storage.buckets (id, name, public)
  values ('product-images','product-images',true) on conflict (id) do nothing;
drop policy if exists "public read product images" on storage.objects;
create policy "public read product images" on storage.objects
  for select using (bucket_id = 'product-images');
`;

const catRows = CATEGORIES.map(
  (name, i) => `  (${q(name)}, ${q(slugify(name))}, ${i})`
).join(",\n");
const catInsert = `\ninsert into categories (name, slug, sort_order) values\n${catRows}\non conflict (name) do nothing;\n`;

const prodRows = products
  .map((p, i) => {
    const cat = `(select id from categories where name = ${q(p.category)})`;
    return `  (${q(p.slug)}, ${q(p.name)}, ${cat}, ${q(p.tagline)}, ${
      p.badge ? q(p.badge) : "null"
    }, null, ${!!p.outOfStock}, ${!!p.sale}, ${jb(p.variants)}, ${jb(
      p.description
    )}, ${jb(p.specs)}, ${i})`;
  })
  .join(",\n");

const prodInsert = `\ninsert into products
  (slug, name, category_id, tagline, badge, image_url, out_of_stock, sale, variants, description, specs, sort_order)
values\n${prodRows}\non conflict (slug) do update set
  name = excluded.name, category_id = excluded.category_id, tagline = excluded.tagline,
  badge = excluded.badge, out_of_stock = excluded.out_of_stock, sale = excluded.sale,
  variants = excluded.variants, description = excluded.description, specs = excluded.specs,
  sort_order = excluded.sort_order;
`;

const out = schema + catInsert + prodInsert;
const dir = resolve(import.meta.dir, "../../supabase");
mkdirSync(dir, { recursive: true });
writeFileSync(resolve(dir, "setup.sql"), out);
console.log(
  `Wrote supabase/setup.sql — ${CATEGORIES.length} categories, ${products.length} products, ${out.length} bytes.`
);
