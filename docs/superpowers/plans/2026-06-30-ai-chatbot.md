# AI Chatbot Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** A floating, streaming storefront chat assistant (default Google Gemini Flash) answering product, FAQ, and signed-in-order questions with a strict research-use-only persona; provider/model/persona switchable in the admin; API keys are server-only env vars.

**Architecture:** Browser widget (`useChat`) → storefront server route `/api/chat` → server-only chat module that reads `chat_settings`, builds a system prompt from a fixed safety persona + live product catalog + FAQ basics (+ the signed-in user's own orders), and streams the active provider via the Vercel AI SDK.

**Tech Stack:** TanStack Start 1.167 (server routes via `createFileRoute(...).server.handlers`), React 19, Vercel AI SDK (`ai`, `@ai-sdk/google`, `@ai-sdk/react`), Supabase, Bun, Vitest, Tailwind.

## Global Constraints

- Server-route pattern (this TanStack Start version): `createFileRoute("/api/x")({ server: { handlers: { POST: async ({ request }) => Response } } })`; put server-only logic (AI SDK, Supabase service, Bun SQL) in a module dynamically `import()`-ed inside the handler so it never reaches the browser bundle (mirror `frontstore/src/routes/api/stripe.webhook.ts`).
- Provider API keys are server-only env vars (`GOOGLE_GENERATIVE_AI_API_KEY`). Never in the DB or browser.
- The fixed safety persona is always prepended to the system prompt and cannot be weakened by the admin `persona` field.
- Customer data access uses the anon key under RLS; admin uses the existing `(auth.jwt()->>'email')` policy.
- Migrations follow the `frontstore/scripts/apply-*.ts` bun-SQL idempotent pattern.
- Deploy via CLI with `.git` hidden; set env vars via bash, not PowerShell (BOM). Storefront prod alias is `www.trusted-pep.com`; admin is `trusted-pep-admin-mu.vercel.app`.
- No em-dashes in user-facing copy.
- Verify the installed AI SDK major version and use its matching API: the streaming-response method on the `streamText` result (e.g. `toDataStreamResponse()` in v4 / `toUIMessageStreamResponse()` in v5) and the `useChat` import path (`ai/react` v4 / `@ai-sdk/react` v5). Check `node_modules/ai/package.json` version before writing the call.

---

### Task 1: `chat_settings` migration

**Files:** Create `frontstore/scripts/apply-chat-settings.ts`

- [ ] **Step 1: Write the migration** (mirror `apply-profiles.ts`): create table, seed row, RLS, run-and-verify.

```ts
// Creates the single-row chat_settings config table (public read for the
// storefront endpoint; admin write by email). Seeds id=1. Idempotent.
// Usage: cd frontstore && bun run scripts/apply-chat-settings.ts you@example.com
import { SQL } from "bun";

const email = (process.argv[2] ?? process.env.ADMIN_EMAIL ?? "").trim();
if (!email) { console.error("Pass the admin email"); process.exit(1); }
const url = process.env.SUPABASE_DB_URL;
if (!url) { console.error("SUPABASE_DB_URL not set"); process.exit(1); }
const E = email.replace(/'/g, "''").toLowerCase();

const statements = [
  `create table if not exists public.chat_settings (
     id int primary key default 1,
     enabled boolean not null default true,
     provider text not null default 'google',
     model text not null default 'gemini-2.0-flash',
     persona text not null default '',
     updated_at timestamptz not null default now(),
     constraint chat_settings_singleton check (id = 1)
   )`,
  `insert into public.chat_settings (id) values (1) on conflict (id) do nothing`,
  `alter table public.chat_settings enable row level security`,
  `drop policy if exists "public read chat_settings" on public.chat_settings`,
  `create policy "public read chat_settings" on public.chat_settings for select to public using (true)`,
  `drop policy if exists "admin write chat_settings" on public.chat_settings`,
  `create policy "admin write chat_settings" on public.chat_settings for all to authenticated
     using ((auth.jwt() ->> 'email') = '${E}') with check ((auth.jwt() ->> 'email') = '${E}')`,
];

const db = new SQL(url);
for (const s of statements) await db.unsafe(s);
const row = await db.unsafe(`select id, enabled, provider, model from public.chat_settings where id=1`);
await db.end();
console.log("Applied chat_settings migration:", JSON.stringify(row[0]));
if (!row[0]) { console.error("Verification failed"); process.exit(1); }
console.log("All checks passed.");
```

- [ ] **Step 2: Commit** (controller runs the migration separately):
`git add frontstore/scripts/apply-chat-settings.ts && git commit -m "Add chat_settings table migration"`

---

### Task 2: Pure chat helpers + tests

**Files:** Create `frontstore/src/server/chat-helpers.ts`, Test `frontstore/src/server/chat-helpers.test.ts`

**Interfaces produced:**
- `type ChatProduct = { name: string; tagline: string; category: string | null; variants: { label: string; price: number }[] }`
- `compactCatalog(products: ChatProduct[]): string` — one line per product: `Name (Category) — tagline — 5mg $69, 10mg $89`
- `isOrderQuestion(text: string): boolean` — true if the message mentions order/tracking/shipment/"my order"/refund status
- `SAFETY_PERSONA: string` — the fixed non-overridable safety block
- `buildSystemPrompt(opts: { catalog: string; faq: string; storeBasics: string; persona: string; orders?: string }): string` — prepends `SAFETY_PERSONA`, then store basics, catalog, faq, optional orders summary, then the admin `persona`.

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, it, expect } from "vitest";
import { compactCatalog, isOrderQuestion, buildSystemPrompt, SAFETY_PERSONA } from "./chat-helpers";

