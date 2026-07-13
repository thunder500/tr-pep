import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useCart } from "@/storefront/cart";
import { ProductVial } from "@/storefront/product-vial";
import { SiteHeader } from "@/storefront/site-header";
import { SiteFooter } from "@/storefront/site-footer";
import {
  SHIPPING_FEE,
  FREE_SHIPPING_THRESHOLD,
  shippingFor,
} from "@/storefront/payment-config";
import { getStoreSettingsFn } from "@/server/settings";
import { listProductsFn } from "@/server/store";
import { validateVoucherFn } from "@/server/vouchers";
import { getStoredVoucher, type StoredVoucher } from "@/storefront/voucher";
import { type Product } from "@/lib/products";

export const Route = createFileRoute("/cart")({
  head: () => ({
    meta: [
      { title: "Your Cart | Trusted-pep" },
      { name: "description", content: "Review the research compounds in your cart." },
    ],
  }),
  loader: () => listProductsFn(),
  component: CartRoute,
});

const fmt = (n: number) => `$${n.toFixed(2)}`;

function CartRoute() {
  const { items, count, total, updateQty, removeItem, addItem } = useCart();
  const products = Route.useLoaderData() as Product[];
  const cartSlugs = new Set(items.map((i) => i.slug));
  // Cross-sell reconstitution supplies (bac water, etc.) that aren't in the cart yet.
  const recommended = products
    .filter((p) => p.category === "Supplies" && !cartSlugs.has(p.slug))
    .slice(0, 3);

  // Live shipping fee/threshold from store_settings; falls back to the
  // payment-config defaults if the fetch fails.
  const [shippingFee, setShippingFee] = useState(SHIPPING_FEE);
  const [freeThreshold, setFreeThreshold] = useState(FREE_SHIPPING_THRESHOLD);
  const [voucher, setVoucher] = useState<StoredVoucher | null>(null);

  useEffect(() => {
    let active = true;
    getStoreSettingsFn()
      .then((s) => {
        if (!active) return;
        setShippingFee(s.shipping_fee);
        setFreeThreshold(s.free_shipping_threshold);
      })
      .catch(() => {
        /* keep defaults */
      });
    return () => {
      active = false;
    };
  }, []);

  // Load any captured voucher (e.g. from the landing page) and re-validate it so
  // an expired code drops off. The server re-checks again at checkout regardless.
  useEffect(() => {
    const stored = getStoredVoucher();
    if (!stored) return;
    setVoucher(stored);
    validateVoucherFn({ data: { code: stored.code } })
      .then((v) => setVoucher(v))
      .catch(() => {});
  }, []);

  const subtotal = total;
  const shipping = shippingFor(subtotal, shippingFee, freeThreshold);
  const discount = voucher
    ? Math.round(subtotal * (voucher.percent / 100) * 100) / 100
    : 0;
  const grandTotal = Math.round((subtotal - discount + shipping) * 100) / 100;
  const remaining = Math.max(0, freeThreshold - subtotal);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground font-display">
      <SiteHeader />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-12">
        <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">Your Cart</h1>

        {items.length === 0 ? (
          <div className="mt-10 rounded-3xl border border-border/60 bg-card p-12 text-center">
            <p className="text-lg font-semibold">Your cart is empty.</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Browse our research-grade compounds and add something to get started.
            </p>
            <Link
              to="/"
              className="mt-6 inline-block rounded-full bg-primary px-6 py-3 text-sm font-bold uppercase tracking-wider text-primary-foreground hover:opacity-90"
            >
              Browse products
            </Link>
          </div>
        ) : (
          <>
          <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_22rem]">
            {/* Line items */}
            <ul className="space-y-4">
              {items.map((item) => (
                <li
                  key={`${item.slug}-${item.variant}`}
                  className="flex flex-wrap items-center gap-4 rounded-2xl border border-border/60 bg-card p-4"
                >
                  <ProductVial
                    product={{ name: item.name, image: "", variants: [{ label: item.variant, price: item.price }] }}
                    selectedDose={item.variant}
                    className="h-16 w-16 shrink-0 rounded-xl border border-border/60 bg-gradient-to-br from-white to-[oklch(0.92_0.02_150)]"
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-base font-semibold">{item.name}</h3>
                    <p className="mt-0.5 text-xs uppercase tracking-wider text-muted-foreground">
                      {item.variant}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {fmt(item.price)} each
                    </p>
                  </div>

                  {/* Quantity stepper */}
                  <div className="flex items-center rounded-full border border-border bg-secondary">
                    <button
                      type="button"
                      onClick={() => updateQty(item.slug, item.variant, item.qty - 1)}
                      className="px-3 py-1.5 text-base font-bold leading-none hover:text-primary"
                      aria-label={`Decrease quantity of ${item.name}`}
                    >
                      −
                    </button>
                    <span className="w-8 text-center text-sm font-semibold">{item.qty}</span>
                    <button
                      type="button"
                      onClick={() => updateQty(item.slug, item.variant, item.qty + 1)}
                      className="px-3 py-1.5 text-base font-bold leading-none hover:text-primary"
                      aria-label={`Increase quantity of ${item.name}`}
                    >
                      +
                    </button>
                  </div>

                  <div className="w-20 text-right text-base font-bold text-primary">
                    {fmt(item.price * item.qty)}
                  </div>

                  <button
                    type="button"
                    onClick={() => removeItem(item.slug, item.variant)}
                    className="text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:text-destructive"
                    aria-label={`Remove ${item.name} from cart`}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>

            {/* Summary */}
            <aside className="h-fit rounded-3xl border border-border/60 bg-card p-6">
              <h2 className="text-sm font-bold uppercase tracking-[0.2em] text-muted-foreground">
                Order Summary
              </h2>
              <div className="mt-4 space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Subtotal ({count} items)</span>
                  <span className="font-semibold">{fmt(subtotal)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Shipping</span>
                  <span className="font-semibold">
                    {shipping === 0 ? "Free" : fmt(shipping)}
                  </span>
                </div>
                {discount > 0 && voucher && (
                  <div className="flex items-center justify-between text-primary">
                    <span>
                      Voucher {voucher.code} ({voucher.percent}% off)
                    </span>
                    <span className="font-semibold">-{fmt(discount)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between border-t border-border/60 pt-3 text-base">
                  <span className="font-bold">Total</span>
                  <span className="font-bold text-primary">{fmt(grandTotal)}</span>
                </div>
              </div>

              <p className="mt-4 text-xs text-muted-foreground">
                {remaining > 0
                  ? `Flat ${fmt(shippingFee)} shipping. Add ${fmt(remaining)} more for free shipping over ${fmt(freeThreshold)}.`
                  : `You qualify for free shipping (orders over ${fmt(freeThreshold)}).`}
              </p>

              <Link
                to="/checkout"
                className="mt-6 block rounded-full bg-primary px-6 py-3 text-center text-sm font-bold uppercase tracking-wider text-primary-foreground hover:opacity-90"
              >
                Proceed to Checkout
              </Link>
              <Link
                to="/"
                className="mt-3 block text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:text-primary"
              >
                Continue shopping
              </Link>
            </aside>
          </div>

          {recommended.length > 0 && (
            <section className="mt-12">
              <h2 className="text-sm font-bold uppercase tracking-[0.2em] text-muted-foreground">
                Recommended add-ons
              </h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                {recommended.map((p) => {
                  const v = p.variants[0];
                  return (
                    <div
                      key={p.slug}
                      className="flex flex-col rounded-2xl border border-border/60 bg-card p-4"
                    >
                      <ProductVial
                        product={p}
                        className="mx-auto h-28 w-28 rounded-xl border border-border/60 bg-white p-1"
                      />
                      <h3 className="mt-3 text-sm font-semibold">{p.name}</h3>
                      <p className="line-clamp-2 text-xs text-muted-foreground">{p.tagline}</p>
                      <div className="mt-3 flex items-center justify-between">
                        <span className="text-sm font-bold text-primary">{fmt(v.price)}</span>
                        <button
                          type="button"
                          onClick={() =>
                            addItem(
                              { slug: p.slug, name: p.name, variant: v.label, price: v.price },
                              1
                            )
                          }
                          className="rounded-full bg-primary px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-primary-foreground hover:opacity-90"
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
          </>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
