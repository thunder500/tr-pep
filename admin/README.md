# Admin

The single-owner admin app for Trusted-pep. Separate from the storefront.

- **Stack:** Vite + React + shadcn/ui (its own app, deployed independently).
- **Auth:** Supabase Auth, gated to the allow-listed `ADMIN_EMAIL`.
- **Data:** talks to Supabase directly. Writes are protected by Row-Level
  Security policies that only permit the admin user (no service-role key in the
  browser).
- **Scope:** dashboard, product CRUD + image upload, category management, bulk
  actions, search/filter.

Scaffolded in Phase B of `docs/superpowers/plans/2026-06-25-store-admin-supabase.md`.
This folder is currently a placeholder workspace member.