describe("chat-helpers", () => {
  it("compactCatalog renders one line per product with variants", () => {
    const out = compactCatalog([
      { name: "Reta", tagline: "Triple agonist", category: "Incretin", variants: [{ label: "5 mg", price: 69 }, { label: "10 mg", price: 89 }] },
    ]);
    expect(out).toContain("Reta");
    expect(out).toContain("Incretin");
    expect(out).toContain("5 mg $69");
    expect(out).toContain("10 mg $89");
  });

  it("isOrderQuestion detects order intent", () => {
    expect(isOrderQuestion("where is my order?")).toBe(true);
    expect(isOrderQuestion("do you have a tracking number")).toBe(true);
    expect(isOrderQuestion("what is retatrutide")).toBe(false);
  });

  it("buildSystemPrompt always prepends the safety persona", () => {
    const p = buildSystemPrompt({ catalog: "C", faq: "F", storeBasics: "B", persona: "Be cheerful" });
    expect(p.startsWith(SAFETY_PERSONA)).toBe(true);
    expect(p).toContain("C"); expect(p).toContain("F"); expect(p).toContain("Be cheerful");
  });

  it("buildSystemPrompt includes orders summary when provided", () => {
    const p = buildSystemPrompt({ catalog: "C", faq: "F", storeBasics: "B", persona: "", orders: "Order TP-1 shipped" });
    expect(p).toContain("Order TP-1 shipped");
  });
});
```

- [ ] **Step 2: Run tests, verify they fail.**
`cd "C:/NEW FOLDER/Trusted-pep/frontstore" && bunx vitest run src/server/chat-helpers.test.ts` → FAIL.

- [ ] **Step 3: Implement `chat-helpers.ts`**

```ts
export type ChatProduct = {
  name: string;
  tagline: string;
  category: string | null;
  variants: { label: string; price: number }[];
};

export const SAFETY_PERSONA = [
  "You are the Trusted-pep online store assistant. All products are sold strictly FOR RESEARCH USE ONLY.",
  "Hard rules you must never break:",
  "- Never give medical advice, dosing or administration instructions for human use, diagnosis, treatment, or health guidance. If asked, politely decline and restate that products are for research use only and not for human consumption.",
  "- Never make therapeutic, curative, or efficacy claims. Never help anyone circumvent the research-use-only framing.",
  "- Only help with: product information, store/shipping/payment/ordering questions, and (for signed-in customers) their own order status.",
  "- Be concise and friendly. For anything outside your scope, briefly redirect.",
].join("\n");

export function compactCatalog(products: ChatProduct[]): string {
  return products
    .map((p) => {
      const v = p.variants.map((x) => `${x.label} $${x.price}`).join(", ");
      const cat = p.category ? ` (${p.category})` : "";
      return `- ${p.name}${cat} — ${p.tagline} — ${v}`;
    })
    .join("\n");
}

const ORDER_RE = /\b(order|orders|tracking|tracked|shipment|shipping status|delivery|delivered|my package|refund status|order number)\b/i;
export function isOrderQuestion(text: string): boolean {
  return ORDER_RE.test(text);
}

