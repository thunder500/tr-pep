import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { X, ShoppingBag } from "lucide-react";
import { useCart } from "./cart";
import { ProductVial } from "./product-vial";
import { listProductsFn } from "@/server/store";
import { getStoreSettingsFn } from "@/server/settings";
import { validateVoucherFn } from "@/server/vouchers";
import { getStoredVoucher, type StoredVoucher } from "./voucher";
import {
  shippingFor,
  SHIPPING_FEE,
  FREE_SHIPPING_THRESHOLD,
} from "./payment-config";
import type { Product } from "@/lib/products";

const fmt = (n: number) => `$${n.toFixed(2)}`;

// Slide-out mini-cart. Opens automatically when a product is added (via the cart
// provider), shows recommended add-ons at the top, a "before you go" upsell, the
// voucher discount, and a checkout button. Replaces the trip to the /cart page.
export function CartDrawer() {
  const { items, total, count, open, closeCart, addItem, updateQty, removeItem } =
    useCart();

  const [products, setProducts] = useState<Product[]>([]);
  const [shippingFee, setShippingFee] = useState(SHIPPING_FEE);
  const [freeThreshold, setFreeThreshold] = useState(FREE_SHIPPING_THRESHOLD);
  const [voucher, setVoucher] = useState<StoredVoucher | null>(null);

  // Lazily load products (for recommendations) + live settings + voucher the
  // first time the drawer opens.
  useEffect(() => {
    if (!open) return;
    if (products.length === 0) {
      listProductsFn()
        .then((p) => setProducts(p as Product[]))
        .catch(() => {});
      getStoreSettingsFn()
        .then((s) => {
          setShippingFee(s.shipping_fee);
          setFreeThreshold(s.free_shipping_threshold);
        })
        .catch(() => {});
    }
    const stored = getStoredVoucher();
    if (stored) {
      setVoucher(stored);
      validateVoucherFn({ data: { code: stored.code } })
        .then(setVoucher)
        .catch(() => {});
    }
  }, [open, products.length]);

  // Lock body scroll while the drawer is open.
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const cartSlugs = useMemo(() => new Set(items.map((i) => i.slug)), [items]);
  const recommended = useMemo(
    () =>
      products
        .filter((p) => p.category === "Supplies" && !cartSlugs.has(p.slug) && !p.outOfStock)
        .slice(0, 3),
    [products, cartSlugs]
  );
  const beforeYouGo = useMemo(
    () =>
      products.find(
        (p) =>
          !cartSlugs.has(p.slug) &&
          p.category !== "Supplies" &&
          !p.outOfStock &&
          !recommended.some((r) => r.slug === p.slug)
      ) ?? null,
    [products, cartSlugs, recommended]
  );

  const subtotal = total;
  const shipping = shippingFor(subtotal, shippingFee, freeThreshold);
  const discount = voucher
    ? Math.round(subtotal * (voucher.percent / 100) * 100) / 100
    : 0;
  const grandTotal = Math.round((subtotal - discount + shipping) * 100) / 100;
  const remaining = Math.max(0, freeThreshold - subtotal);
  const progress = freeThreshold > 0 ? Math.min(100, Math.round((subtotal / freeThreshold) * 100)) : 100;

  return (
    <>
      <div
        onClick={closeCart}
        aria-hidden="true"
        className={`fixed inset-0 z-50 bg-black/60 transition-opacity duration-300 ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />
      <aside
        role="dialog"
        aria-label="Shopping cart"
        className={`fixed right-0 top-0 z-50 flex h-[100dvh] w-full max-w-md flex-col bg-background text-foreground font-display shadow-2xl transition-transform duration-300 ease-out ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-border/60 px-5 py-4">
          <h2 className="text-sm font-bold uppercase tracking-[0.2em]">
            Cart <span className="text-muted-foreground">({count})</span>
          </h2>
          <button
            type="button"
            onClick={closeCart}
            aria-label="Close cart"
            className="rounded-full p-1.5 hover:bg-secondary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
            <ShoppingBag className="h-10 w-10 text-muted-foreground" />
            <p className="font-semibold">Your cart is empty</p>
            <button
              type="button"
              onClick={closeCart}
              className="rounded-full bg-primary px-6 py-3 text-sm font-bold uppercase tracking-wider text-primary-foreground hover:opacity-90"
            >
              Browse products
            </button>
          </div>
        ) : (
          <>
            <div className="border-b border-border/60 px-5 py-3">
              <p className="text-xs text-muted-foreground">
                {remaining > 0 ? (
                  <>
                    Add <span className="font-semibold text-foreground">{fmt(remaining)}</span> more
                    for free shipping.
                  </>
                ) : (
                  <span className="font-semibold text-primary">
                    Your order qualifies for free shipping.
                  </span>
                )}
              </p>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-500"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              {recommended.length > 0 && (
                <div className="border-b border-border/60 px-5 py-4">
                  <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                    You may also need
                  </p>
                  <div className="flex gap-3 overflow-x-auto pb-1">
                    {recommended.map((p) => {
                      const v = p.variants[0];
                      return (
                        <div
                          key={p.slug}
                          className="flex w-36 shrink-0 flex-col rounded-xl border border-border/60 bg-card p-3"
                        >
                          <ProductVial
                            product={p}
                            className="mx-auto h-20 w-20 rounded-lg border border-border/60 bg-white p-1"
                          />
                          <p className="mt-2 truncate text-xs font-semibold">{p.name}</p>
                          <div className="mt-2 flex items-center justify-between">
                            <span className="text-xs font-bold text-primary">{fmt(v.price)}</span>
                            <button
                              type="button"
                              onClick={() =>
                                addItem(
                                  { slug: p.slug, name: p.name, variant: v.label, price: v.price },
                                  1
                                )
                              }
                              className="rounded-full bg-primary px-3 py-1 text-[11px] font-bold uppercase text-primary-foreground hover:opacity-90"
                            >
                              Add
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <ul className="divide-y divide-border/50 px-5">
                {items.map((item) => (
                  <li key={`${item.slug}-${item.variant}`} className="flex gap-3 py-4">
                    <ProductVial
                      product={{
                        name: item.name,
                        image: "",
                        variants: [{ label: item.variant, price: item.price }],
                      }}
                      selectedDose={item.variant}
                      className="h-16 w-16 shrink-0 rounded-xl border border-border/60 bg-gradient-to-br from-white to-[oklch(0.92_0.02_150)]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="truncate text-sm font-semibold">{item.name}</h3>
                        <button
                          type="button"
                          onClick={() => removeItem(item.slug, item.variant)}
                          aria-label={`Remove ${item.name}`}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="text-xs uppercase tracking-wider text-muted-foreground">
                        {item.variant}
                      </p>
                      <div className="mt-2 flex items-center justify-between">
                        <div className="flex items-center rounded-full border border-border bg-secondary">
                          <button
                            type="button"
                            onClick={() => updateQty(item.slug, item.variant, item.qty - 1)}
                            className="px-2.5 py-1 text-base font-bold leading-none hover:text-primary"
                            aria-label="Decrease quantity"
                          >
                            −
                          </button>
                          <span className="w-7 text-center text-sm font-semibold">{item.qty}</span>
                          <button
                            type="button"
                            onClick={() => updateQty(item.slug, item.variant, item.qty + 1)}
                            className="px-2.5 py-1 text-base font-bold leading-none hover:text-primary"
                            aria-label="Increase quantity"
                          >
                            +
                          </button>
                        </div>
                        <span className="text-sm font-bold text-primary">
                          {fmt(item.price * item.qty)}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              {beforeYouGo &&
                (() => {
                  const v = beforeYouGo.variants[0];
                  return (
                    <div className="border-t border-border/60 px-5 py-4">
                      <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                        Before you go...
                      </p>
                      <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-card p-3">
                        <ProductVial
                          product={beforeYouGo}
                          className="h-16 w-16 shrink-0 rounded-lg border border-border/60 bg-white p-1"
                        />
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-sm font-semibold">{beforeYouGo.name}</h3>
                          <p className="line-clamp-2 text-xs text-muted-foreground">
                            {beforeYouGo.tagline}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            addItem(
                              {
                                slug: beforeYouGo.slug,
                                name: beforeYouGo.name,
                                variant: v.label,
                                price: v.price,
                              },
                              1
                            )
                          }
                          className="shrink-0 rounded-full bg-primary px-4 py-2 text-xs font-bold uppercase text-primary-foreground hover:opacity-90"
                        >
                          Add {fmt(v.price)}
                        </button>
                      </div>
                    </div>
                  );
                })()}
            </div>

            <div className="border-t border-border/60 px-5 py-4">
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="font-semibold">{fmt(subtotal)}</span>
                </div>
                {discount > 0 && voucher && (
                  <div className="flex justify-between text-primary">
                    <span>
                      Voucher {voucher.code} ({voucher.percent}% off)
                    </span>
                    <span className="font-semibold">-{fmt(discount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Shipping</span>
                  <span className="font-semibold">{shipping === 0 ? "Free" : fmt(shipping)}</span>
                </div>
                <div className="flex justify-between border-t border-border/60 pt-2 text-base">
                  <span className="font-bold">Total</span>
                  <span className="font-bold text-primary">{fmt(grandTotal)}</span>
                </div>
              </div>
              <Link
                to="/checkout"
                onClick={closeCart}
                className="mt-4 block rounded-full bg-primary px-6 py-3.5 text-center text-sm font-bold uppercase tracking-wider text-primary-foreground hover:opacity-90"
              >
                Checkout
              </Link>
              <button
                type="button"
                onClick={closeCart}
                className="mt-2 block w-full text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:text-primary"
              >
                Continue shopping
              </button>
            </div>
          </>
        )}
      </aside>
    </>
  );
}
