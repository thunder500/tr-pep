import { useContext, useEffect, useState } from "react";
import { Mail, Trash2 } from "lucide-react";
import { listContactMessages, markMessageRead, deleteContactMessage } from "../lib/api";
import type { ContactMessage } from "../lib/types";
import { InboxContext } from "../inbox-context";

const fmtDate = (s: string) =>
  new Date(s).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

export function Inbox() {
  const { refreshUnread } = useContext(InboxContext);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setMessages(await listContactMessages());
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const toggle = async (m: ContactMessage) => {
    setOpenId((cur) => (cur === m.id ? null : m.id));
    if (!m.is_read) {
      try {
        await markMessageRead(m.id);
        setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, is_read: true } : x)));
        refreshUnread();
      } catch {
        /* ignore; badge will resync on next poll */
      }
    }
  };

  const remove = async (m: ContactMessage) => {
    if (!window.confirm("Delete this message? This cannot be undone.")) return;
    try {
      await deleteContactMessage(m.id);
      setMessages((prev) => prev.filter((x) => x.id !== m.id));
      if (!m.is_read) refreshUnread();
    } catch (e: unknown) {
      setError((e as Error).message);
    }
  };

  const unread = messages.filter((m) => !m.is_read).length;

  return (
    <div className="max-w-3xl">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Inbox</h1>
        <span className="text-sm text-slate-500">
          {messages.length} message{messages.length === 1 ? "" : "s"} · {unread} unread
        </span>
      </div>

      {error && <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      {loading ? (
        <div className="text-slate-500">Loading…</div>
      ) : messages.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-slate-500">
          No messages yet. Submissions from the storefront Contact form appear here.
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {messages.map((m) => {
            const open = openId === m.id;
            return (
              <li
                key={m.id}
                className={`rounded-xl border bg-white ${
                  m.is_read ? "border-slate-200" : "border-emerald-300 bg-emerald-50/40"
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggle(m)}
                  className="flex w-full items-start justify-between gap-4 p-4 text-left"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {!m.is_read && (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
                      )}
                      <span
                        className={`truncate font-semibold ${
                          m.is_read ? "text-slate-700" : "text-slate-900"
                        }`}
                      >
                        {m.name}
                      </span>
                      <span className="truncate text-sm text-slate-400">{m.email}</span>
                      {m.user_id && (
                        <span className="shrink-0 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                          Customer
                        </span>
                      )}
                    </div>
                    {!open && <p className="mt-1 truncate text-sm text-slate-500">{m.message}</p>}
                  </div>
                  <span className="shrink-0 text-xs text-slate-400">{fmtDate(m.created_at)}</span>
                </button>
                {open && (
                  <div className="border-t border-slate-100 px-4 py-4">
                    <p className="whitespace-pre-wrap text-sm text-slate-700">{m.message}</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <a
                        href={`mailto:${m.email}?subject=${encodeURIComponent(
                          "Re: your message to Trusted-pep"
                        )}`}
                        className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
                      >
                        <Mail size={14} /> Reply by email
                      </a>
                      <button
                        type="button"
                        onClick={() => remove(m)}
                        className="inline-flex items-center gap-2 rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                      >
                        <Trash2 size={14} /> Delete
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
