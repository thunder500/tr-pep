import { createFileRoute } from "@tanstack/react-router";

// POST /api/chat
//
// TanStack Start server route (v1.167). The handler logic lives in a
// server-only module that is dynamically imported so it never reaches the
// browser bundle (mirrors api/stripe.webhook.ts).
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
