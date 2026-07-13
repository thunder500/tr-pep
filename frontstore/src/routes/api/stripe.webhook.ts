import { createFileRoute } from "@tanstack/react-router";

// Stripe webhook endpoint: POST /api/stripe/webhook
//
// TanStack Start server route. This version (1.167) does not ship
// `createServerFileRoute`; instead a file route exposes a server handler via the
// `server.handlers` option, which the Start request handler dispatches with the
// raw Web `Request` (so we can read the raw body + the `stripe-signature`
// header). The handler logic lives in a server-only module that is dynamically
// imported here so its server-only imports (Bun SQL, Stripe) never reach the
// browser bundle.
export const Route = createFileRoute("/api/stripe/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { handleStripeWebhook } = await import("@/server/stripe-webhook");
        return handleStripeWebhook(request);
      },
    },
  },
});
