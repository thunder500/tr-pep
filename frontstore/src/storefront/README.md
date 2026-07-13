# Storefront

Public-facing store UI.

- `home.tsx` — `StorefrontHome` (landing: hero, catalog grid, categories, etc.).
- `product.tsx` — `ProductPage` (product detail; receives the product as a prop).

The TanStack **routes** in `src/routes/index.tsx` and `src/routes/product.$slug.tsx`
stay thin (routing, head tags, loaders) and render these components. Product data
comes from `src/lib/products.ts` today and moves to Supabase via
`src/server/store.ts` in Phase A of the implementation plan.
