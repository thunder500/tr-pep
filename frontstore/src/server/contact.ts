import { createServerFn } from "@tanstack/react-start";
import { getAnonClient } from "@/lib/supabase/server";
import { verifyUserId } from "@/server/orders";

// Make.com webhook that receives every new message as structured JSON so a
// scenario can forward it by email. Overridable via env; falls back to the
// configured hook. SERVER ONLY.
const MAKE_WEBHOOK =
  process.env.MAKE_CONTACT_WEBHOOK_URL ||
  "https://hook.eu1.make.com/unv2v9x3k8jrqya1d452xmzdkfers5ml";

// Human-readable timestamp for the notification email (UTC, labeled).
function nowReadable(): string {
  return (
    new Date().toLocaleString("en-US", {
      timeZone: "UTC",
      month: "long",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }) + " UTC"
  );
}

// Fire-and-forget notification. A webhook failure must never break the customer's
// submission, so all errors are swallowed.
async function notifyMake(payload: Record<string, unknown>): Promise<void> {
  if (!MAKE_WEBHOOK) return;
  try {
    await fetch(MAKE_WEBHOOK, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    /* ignore webhook errors */
  }
}

// Stores a Contact-form submission into contact_messages (anon INSERT is allowed
// by RLS). It then appears in the admin Inbox. SERVER ONLY.
export type ContactInput = { name: string; email: string; message: string };

export const sendContactMessageFn = createServerFn({ method: "POST" })
  .inputValidator((d: ContactInput) => d)
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const name = (data.name ?? "").trim();
    const email = (data.email ?? "").trim();
    const message = (data.message ?? "").trim();

    if (!name || !email || !message) {
      throw new Error("Please fill in your name, email, and message.");
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Please enter a valid email address.");
    }
    if (message.length > 5000) {
      throw new Error("Message is too long (5000 characters max).");
    }

    const supabase = getAnonClient();
    const { error } = await supabase
      .from("contact_messages")
      .insert({ name, email, message });
    if (error) throw new Error(error.message);

    await notifyMake({
      source: "contact_form",
      name,
      email,
      message,
      submitted_at: nowReadable(),
    });

    return { ok: true };
  });

// Private message from a SIGNED-IN customer to the admin, attributed to their
// verified user_id. Shows in the admin Inbox tagged as a registered customer.
export const sendAccountMessageFn = createServerFn({ method: "POST" })
  .inputValidator(
    (d: { message: string; name?: string; email?: string; accessToken?: string }) => d
  )
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const message = (data.message ?? "").trim();
    if (!message) throw new Error("Please enter a message.");
    if (message.length > 5000) throw new Error("Message is too long (5000 characters max).");

    const supabase = getAnonClient();
    const userId = await verifyUserId(supabase, data.accessToken);
    if (!userId) throw new Error("Please sign in to send a message.");

    const name = (data.name ?? "").trim() || "Account holder";
    const email = (data.email ?? "").trim() || "";
    const { error } = await supabase.from("contact_messages").insert({
      name,
      email,
      message,
      user_id: userId,
    });
    if (error) throw new Error(error.message);

    await notifyMake({
      source: "account_message",
      name,
      email,
      message,
      user_id: userId,
      submitted_at: nowReadable(),
    });

    return { ok: true };
  });
