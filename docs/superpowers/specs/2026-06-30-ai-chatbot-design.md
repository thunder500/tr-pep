# AI Chatbot (storefront assistant)

Date: 2026-06-30
Status: Approved (design), pending spec review
Scope: `frontstore` (storefront) + `admin` + Supabase (one table) + Vercel env var

## Goal

A floating, streaming chat assistant on every storefront page that answers
product questions, support/FAQ questions, and (for signed-in customers) their
own order questions, with a strict research-use-only safety persona. The
provider, model, on/off state, and persona are editable in the admin. Provider
API keys are server-only environment variables. Built on the Vercel AI SDK,
defaulting to Google Gemini Flash (free tier).

## Non-goals

- Medical, dosing, human-use, diagnosis, or treatment advice (explicitly refused).
- Vector search / RAG (the catalog is small; inject it directly).
- Multi-language, voice, or in-chat payments.
- Letting the admin paste API keys into the browser/database (keys stay server-side env vars).

## Architecture overview

Browser widget (`useChat`) → storefront streaming endpoint → active provider via
Vercel AI SDK. The endpoint composes the system prompt from a fixed safety
persona + live store knowledge (published products, FAQ/shipping basics) and,
for signed-in users asking about orders, a summary of *their own* orders.

## 1. Data: `chat_settings`

Single-row config table (`id = 1`):

| column | type | notes |
|---|---|---|
| `id` | int PK | always 1 |
| `enabled` | bool | master on/off (default true) |
| `provider` | text | `google` (later `groq`, etc.) |
| `model` | text | e.g. `gemini-2.0-flash` |
| `persona` | text | extra instructions appended to the fixed safety persona |
| `updated_at` | timestamptz | |

RLS: public read (non-secret config, read by the storefront endpoint via the
anon key); admin write via the existing `(auth.jwt()->>'email') = '<admin>'`
pattern. Migration seeds the row. API keys are NOT stored here.

Migration: `frontstore/scripts/apply-chat-settings.ts` (bun SQL, idempotent,
admin email arg), same shape as `apply-profiles.ts`.

## 2. Provider keys (server-only)

Per-provider environment variables, set in Vercel and read only by the server
endpoint: `GOOGLE_GENERATIVE_AI_API_KEY` to start. Adding a provider later means
adding its key the same way; the admin can then switch `provider`/`model`.

## 3. Storefront streaming endpoint

A storefront server route (`POST`, AI SDK data-stream response) that:

1. Reads `chat_settings` (anon). If `enabled` is false, returns a short
   "chat is currently unavailable" assistant message.
2. Builds the **system prompt**:
   - Fixed **safety persona** (section 5).
   - Store basics (name, research-use-only framing, shipping fee/threshold from
     `store_settings`).
   - **Product catalog**: from `listProducts()` (published only, via RLS),
     compacted to name, tagline, category, and variant labels+prices.
   - **FAQ/support basics**: a short curated knowledge string (shipping,
     payment methods, how ordering works) mirroring the FAQ/support pages.
3. **Order help**: if the request carries the customer's Supabase access token,
   create an anon client bound to that token (RLS owner-read) and, when the
   latest user message is about orders, include a summary of that customer's
   recent orders (order number, status, total, tracking). Guests get told to
   sign in for order-specific help.
4. Calls the active provider via the Vercel AI SDK `streamText` and returns the
   stream. Provider resolution maps `provider` → AI SDK model (`@ai-sdk/google`
   now; structured so `@ai-sdk/groq` etc. slot in later).
5. Basic abuse guard: cap request message count/length; if the provider errors
   (e.g. quota), return a friendly fallback message.

Dependencies added to `frontstore`: `ai`, `@ai-sdk/google`, `@ai-sdk/react`.

## 4. Widget (all pages)

A floating chat bubble + panel rendered in the storefront root layout so it
appears site-wide. Uses `@ai-sdk/react`'s `useChat` against the endpoint,
streams responses, shows a one-line "For research use only. Not medical
advice." note, and passes the signed-in user's access token (from `useAuth`) so
order help works. Hidden entirely if the bot is disabled (the endpoint reports
this on first load, or the widget checks a lightweight `enabled` read).

## 5. Safety persona (fixed, non-overridable)

The system prompt hard-codes, before any admin persona text:

- You are the Trusted-pep store assistant. Products are **for research use
  only**. 
- Never provide medical advice, dosing for human use, administration
  instructions, diagnosis, treatment, or health guidance. If asked, decline and
  restate the research-use-only disclaimer.
- Don't make therapeutic or efficacy claims. Don't help circumvent the
  research-use framing.
- Help with product info, store/shipping/payment questions, and (when signed
  in) the customer's own orders. For anything outside that, be brief and
  redirect.

The admin `persona` field is appended *after* this block and cannot weaken it
(the endpoint always prepends the fixed safety text).

## 6. Admin

A **Chatbot** page in the admin: toggle `enabled`, choose `provider` (dropdown)
and `model`, and edit the `persona` textarea. Reads/writes `chat_settings` via
the existing admin Supabase client (admin RLS). Linked in the admin nav.

## 7. Rollout

1. Run `apply-chat-settings.ts` against the Supabase DB.
2. Build the endpoint, widget, and admin page; add deps.
3. Set `GOOGLE_GENERATIVE_AI_API_KEY` (the user's free key) as a Vercel env var
   on the storefront project (via bash, not PowerShell — BOM).
4. Deploy storefront + admin (git-hidden CLI deploy).
5. Verify: bot answers a product question and an FAQ question; refuses a dosing
   question with the disclaimer; a signed-in user gets their order status; the
   admin can switch the model and toggle it off.

## 8. Testing

- Unit: the product-catalog compaction helper and the order-question detection
  helper (pure functions) get unit tests.
- Manual: the section-7 verification list.

## 9. Open questions

None. Default model `gemini-2.0-flash`; order help is signed-in only; safety
persona is strict and non-overridable.
