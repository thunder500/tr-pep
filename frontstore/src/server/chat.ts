/**
 * Server-only chat module for the /api/chat endpoint.
 *
 * Reads chat_settings via the anon client (public-read RLS), builds a system
 * prompt from the live product catalog + store basics + FAQ, optionally fetches
 * the signed-in user's orders when the message is order-related, then streams a
 * response via the Vercel AI SDK (ai@7.x).
 *
 * Streaming method: result.toUIMessageStreamResponse() (available in ai v7,
 * though deprecated in favour of the standalone createUIMessageStreamResponse +
 * toUIMessageStream helpers; still fully functional and simplest to use here).
 *
 * NEVER imported by client-side code — only via dynamic import() in
 * src/routes/api/chat.ts.
 */

import { createClient } from "@supabase/supabase-js";
import { streamText } from "ai";
import { google, createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { getAnonClient, getServiceClient } from "@/lib/supabase/server";
import { listProducts } from "@/lib/products-repo";
import { readStoreSettings } from "@/server/settings";
import {
  compactCatalog,
  isOrderQuestion,
  buildSystemPrompt,
  type ChatProduct,
} from "@/server/chat-helpers";

// ---------------------------------------------------------------------------
// Provider resolution
// ---------------------------------------------------------------------------

// OpenAI-compatible providers share one API shape; only the baseURL differs.
// OpenRouter proxies virtually every model (Claude, Gemini, GPT, Llama, ...),
// so a single OpenRouter key unlocks any LLM.
const OPENAI_COMPAT: Record<string, string | undefined> = {
  openai: undefined,
  groq: "https://api.groq.com/openai/v1",
  mistral: "https://api.mistral.ai/v1",
  openrouter: "https://openrouter.ai/api/v1",
  deepseek: "https://api.deepseek.com",
  xai: "https://api.x.ai/v1",
  together: "https://api.together.xyz/v1",
};

function resolveModel(provider: string, modelId: string, apiKey: string) {
  const key = apiKey.trim();
  if (provider === "google") {
    const client = key ? createGoogleGenerativeAI({ apiKey: key }) : google;
    return client(modelId);
  }
  if (Object.prototype.hasOwnProperty.call(OPENAI_COMPAT, provider)) {
    const client = createOpenAI({
      apiKey: key || process.env.OPENAI_API_KEY || "",
      baseURL: OPENAI_COMPAT[provider],
    });
    return client(modelId);
  }
  return google(modelId);
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const MAX_MESSAGES = 20;
const MAX_CONTENT_LENGTH = 50_000;

// ---------------------------------------------------------------------------
// Handler
// ---------------------------------------------------------------------------

export async function handleChat(request: Request): Promise<Response> {
  try {
    const anon = getAnonClient();

    // 1. Read chat_settings via the service role — includes the write-only
    //    api_key column, which anon/authenticated may not SELECT.
    const { data: settings, error: settingsError } = await getServiceClient()
      .from("chat_settings")
      .select("enabled, provider, model, persona, api_key")
      .eq("id", 1)
      .maybeSingle();

    if (settingsError || !settings) {
      return new Response(
        JSON.stringify({ error: "Chat configuration unavailable." }),
        { status: 503, headers: { "Content-Type": "application/json" } }
      );
    }

    if (!settings.enabled) {
      return new Response(
        JSON.stringify({ error: "Chat is currently unavailable." }),
        { status: 503, headers: { "Content-Type": "application/json" } }
      );
    }

    // 2. Parse request body.
    const body = (await request.json()) as {
      messages?: Array<{ role: string; content: string }>;
      accessToken?: string;
    };

    const rawMessages = Array.isArray(body?.messages) ? body.messages : [];
    const accessToken: string | undefined = body?.accessToken;

    // Abuse guard: reject absurdly large payloads.
    const totalLen = rawMessages.reduce(
      (n, m) => n + (typeof m.content === "string" ? m.content.length : 0),
      0
    );
    if (totalLen > MAX_CONTENT_LENGTH) {
      return new Response(JSON.stringify({ error: "Message too long." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Cap to last MAX_MESSAGES and allow only user/assistant roles.
    const messages = rawMessages
      .filter(
        (m): m is { role: "user" | "assistant"; content: string } =>
          (m.role === "user" || m.role === "assistant") &&
          typeof m.content === "string"
      )
      .slice(-MAX_MESSAGES);

    const lastUserMessage =
      [...messages].reverse().find((m) => m.role === "user")?.content ?? "";

    // 3. Build product catalog string (RLS already hides draft/unpublished rows).
    const products = await listProducts();
    const catalog = compactCatalog(
      products.map((p): ChatProduct => ({
        name: p.name,
        tagline: p.tagline,
        category: p.category ?? null,
        variants: p.variants,
      }))
    );

    // 4. Build storeBasics from live settings.
    const storeSettings = await readStoreSettings(anon);
    const storeBasics = [
      "All products are for Research Use Only (RUO). Not for human or veterinary use.",
      `Shipping fee: $${storeSettings.shipping_fee}. Free shipping on orders over $${storeSettings.free_shipping_threshold}.`,
      "Payment: credit/debit card via Stripe at checkout.",
    ].join("\n");

    // 5. Fixed FAQ knowledge block.
    const faq = [
      "Shipping: orders ship within 1-2 business days. Domestic US delivery typically 3-5 business days.",
      "Payment: card via Stripe. No crypto, Zelle, or CashApp for standard orders.",
      "All products are research-use-only reagents. No dosing or medical guidance is provided.",
      "For order issues or questions, contact support via the Contact page on the website.",
    ].join("\n");

    // 6. Optional: fetch the signed-in user's recent orders when relevant.
    let orders: string | undefined;
    if (accessToken && isOrderQuestion(lastUserMessage)) {
      try {
        const userClient = createClient(
          process.env.VITE_SUPABASE_URL!,
          process.env.VITE_SUPABASE_ANON_KEY!,
          {
            global: { headers: { Authorization: `Bearer ${accessToken}` } },
            auth: { persistSession: false },
          }
        );
        const { data: orderRows } = await userClient
          .from("orders")
          .select("order_number, status, total, tracking_number")
          .order("created_at", { ascending: false })
          .limit(5);

        if (Array.isArray(orderRows) && orderRows.length > 0) {
          orders = (
            orderRows as Array<{
              order_number: string;
              status: string;
              total: number;
              tracking_number?: string | null;
            }>
          )
            .map(
              (o) =>
                `Order ${o.order_number}: status=${o.status}, total=$${o.total}${
                  o.tracking_number ? `, tracking=${o.tracking_number}` : ""
                }`
            )
            .join("\n");
        }
      } catch {
        // Silently omit order context on any error.
      }
    }

    // 7. Build system prompt.
    const systemPrompt = buildSystemPrompt({
      catalog,
      faq,
      storeBasics,
      persona: settings.persona ?? "",
      orders,
    });

    // 8. Resolve model from chat_settings.
    const model = resolveModel(
      settings.provider ?? "google",
      settings.model ?? "gemini-2.0-flash",
      (settings as { api_key?: string }).api_key ?? ""
    );

    // 9. Stream via AI SDK.
    //    `instructions` is the v7 name for the system prompt (replaces `system`).
    //    `toUIMessageStreamResponse()` is deprecated in v7 but still functional;
    //    it matches the format expected by useChat from @ai-sdk/react.
    const result = streamText({
      model,
      instructions: systemPrompt,
      messages,
    });

    return result.toUIMessageStreamResponse();
  } catch (err) {
    console.error("[chat] Error:", err);
    return new Response(
      JSON.stringify({ error: "Something went wrong. Please try again." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
