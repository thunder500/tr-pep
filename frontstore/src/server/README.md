# Server functions

TanStack Start server functions (`createServerFn`) that run on the Nitro server.

- `store.ts` — public storefront reads (anon key, RLS public-read): list products,
  get product by slug, list categories.
- `admin.ts` — admin writes, each guarded by `requireAdmin` and using the Supabase
  service-role key (server-only): product CRUD, category ops, image upload, stats.

Shared data access is in `src/lib/products-repo.ts`; Supabase clients in
`src/lib/supabase/`.