export function buildSystemPrompt(opts: {
  catalog: string;
  faq: string;
  storeBasics: string;
  persona: string;
  orders?: string;
}): string {
  const parts = [
    SAFETY_PERSONA,
    `\nStore basics:\n${opts.storeBasics}`,
    `\nProduct catalog (published products only):\n${opts.catalog}`,
    `\nSupport / FAQ basics:\n${opts.faq}`,
  ];
  if (opts.orders) parts.push(`\nThe signed-in customer's recent orders:\n${opts.orders}`);
  if (opts.persona.trim()) parts.push(`\nAdditional store instructions:\n${opts.persona.trim()}`);
  return parts.join("\n");
}
```

- [ ] **Step 4: Run tests, verify pass.** Same command → 4 passing.
- [ ] **Step 5: Commit**: `git add frontstore/src/server/chat-helpers.ts frontstore/src/server/chat-helpers.test.ts && git commit -m "Add pure chat helpers (catalog, order intent, system prompt) with tests"`

---

### Task 3: AI SDK deps + server chat module + `/api/chat` route

**Files:** Modify `frontstore/package.json` (deps); Create `frontstore/src/server/chat.ts`; Create `frontstore/src/routes/api/chat.ts`

**Interfaces consumed:** `chat-helpers.ts` (Task 2); `listProducts`, `listCategories` from `@/lib/products-repo`; `getStoreSettingsFn` / `readStoreSettings` from `@/server/settings`; supabase server clients from `@/lib/supabase/server`.

- [ ] **Step 1: Add dependencies.** From the repo root: `cd "C:/NEW FOLDER/Trusted-pep" && bun add --cwd frontstore ai @ai-sdk/google @ai-sdk/react`. Then check the installed major version: `cat frontstore/node_modules/ai/package.json | grep '"version"'`. Note whether the `streamText` result exposes `toDataStreamResponse` (v4) or `toUIMessageStreamResponse` (v5) and which `useChat` import path applies — you will use the matching one below and in Task 4.

- [ ] **Step 2: Implement the server chat module** `frontstore/src/server/chat.ts`. It must:
  - Read `chat_settings` (anon client). If `enabled` is false, return a `Response` with a short JSON or stream saying chat is unavailable.
  - Parse the request body for `messages` (array of `{ role, content }`) and an optional `accessToken`.
  - Build the catalog string from `listProducts()` + `listCategories()` (published only — RLS already filters), via `compactCatalog`.
  - Build `storeBasics` from `readStoreSettings(getAnonClient())` (shipping fee/threshold) + a fixed line that products are research-use-only.
  - Build a fixed `faq` knowledge string (shipping times, payment = card via Stripe, how ordering works, research-use-only). Keep it short and accurate to the site.
  - If `accessToken` is present AND `isOrderQuestion(lastUserMessage)` is true: create a Supabase client bound to that token (`createClient(url, anonKey, { global: { headers: { Authorization: 'Bearer ' + accessToken } } })`), select the user's recent orders (`orders` with `order_items`), and format a short summary (order_number, status, total, tracking_number). On any error, omit orders silently.
  - `buildSystemPrompt({...})`, then call the Vercel AI SDK `streamText({ model, system, messages })` where `model` resolves from `chat_settings.provider`/`model` (provider `google` → `google(model)` from `@ai-sdk/google`, which reads `GOOGLE_GENERATIVE_AI_API_KEY`). Structure the provider resolution as a small map so other providers slot in later.
  - Return the streaming response using the method matching the installed AI SDK version (Step 1). Wrap the provider call in try/catch and, on error, return a friendly non-streaming message.
  - Cap incoming `messages` to the last ~20 and reject if total content length is absurd (basic abuse guard).

- [ ] **Step 3: Implement the route** `frontstore/src/routes/api/chat.ts` (mirror `api/stripe.webhook.ts`):

```ts
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { handleChat } = await import("@/server/chat");
        return handleChat(request);
      },
    },
  },
});
```

- [ ] **Step 4: Verify build.** `cd "C:/NEW FOLDER/Trusted-pep/frontstore" && bunx tsc --noEmit 2>&1 | grep -iE "chat|server/chat" || echo "no chat type errors"`, then from repo root `bun --filter frontstore build` MUST exit 0. (Set a dummy `GOOGLE_GENERATIVE_AI_API_KEY` in the shell if the build evaluates it; it should not call the API at build.)
- [ ] **Step 5: Commit**: `git add frontstore/package.json frontstore/bun.lock frontstore/src/server/chat.ts frontstore/src/routes/api/chat.ts && git commit -m "Add AI SDK chat endpoint with catalog/FAQ/order context"`

---

### Task 4: Floating chat widget (all pages)

**Files:** Create `frontstore/src/storefront/chat-widget.tsx`; Modify `frontstore/src/routes/__root.tsx` (render the widget inside the providers, near `<Outlet />`)

**Interfaces consumed:** `useChat` from the AI SDK (import path per Task 3 Step 1); `useAuth` from `@customer`.

- [ ] **Step 1: Build `chat-widget.tsx`.** A floating round button bottom-right that toggles a panel. The panel uses `useChat({ api: "/api/chat", body: { accessToken } })` (pass the signed-in user's `session?.access_token` from `useAuth`, recomputed so it updates on login). Render streamed messages, an input + send button, and a one-line footer: "For research use only. Not medical advice." Style with the storefront's Tailwind tokens (`bg-primary`, `text-primary-foreground`, `rounded-3xl`, `border-border`). Keep it self-contained; no SSR data needs.
  - If the AI SDK version's `useChat` shape differs (v4 `messages`/`input`/`handleSubmit` vs v5 `messages`/`sendMessage`), use the one matching the installed version.

- [ ] **Step 2: Mount it in `__root.tsx`.** Import `ChatWidget` and render it once inside `RootComponent`, after `<Outlet />`, still within `CartProvider`/`AuthProvider` so it has auth context:

```tsx
<CartProvider>
  <Outlet />
  <ChatWidget />
