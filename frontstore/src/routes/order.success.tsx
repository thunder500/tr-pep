import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { useCart } from "@/storefront/cart";
import { SiteHeader } from "@/storefront/site-header";
import { SiteFooter } from "@/storefront/site-footer";
import { clearStoredVoucher } from "@/storefront/voucher";
import { trackPurchase } from "@/lib/pixel";

export const Route = createFileRoute("/order/success")({
  // Read ?order=TP-XXXX&value=..&cur=.. off the URL. value/cur drive the Meta
  // Pixel Purchase event (amount only). Missing/invalid values fall back safely.
  validateSearch: (
    search: Record<string, unknown>
  ): { order: string; value: number; cur: string } => ({
    order: typeof search.order === "string" ? search.order : "",
    value:
      typeof search.value === "number"
        ? search.value
        : typeof search.value === "string"
          ? Number(search.value) || 0
          : 0,
    cur: typeof search.cur === "string" ? search.cur : "usd",
  }),
  head: () => ({
    meta: [
      { title: "Order Confirmed | Trusted-pep" },
      { name: "description", content: "Your payment was received." },
    ],
  }),
  component: OrderSuccessRoute,
});

function OrderSuccessRoute() {
  const { order, value, cur } = Route.useSearch();
  const { clear } = useCart();

  // The order is paid; empty the cart now that the customer is back from Stripe.
  // Also fire the Meta Pixel Purchase event (amount + currency ONLY), deduped by
  // order number so a page refresh doesn't double-count.
  useEffect(() => {
    clear();
    // The voucher has been used on this order; drop it so it does not linger.
    clearStoredVoucher();
    if (value > 0 && order) {
      const key = `tp-purchase-fired-${order}`;
      try {
        if (sessionStorage.getItem(key)) return;
        sessionStorage.setItem(key, "1");
      } catch {
        /* if storage is unavailable, still fire once for this mount */
      }
      trackPurchase(value, (cur || "usd").toUpperCase());
    }
    // Run once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground font-display">
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-16">
        <div className="rounded-3xl border border-border/60 bg-card p-8 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/15 text-primary">
            <svg
              viewBox="0 0 24 24"
              className="h-8 w-8"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
            >
              <path d="M5 12l5 5L20 7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <h1 className="mt-6 text-3xl font-extrabold tracking-tight md:text-4xl">
            Thank you for your order
          </h1>
          <p className="mt-4 text-base text-foreground/90">
            {order ? (
              <>
                We have received your order{" "}
                <span className="font-bold text-primary">{order}</span>. Once your
                payment is confirmed we will ship it.
              </>
            ) : (
              <>We have received your order. Once your payment is confirmed we will ship it.</>
            )}
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            You can track this order anytime in your account.
          </p>
          <div className="mt-8">
            <Link
              to="/"
              className="inline-block rounded-full bg-primary px-6 py-3 text-sm font-bold uppercase tracking-wider text-primary-foreground hover:opacity-90"
            >
              Back to shop
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
