# COA / Lab Results — Design

**Date:** 2026-07-02
**Status:** Approved
**Author:** Ralph Benitez

## Problem

The compliance audit (2026-07-02) flagged as Critical #1 that the storefront claims
"3rd-party tested" and "≥99% purity" but links **no Certificate of Analysis (COA)**
anywhere. Google, Meta, and RUO credibility standards expect a downloadable COA per
product, visible above the fold.

## Goal

- Admin can upload a COA PDF per product.
- A dedicated public **Test Results** page lists every product with its COA.
- Each product page routes the buyer to that product's COA (the SPECIFICATIONS block
  is hidden and replaced by a COA button).

## Non-goals

- Auto-generating or validating COA contents (admin uploads real lab PDFs).
- Removing the specifications data (kept in the DB and editable in admin; only hidden
  on the storefront "for now").
- Payments / email work (deferred by the user).

## Data model

Add one nullable column and one storage bucket. All product reads use `select("*")`,
so the new column threads through automatically once it exists.

- **`products.coa_url text`** — public URL of the uploaded PDF (nullable = no COA yet).
- **Storage bucket `coa`** (public read, admin-only write), mirroring the existing
  `avatars`/`product-images` pattern. Files stored as `coa/<slug>-<timestamp>.pdf`.
  - `coa public read`  → `for select using (bucket_id = 'coa')`
  - `coa admin insert/update/delete` → `bucket_id='coa' and (auth.jwt()->>'email') = '<admin email>'`

Migration script: `frontstore/scripts/apply-coa.ts` (Bun `SQL`, reads `SUPABASE_DB_URL`
from `frontstore/.env`, idempotent, verification block). Same shape as
`apply-product-status.ts` + the storage section of `apply-profiles.ts`. Accepts the
admin email as `argv[2]` (default `admin@trusted-pep.com`).

## Type threading

- **frontstore `Product`** (`lib/products.ts`): add `coaUrl?: string`.
- **frontstore mapper** (`lib/product-mapper.ts`): add `coa_url: string | null` to
  `DbProduct` and `ProductInsert`; map `coaUrl: row.coa_url ?? undefined` in `rowToProduct`.
- **admin `Product`** (`lib/types.ts`): add `coa_url: string | null`. This flows into
  `ProductInput` (an `Omit`) and thus into insert/update automatically.
- **admin `supabase.ts`**: add `export const COA_BUCKET = "coa";`.
- **admin `api.ts`**: add `uploadCoa(file: File): Promise<string>` mirroring `uploadImage`
  (upload to `COA_BUCKET`, return `getPublicUrl`). `createProduct`/`updateProduct` already
  pass the whole `ProductInput`, so `coa_url` persists with no further change.

## Components

### Admin — `ProductEditor.tsx`
- New state `coaUrl: string | null`, `coaUploading: boolean`, a `coaFileRef`.
- Load: `setCoaUrl(p.coa_url ?? null)`.
- `handleCoaUpload` mirrors `handleImageChange` but calls `uploadCoa`, accepts
  `application/pdf`, guards size ≤ 10 MB.
- Include `coa_url: coaUrl` in the built `ProductInput`.
- UI (near the image uploader): "Certificate of Analysis (PDF)" — Upload button, current
  file shown as a link (opens in new tab) with a Remove (`setCoaUrl(null)`) control.

### Frontstore — `routes/coa.tsx` (new, "Test Results")
- Loads all **published** products (drafts excluded, same as the storefront listing).
- Renders each as a card with `id="<slug>"`: thumbnail, name, category/tagline, and a
  **"View Certificate of Analysis"** button (`<a href={coaUrl} target="_blank" rel="noopener">`)
  when `coaUrl` is set; otherwise a muted "Certificate of analysis available on request."
- On mount, if `location.hash` is present, smooth-scroll to that element so the
  product-page button lands on the right card.
- Uses the existing site header/footer chrome like other routes.

### Frontstore — `storefront/product.tsx`
- **Remove/hide** the SPECIFICATIONS block (lines ~154–167). In its place render a
  **"View Certificate of Analysis →"** button that is a router `Link` to `/coa#<slug>`.
- Keep the button always present (even with no PDF yet) so the page structure is stable;
  it lands the user on the COA card, which itself shows the "on request" state.

### Frontstore — nav
- Add **TEST RESULTS** to the top nav (`site-header.tsx`) alongside SHOP / FAQ / SUPPORT /
  CONTACT, and to the footer (`site-footer.tsx`).

## Data flow

Admin upload → `coa` bucket → public URL saved to `products.coa_url`. Storefront reads via
`select("*")` → `rowToProduct` maps `coa_url`→`coaUrl`. Product page links to `/coa#<slug>`;
the COA page reads `coaUrl` and opens the PDF in a new tab.

## Error handling

- Upload: reject non-PDF and files > 10 MB with an inline message; surface upload errors.
- COA page / product button: if `coaUrl` is null, no dead link — show the "available on
  request" state on the card; the product-page button still routes there.
- Migration: idempotent (`add column if not exists`, `on conflict do nothing`,
  `drop policy if exists` before create); verification block exits non-zero on failure.

## Testing / verification

- Run `apply-coa.ts` against prod; verify column + bucket + policies exist (script asserts).
- `bun --filter frontstore build` and admin `bun run build` both exit 0.
- Manual: upload a PDF in admin → appears on `/coa` and on the product page button →
  new tab opens the PDF; a product with no COA shows the "on request" state.

## Deployment

Batch with the two already-made copy fixes (protocol-guidance removal, hero headline) into
a single storefront deploy; deploy admin separately. Use the established `.git`-hide deploy
workflow and set any env vars via bash (BOM-safe). No new env vars required.
