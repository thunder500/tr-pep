import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth, AuthForm, supabaseBrowser } from "@customer";
import { useCart } from "@/storefront/cart";
import { ProductVial } from "@/storefront/product-vial";
import { SiteHeader } from "@/storefront/site-header";
import { SiteFooter } from "@/storefront/site-footer";
import { ProfileSection } from "@/storefront/account/profile-section";
import { AddressBookSection } from "@/storefront/account/address-book-section";
import { fetchProfile, type Profile } from "@/lib/profile";
import { sendAccountMessageFn } from "@/server/contact";

export const Route = createFileRoute("/account")({
  head: () => ({
    meta: [
      { title: "Your Account | Trusted-pep" },
      { name: "description", content: "View your orders and saved shipping details." },
    ],
  }),
  component: AccountRoute,
});

const fmt = (n: number) => `$${Number(n).toFixed(2)}`;

type OrderStatus = "pending_payment" | "paid" | "shipped" | "cancelled" | "completed";

type OrderItemRow = {
  id: string;
  product_slug: string;
  product_name: string;
  variant: string;
  unit_price: number;
  qty: number;
  line_total: number;
};

type OrderRow = {
  id: string;
  order_number: string;
  status: OrderStatus;
  total: number;
  created_at: string;
  tracking_number: string | null;
  order_items: OrderItemRow[];
};

const STATUS_BADGE: Record<OrderStatus, { label: string; className: string }> = {
  pending_payment: {
    label: "Pending payment",
    className: "bg-amber-500/15 text-amber-600",
  },
  paid: { label: "Paid", className: "bg-emerald-500/15 text-emerald-600" },
  shipped: { label: "Shipped", className: "bg-sky-500/15 text-sky-600" },
  cancelled: { label: "Cancelled", className: "bg-red-500/15 text-red-600" },
  completed: { label: "Completed", className: "bg-primary/15 text-primary" },
};

// Shopee-style purchase tabs -> which order statuses each one shows.
const ORDER_TABS: { key: string; label: string; match: (s: OrderStatus) => boolean }[] = [
  { key: "all", label: "All", match: () => true },
  { key: "topay", label: "To Pay", match: (s) => s === "pending_payment" },
  { key: "toship", label: "To Ship", match: (s) => s === "paid" },
  { key: "toreceive", label: "To Receive", match: (s) => s === "shipped" },
  { key: "completed", label: "Completed", match: (s) => s === "completed" },
  { key: "cancelled", label: "Cancelled", match: (s) => s === "cancelled" },
];

function Spinner() {
  return (
    <div className="flex flex-1 items-center justify-center py-24">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-primary" />
    </div>
  );
}

function AccountRoute() {
  const { user, loading, signOut } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground font-display">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12">
        {loading ? (
          <Spinner />
        ) : !user ? (
          <div className="mx-auto max-w-md">
            <h1 className="text-center text-2xl font-extrabold tracking-tight">
              Your account
            </h1>
            <p className="mt-2 mb-6 text-center text-sm text-muted-foreground">
              Sign in to see your orders and saved shipping details.
            </p>
            <AuthForm />
          </div>
        ) : (
          <SignedIn email={user.email ?? ""} userId={user.id} onSignOut={signOut} />
        )}
      </main>
      <SiteFooter />
    </div>
  );
}