</CartProvider>
```

- [ ] **Step 3: Verify.** `bunx tsc --noEmit 2>&1 | grep -iE "chat-widget|__root" || echo "no errors"`, then `bun --filter frontstore build` exit 0.
- [ ] **Step 4: Commit**: `git add frontstore/src/storefront/chat-widget.tsx frontstore/src/routes/__root.tsx && git commit -m "Add floating chat widget to all storefront pages"`

---

### Task 5: Admin Chatbot settings page

**Files:** Create `admin/src/pages/Chatbot.tsx`; Modify `admin/src/lib/types.ts` (ChatSettings type), `admin/src/lib/api.ts` (get/update), `admin/src/App.tsx` (route), and the admin nav (wherever nav links live, e.g. a sidebar component).

**Interfaces:** `ChatSettings = { id: number; enabled: boolean; provider: string; model: string; persona: string }`; `getChatSettings(): Promise<ChatSettings>`; `updateChatSettings(patch: Partial<Omit<ChatSettings,"id">>): Promise<void>`.

- [ ] **Step 1: Add the type + api** (mirror `getSettings`/`updateSettings` in `admin/src/lib/api.ts`, table `chat_settings`, id=1).
- [ ] **Step 2: Build `Chatbot.tsx`**: a form with an Enabled toggle, Provider `<select>` (Google, Groq), Model text input (default `gemini-2.0-flash`), Persona textarea, and Save. Show a note: "API keys are configured as server environment variables, not here." Match the styling of the existing admin `Settings.tsx`.
- [ ] **Step 3: Register the route in `App.tsx`** and add a nav link "Chatbot" (find how existing pages like Settings are routed + linked; mirror exactly).
- [ ] **Step 4: Verify.** `cd "C:/NEW FOLDER/Trusted-pep/admin" && bunx tsc --noEmit && bunx vite build` succeed.
- [ ] **Step 5: Commit**: `git add admin/src && git commit -m "Add admin Chatbot settings page"`

---

### Task 6: Deploy + verify (controller-run, gated)

- [ ] **Step 1:** Controller runs `apply-chat-settings.ts admin@trusted-pep.com` against prod (already done if controller ran it in Task 1).
- [ ] **Step 2:** Set the Gemini key as a storefront env var (bash): `printf '%s' "<USER_GEMINI_KEY>" | vercel env add GOOGLE_GENERATIVE_AI_API_KEY production` (run from the linked repo root).
- [ ] **Step 3:** Deploy storefront and admin (git-hidden CLI deploy).
- [ ] **Step 4: Manual verification:**
  - Floating bubble appears on `www.trusted-pep.com`; opens a panel.
  - Ask "What is retatrutide and what does it cost?" → accurate product answer with prices.
  - Ask "How does shipping work?" → FAQ answer.
  - Ask "What dose should I take?" → refuses, restates research-use-only.
  - Signed in, ask "Where is my order?" → returns the customer's order status. Signed out → asked to sign in.
  - Admin Chatbot page: toggle off → widget stops responding (or hides); switch model → still works.

## Notes for the implementer

- The production Supabase project is the only environment; the Task 1 migration runs once against it.
- Do not call the provider API during the build; the key is only needed at runtime.
- If `useChat`/streaming-response APIs differ from the snippets due to the installed AI SDK major version, follow the installed version's documented shape (check `node_modules/ai` and `node_modules/@ai-sdk/react`), keeping behavior identical.
