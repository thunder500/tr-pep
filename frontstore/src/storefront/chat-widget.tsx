/**
 * Floating chat widget — appears on every storefront page.
 *
 * Uses ai@7 / @ai-sdk/react useChat with the Chat + DefaultChatTransport
 * pattern. prepareSendMessagesRequest converts UIMessage[] to the plain
 * { role, content }[] shape our /api/chat endpoint expects and injects the
 * signed-in user's accessToken.
 *
 * Status values: 'ready' | 'submitted' | 'streaming' | 'error'
 * Messages: UIMessage[] where text lives in parts[].type === 'text'
 * Send: sendMessage({ text }) shorthand
 */

import { useState, useRef, useMemo, useEffect } from "react";
import { useChat, Chat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import type { UIMessage } from "ai";
import { MessageCircle, X, Send } from "lucide-react";
import { useAuth } from "@customer";
import brandMark from "@/assets/brand-mark.png";

// ---------------------------------------------------------------------------
// Session persistence — keep the conversation across reloads/navigation for
// 1 hour, then auto-expire (good for a shared/public computer).
// ---------------------------------------------------------------------------

const STORAGE_KEY = "tp-chat-session-v1";
const SESSION_TTL_MS = 60 * 60 * 1000; // 1 hour

function loadStoredMessages(): UIMessage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { ts?: number; messages?: UIMessage[] };
    if (!parsed.ts || Date.now() - parsed.ts > SESSION_TTL_MS) {
      window.localStorage.removeItem(STORAGE_KEY);
      return [];
    }
    return Array.isArray(parsed.messages) ? parsed.messages : [];
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// Message bubble sub-component
// ---------------------------------------------------------------------------

function MessageBubble({ message }: { message: UIMessage }) {
  const isUser = message.role === "user";

  // Extract text from v7 UIMessage parts
  const text = message.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join("");

  if (!text) return null;

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm leading-relaxed ${
          isUser
            ? "bg-primary text-primary-foreground rounded-br-sm"
            : "bg-muted text-foreground rounded-bl-sm"
        }`}
      >
        {text}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main widget
// ---------------------------------------------------------------------------

export function ChatWidget() {
  const { session } = useAuth();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [showGreeting, setShowGreeting] = useState(false);

  // Ref so prepareSendMessagesRequest always reads the latest token at
  // request time (not at Chat creation time).
  const accessTokenRef = useRef<string | undefined>(undefined);
  accessTokenRef.current = session?.access_token ?? undefined;

  // Stable Chat instance — created once per mount.
  // prepareSendMessagesRequest transforms UIMessage[] to the plain
  // { role, content }[] shape the /api/chat endpoint expects and appends
  // accessToken.
  const chat = useMemo(
    () =>
      new Chat({
        messages: loadStoredMessages(),
        transport: new DefaultChatTransport({
          api: "/api/chat",
          prepareSendMessagesRequest: ({ messages }) => ({
            body: {
              messages: messages.map((m) => ({
                role: m.role,
                content: m.parts
                  .filter(
                    (p): p is { type: "text"; text: string } =>
                      p.type === "text"
                  )
                  .map((p) => p.text)
                  .join(""),
              })),
              accessToken: accessTokenRef.current,
            },
          }),
        }),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const { messages, sendMessage, status, error } = useChat({ chat });

  const isLoading = status === "submitted" || status === "streaming";

  // Persist the conversation (with a timestamp) so it survives reloads and
  // navigation for SESSION_TTL_MS, then expires.
  useEffect(() => {
    if (typeof window === "undefined" || messages.length === 0) return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ ts: Date.now(), messages })
      );
    } catch {
      /* ignore quota/serialization errors */
    }
  }, [messages]);

  // Proactive greeting: a few seconds after landing, nudge the visitor to chat
  // (unless they already dismissed it or opened the chat this browser session).
  const GREETING_KEY = "tp-chat-greeted";
  useEffect(() => {
    if (typeof window === "undefined" || open) return;
    if (window.sessionStorage.getItem(GREETING_KEY) === "1") return;
    const t = setTimeout(() => {
      if (window.sessionStorage.getItem(GREETING_KEY) !== "1") setShowGreeting(true);
    }, 3500);
    return () => clearTimeout(t);
  }, [open]);

  const dismissGreeting = () => {
    setShowGreeting(false);
    try {
      window.sessionStorage.setItem(GREETING_KEY, "1");
    } catch {
      /* ignore */
    }
  };

  const openChat = () => {
    dismissGreeting();
    setOpen(true);
  };

  const handleSend = async () => {
    const text = input.trim();
    if (!text || isLoading) return;
    setInput("");
    await sendMessage({ text });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  return (
    <>
      {/* Attention pulse behind the button while greeting */}
      {showGreeting && !open && (
        <span
          aria-hidden
          className="pointer-events-none fixed bottom-6 left-6 z-40 h-14 w-14 animate-ping rounded-full bg-primary/40"
        />
      )}

      {/* Proactive greeting bubble */}
      {showGreeting && !open && (
        <div className="fixed bottom-24 left-6 z-50 max-w-[16rem]">
          <button
            type="button"
            onClick={openChat}
            className="flex items-start gap-2 rounded-2xl rounded-bl-sm border border-border bg-card px-4 py-3 text-left text-sm font-medium text-card-foreground shadow-xl transition-colors hover:border-primary"
          >
            <img src={brandMark} alt="" className="h-6 w-auto shrink-0" />
            <span>Hi! How can I help or assist you?</span>
          </button>
          <button
            type="button"
            onClick={dismissGreeting}
            aria-label="Dismiss"
            className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full border border-border bg-background text-muted-foreground shadow transition-colors hover:text-foreground"
          >
            <X size={11} />
          </button>
        </div>
      )}

      {/* Floating toggle button */}
      <button
        type="button"
        onClick={() => (open ? setOpen(false) : openChat())}
        className="fixed bottom-6 left-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-colors hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
        aria-label={open ? "Close chat" : "Open chat assistant"}
      >
        {open ? <X size={22} /> : <MessageCircle size={22} />}
      </button>

      {/* Chat panel */}
      {open && (
        <div className="fixed bottom-24 left-6 z-50 flex h-[480px] w-80 flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-xl sm:w-96">
          {/* Panel header */}
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div className="flex items-center gap-2">
              <img src={brandMark} alt="" className="h-6 w-auto" />
              <span className="text-sm font-semibold text-card-foreground">
                Trusted-pep Assistant
              </span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-muted-foreground hover:text-foreground transition-colors"
              aria-label="Close chat"
            >
              <X size={16} />
            </button>
          </div>

          {/* Message list */}
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {messages.length === 0 && !isLoading && (
              <div className="mt-8 text-center">
                <img src={brandMark} alt="" className="mx-auto mb-3 h-12 w-auto" />
                <p className="text-sm text-muted-foreground">
                  Ask about our products, shipping, or your orders.
                </p>
              </div>
            )}

            {messages.map((msg) => (
              <MessageBubble key={msg.id} message={msg} />
            ))}

            {isLoading && (
              <div className="flex justify-start">
                <div className="flex items-center gap-1 rounded-2xl rounded-bl-sm bg-muted px-3 py-2">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:0ms]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:150ms]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:300ms]" />
                </div>
              </div>
            )}

            {error && (
              <p className="text-center text-xs text-destructive">
                Something went wrong. Please try again.
              </p>
            )}
          </div>

          {/* Input row */}
          <div className="flex items-center gap-2 border-t border-border px-3 py-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask a question..."
              disabled={isLoading}
              className="flex-1 rounded-lg border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring disabled:opacity-50"
            />
            <button
              type="button"
              onClick={() => void handleSend()}
              disabled={isLoading || !input.trim()}
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
              aria-label="Send message"
            >
              <Send size={16} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