function SignedIn({
  email,
  userId,
  onSignOut,
}: {
  email: string;
  userId: string;
  onSignOut: () => Promise<void>;
}) {
  const { addItem } = useCart();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [tab, setTab] = useState("all");

  useEffect(() => {
    fetchProfile(userId).then(setProfile).catch(() => setProfile(null));
  }, [userId]);

  useEffect(() => {
    let active = true;
    setOrdersLoading(true);
    setOrdersError(null);
    supabaseBrowser
      .from("orders")
      .select("*, order_items(*)")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setOrdersError(error.message);
        else setOrders((data ?? []) as OrderRow[]);
        setOrdersLoading(false);
      });
    return () => { active = false; };
  }, [userId]);

  function reorder(order: OrderRow) {
    for (const it of order.order_items) {
      addItem({ slug: it.product_slug, name: it.product_name, variant: it.variant, price: it.unit_price }, it.qty);
    }
    navigate({ to: "/cart" });
  }

  // Customer confirms delivery: server-side RPC only moves THIS user's own
  // shipped order to completed (see apply-order-completed.ts).
  async function markReceived(order: OrderRow) {
    const { data, error } = await supabaseBrowser.rpc("mark_order_received", {
      p_order_id: order.id,
    });
    if (!error && data === "completed") {
      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? { ...o, status: "completed" } : o))
      );
    }
  }

  const activeTab = ORDER_TABS.find((t) => t.key === tab) ?? ORDER_TABS[0];
  const visibleOrders = orders.filter((o) => activeTab.match(o.status));

  return (
    <div className="space-y-8">
      <section className="rounded-3xl border border-border/60 bg-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">Your account</h1>
            <p className="mt-1 text-sm text-muted-foreground">{email}</p>
          </div>
          <button type="button" onClick={() => void onSignOut()}
            className="rounded-full border border-border bg-secondary px-5 py-2.5 text-sm font-bold uppercase tracking-wider transition-colors hover:border-primary">
            Sign out
          </button>
        </div>
      </section>

      {profile && <ProfileSection profile={profile} onChange={setProfile} />}
      {profile && <AddressBookSection profile={profile} onChange={setProfile} />}

      <MessageAdminSection />

      <section className="space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-[0.2em] text-muted-foreground">My purchases</h2>

        {/* Status tabs (All / To Pay / To Ship / To Receive / Completed / Cancelled) */}
        <div className="flex gap-1 overflow-x-auto rounded-2xl border border-border/60 bg-card p-1">
          {ORDER_TABS.map((t) => {
            const count = orders.filter((o) => t.match(o.status)).length;
            const active = t.key === tab;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`shrink-0 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {t.label}
                {t.key !== "all" && count > 0 ? ` (${count})` : ""}
              </button>
            );
          })}
        </div>

        {ordersLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="h-7 w-7 animate-spin rounded-full border-2 border-border border-t-primary" />
          </div>
        ) : ordersError ? (
          <div className="rounded-2xl bg-destructive/10 p-4 text-sm text-destructive">We could not load your orders. {ordersError}</div>
        ) : visibleOrders.length === 0 ? (
          <div className="rounded-3xl border border-border/60 bg-card p-10 text-center">
            <p className="text-sm text-muted-foreground">
              {orders.length === 0 ? "You have not placed any orders yet." : "No orders in this tab."}
            </p>
          </div>
        ) : (
          <ul className="space-y-5">
            {visibleOrders.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                onReorder={() => reorder(order)}
                onReceived={() => void markReceived(order)}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

// Private message from the signed-in customer to the admin (lands in the admin Inbox).
function MessageAdminSection() {
  const { user, session } = useAuth();
  const [msg, setMsg] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function send() {
    const m = msg.trim();
    if (!m || sending) return;
    setSending(true);
    setErr(null);
    try {
      await sendAccountMessageFn({
        data: {
          message: m,
          name: user?.email ?? "",
          email: user?.email ?? "",
          accessToken: session?.access_token,
        },
      });
      setMsg("");
      setSent(true);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not send your message.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="rounded-3xl border border-border/60 bg-card p-6">
      <h2 className="text-sm font-bold uppercase tracking-[0.2em] text-muted-foreground">
        Message the team
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Send a private message to our team. We reply to your account email.
      </p>
      {sent ? (
        <div className="mt-4 rounded-2xl bg-primary/10 p-4 text-sm text-foreground/90">
          Message sent. We will get back to you soon.{" "}
          <button
            type="button"
            onClick={() => setSent(false)}
            className="font-semibold text-primary hover:underline"
          >
            Send another
          </button>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <textarea
            value={msg}
            onChange={(e) => setMsg(e.target.value)}
            rows={4}
            placeholder="How can we help?"
            className="w-full resize-y rounded-2xl border border-border bg-background/70 px-4 py-3 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none"
          />
          {err && <p className="text-sm text-destructive">{err}</p>}
          <button
            type="button"
            onClick={() => void send()}
            disabled={sending || !msg.trim()}
            className="rounded-full bg-primary px-6 py-2.5 text-sm font-bold uppercase tracking-wider text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {sending ? "Sending…" : "Send message"}
          </button>
        </div>
      )}
    </section>
  );
}

function OrderCard({
  order,
  onReorder,
  onReceived,
}: {
  order: OrderRow;
  onReorder: () => void;
  onReceived: () => void;
}) {
  const badge = STATUS_BADGE[order.status] ?? {
    label: order.status,
    className: "bg-secondary text-foreground/80",
  };
  const date = new Date(order.created_at).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  return (
    <li className="rounded-3xl border border-border/60 bg-card p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-base font-bold">{order.order_number}</p>
          <p className="mt-0.5 text-xs uppercase tracking-wider text-muted-foreground">
            {date}
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider ${badge.className}`}
        >
          {badge.label}
        </span>
      </div>

      <ul className="mt-4 space-y-2 border-t border-border/60 pt-4">
        {order.order_items.map((it) => (
          <li
            key={it.id}
            className="flex items-start justify-between gap-3 text-sm"
          >
            <div className="flex min-w-0 items-center gap-2">
              <ProductVial
                product={{ name: it.product_name, image: "", variants: [{ label: it.variant, price: Number(it.unit_price) }] }}
                selectedDose={it.variant}
                className="h-12 w-12 shrink-0 rounded-xl border border-border/60 bg-gradient-to-br from-white to-[oklch(0.92_0.02_150)]"
              />
              <div className="min-w-0">
                <p className="truncate font-medium">{it.product_name}</p>
                <p className="text-xs uppercase tracking-wider text-muted-foreground">
                  {it.variant} · ×{it.qty}
                </p>
              </div>
            </div>
            <span className="shrink-0 font-semibold">{fmt(it.line_total)}</span>
          </li>
        ))}
      </ul>

      {order.status === "shipped" && order.tracking_number && (
        <div className="mt-4 border-t border-border/60 pt-4 text-sm">
          <span className="text-muted-foreground">Tracking: </span>
          <span className="font-semibold">{order.tracking_number}</span>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
        <div className="text-sm">
          <span className="text-muted-foreground">Total </span>
          <span className="font-bold text-primary">{fmt(order.total)}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {order.status === "shipped" && (
            <button
              type="button"
              onClick={onReceived}
              className="rounded-full border border-primary px-5 py-2.5 text-sm font-bold uppercase tracking-wider text-primary transition hover:bg-primary/10"
            >
              Order Received
            </button>
          )}
          <button
            type="button"
            onClick={onReorder}
            className="rounded-full bg-primary px-5 py-2.5 text-sm font-bold uppercase tracking-wider text-primary-foreground transition hover:opacity-90"
          >
            Buy Again
          </button>
        </div>
      </div>
    </li>
  );
}
