import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useCart } from "@/storefront/cart";
import { ProductVial } from "@/storefront/product-vial";
import { useAuth, AuthForm } from "@customer";
import { SiteHeader } from "@/storefront/site-header";
import { SiteFooter } from "@/storefront/site-footer";
import {
  shippingFor,
  SHIPPING_FEE,
  FREE_SHIPPING_THRESHOLD,
} from "@/storefront/payment-config";
import { createCheckoutSessionFn } from "@/server/stripe";
import { validateVoucherFn } from "@/server/vouchers";
import { getStoredVoucher, type StoredVoucher } from "@/storefront/voucher";
import { trackInitiateCheckout } from "@/lib/pixel";
import { getStoreSettingsFn } from "@/server/settings";
import { fetchProfile, saveAddresses } from "@/lib/profile";
import {
  addAddress,
  getDefault,
  MAX_ADDRESSES,
  type Address,
  type AddressDraft,
} from "@/storefront/address-book";
import { AddressForm } from "@/storefront/account/address-form";

export const Route = createFileRoute("/checkout")({
  head: () => ({
    meta: [
      { title: "Checkout | Trusted-pep" },
      { name: "description", content: "Complete your research compound order." },
    ],
  }),
  component: CheckoutRoute,
});

const fmt = (n: number) => `$${n.toFixed(2)}`;

function CheckoutRoute() {
  const { items, total } = useCart();
  const { user, session, loading } = useAuth();

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [addingNew, setAddingNew] = useState(false);
  const [emailField, setEmailField] = useState("");
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailField.trim());

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [researchPurpose, setResearchPurpose] = useState("");
  const [ruoAck, setRuoAck] = useState(false);
  const [tosAgree, setTosAgree] = useState(false);
  const [voucher, setVoucher] = useState<StoredVoucher | null>(null);

  // Load any captured voucher and re-validate it so an expired or removed code
  // drops off before payment. The server re-checks again at checkout regardless.
  useEffect(() => {
    const stored = getStoredVoucher();
    if (!stored) return;
    setVoucher(stored);
    validateVoucherFn({ data: { code: stored.code } })
      .then((v) => setVoucher(v))
      .catch(() => {});
  }, []);

  // Live shipping fee/threshold from store_settings; falls back to the
  // payment-config defaults if the fetch fails.
  const [shippingFee, setShippingFee] = useState(SHIPPING_FEE);
  const [freeThreshold, setFreeThreshold] = useState(FREE_SHIPPING_THRESHOLD);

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

  // Load the customer's saved addresses and pre-select the default.
  useEffect(() => {
    if (!user) return;
    fetchProfile(user.id)
      .then((p) => {
        const list = p?.addresses ?? [];
        setAddresses(list);
        const def = getDefault(list);
        setSelectedId(def?.id ?? null);
        setAddingNew(list.length === 0);
      })
      .catch(() => {
        setAddingNew(true);
      });
  }, [user]);

  // Seed the email field from the signed-in account.
  useEffect(() => {
    if (user?.email) setEmailField((e) => e || user.email!);
  }, [user]);

  const subtotal = total;
  const shipping = shippingFor(subtotal, shippingFee, freeThreshold);
  const discount = voucher
    ? Math.round(subtotal * (voucher.percent / 100) * 100) / 100
    : 0;
  const grandTotal = Math.round((subtotal - discount + shipping) * 100) / 100;

  async function submitWithAddress(addr: {
    name: string;
    address1: string;
    address2?: string;
    city: string;
    state: string;
    zip: string;
    country: string;
    phone?: string;
  }) {
    setError(null);
    setSubmitting(true);
    // Meta Pixel: InitiateCheckout with the cart total only (no product data).
    trackInitiateCheckout(grandTotal);
    try {
      const res = await createCheckoutSessionFn({
        data: {
          email: emailField,
          name: addr.name,
          address1: addr.address1,
          address2: addr.address2 || undefined,
          city: addr.city,
          state: addr.state,
          zip: addr.zip,
          country: addr.country,
          phone: addr.phone || undefined,
          researchPurpose: researchPurpose || undefined,
          ruoAcknowledged: ruoAck,
          voucherCode: voucher?.code,
          items: items.map((i) => ({ slug: i.slug, variant: i.variant, qty: i.qty })),
          accessToken: session?.access_token,
          origin: window.location.origin,
        },
      });
      window.location.href = res.url;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong starting your payment."
      );
      setSubmitting(false);
    }
  }

  async function onUseNewAddress(d: AddressDraft) {
    if (!emailValid) { setError("Please enter a valid email address."); return; }
    if (user && addresses.length < MAX_ADDRESSES) {
      try {
        const next = addAddress(addresses, d);
        await saveAddresses(user.id, next);
        setAddresses(next);
      } catch {
        /* saving is best-effort; still allow checkout */
      }
    }
    await submitWithAddress(d);
  }

  function onPayClick() {
    if (!emailValid) { setError("Please enter a valid email address."); return; }
    const chosen = addresses.find((a) => a.id === selectedId);
    if (chosen) void submitWithAddress(chosen);
    else setAddingNew(true);
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground font-display">
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-12">
        {loading ? (
          <div className="flex flex-1 items-center justify-center py-24">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-primary" />
          </div>
        ) : !user ? (
          <div className="mx-auto max-w-md">
            <h1 className="text-center text-2xl font-extrabold tracking-tight">
              Sign in to check out
            </h1>
            <p className="mt-2 mb-6 text-center text-sm text-muted-foreground">
              An account lets us save your shipping details and track your orders.
            </p>
            <AuthForm />
          </div>
        ) : items.length === 0 ? (
          <EmptyState />
        ) : (
          <>
            <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">Checkout</h1>
            <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_22rem]">
              <div className="space-y-8">
                <section className="rounded-3xl border border-border/60 bg-card p-6">
                  <h2 className="text-lg font-bold">Delivery address</h2>

                  <label className="mt-5 block">
                    <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Email
                    </span>
                    <input
                      type="email"
                      required
                      value={emailField}
                      onChange={(e) => setEmailField(e.target.value)}
                      className="w-full rounded-2xl border border-border bg-background/70 px-5 py-3 text-sm focus:border-primary focus:outline-none"
                    />
                  </label>

                  {addresses.length > 0 && (
                    <ul className="mt-5 space-y-3">
                      {addresses.map((a) => (
                        <li key={a.id}>
                          <label
                            className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 ${
                              selectedId === a.id && !addingNew
                                ? "border-primary"
                                : "border-border/60"
                            }`}
                          >
                            <input
                              type="radio"
                              name="addr"
                              checked={selectedId === a.id && !addingNew}
                              onChange={() => {
                                setSelectedId(a.id);
                                setAddingNew(false);
                              }}
                              className="mt-1"
                            />
                            <span className="text-sm">
                              <span className="font-bold">
                                {a.label}
                                {a.is_default ? " (default)" : ""}
                              </span>
                              <span className="block">{a.name}</span>
                              <span className="block">
                                {a.address1}
                                {a.address2 ? `, ${a.address2}` : ""}
                              </span>
                              <span className="block">
                                {[a.city, a.state, a.zip].filter(Boolean).join(", ")},{" "}
                                {a.country}
                              </span>
                            </span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  )}

                  {addresses.length < MAX_ADDRESSES && !addingNew && (
                    <button
                      type="button"
                      onClick={() => setAddingNew(true)}
                      className="mt-4 rounded-full border border-border px-4 py-2 text-xs font-bold uppercase tracking-wider hover:border-primary"
                    >
                      + Add new address
                    </button>
                  )}

                  {addingNew && (
                    <div className="mt-5 rounded-2xl border border-border/60 p-4">
                      <AddressForm
                        onSave={onUseNewAddress}
                        onCancel={addresses.length ? () => setAddingNew(false) : undefined}
                        submitting={submitting}
                      />
                    </div>
                  )}
                </section>
              </div>

              <aside className="h-fit rounded-3xl border border-border/60 bg-card p-6">
                <h2 className="text-sm font-bold uppercase tracking-[0.2em] text-muted-foreground">
                  Order Summary
                </h2>
                <ul className="mt-4 space-y-3">
                  {items.map((item) => (
                    <li
                      key={`${item.slug}-${item.variant}`}
                      className="flex items-start justify-between gap-3 text-sm"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <ProductVial
                          product={{
                            name: item.name,
                            image: "",
                            variants: [{ label: item.variant, price: item.price }],
                          }}
                          selectedDose={item.variant}
                          className="h-12 w-12 shrink-0 rounded-xl border border-border/60 bg-gradient-to-br from-white to-[oklch(0.92_0.02_150)]"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-medium">{item.name}</p>
                          <p className="text-xs uppercase tracking-wider text-muted-foreground">
                            {item.variant} · ×{item.qty}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 font-semibold">
                        {fmt(item.price * item.qty)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 space-y-2 border-t border-border/60 pt-4 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Subtotal</span>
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
                  <div className="flex items-center justify-between border-t border-border/60 pt-2 text-base">
                    <span className="font-bold">Total</span>
                    <span className="font-bold text-primary">{fmt(grandTotal)}</span>
                  </div>
                </div>

                {error && (
                  <div className="mt-4 rounded-2xl bg-destructive/10 p-3 text-sm text-destructive">
                    {error}
                  </div>
                )}

                {/* Compliance: research purpose + Research Use Only acknowledgment + terms */}
                <div className="mt-6 space-y-4 border-t border-border/60 pt-5">
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Field of Qualified Research{" "}
                      <span className="text-destructive">(required for account set up and purchase)</span>
                    </span>
                    <select
                      value={researchPurpose}
                      onChange={(e) => setResearchPurpose(e.target.value)}
                      required
                      className="w-full rounded-2xl border border-border bg-background/70 px-4 py-3 text-sm focus:border-primary focus:outline-none"
                    >
                      <option value="">Select your field of qualified research…</option>
                      <option value="Pharmacology / Drug Discovery">Pharmacology / Drug Discovery</option>
                      <option value="Biochemistry & Molecular Biology">Biochemistry &amp; Molecular Biology</option>
                      <option value="Academic Research">Academic Research</option>
                      <option value="Contract Research Organization (CRO)">Contract Research Organization (CRO)</option>
                      <option value="Analytical Chemistry Laboratory">Analytical Chemistry Laboratory</option>
                      <option value="Other Qualified Research">Other Qualified Research</option>
                    </select>
                  </label>

                  <label className="flex cursor-pointer items-start gap-2.5 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={ruoAck}
                      onChange={(e) => setRuoAck(e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0"
                    />
                    <span>
                      I confirm that all products in this order are purchased{" "}
                      <strong className="text-foreground/90">strictly for research use only</strong>{" "}
                      and not for human consumption, medical, veterinary, or household use.
                    </span>
                  </label>

                  <label className="flex cursor-pointer items-start gap-2.5 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={tosAgree}
                      onChange={(e) => setTosAgree(e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0"
                    />
                    <span>
                      I have read and agree to the{" "}
                      <Link to="/terms" className="text-primary hover:underline">
                        terms and conditions
                      </Link>
                      .
                    </span>
                  </label>
                </div>

                <button
                  type="button"
                  onClick={onPayClick}
                  disabled={submitting || addingNew || !selectedId || !emailValid || !researchPurpose || !ruoAck || !tosAgree}
                  className="mt-6 w-full rounded-full bg-primary px-6 py-3 text-sm font-bold uppercase tracking-wider text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting
                    ? "Redirecting to payment…"
                    : `Pay with card · ${fmt(grandTotal)}`}
                </button>
                <p className="mt-3 text-center text-xs text-muted-foreground">
                  You will be redirected to Stripe to pay securely by card. Your order
                  is confirmed once payment is received.
                </p>
              </aside>
            </div>
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}

function EmptyState() {
  return (
    <div className="mx-auto max-w-md rounded-3xl border border-border/60 bg-card p-12 text-center">
      <h1 className="text-2xl font-bold">Your cart is empty</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Add a research compound before checking out.
      </p>
      <Link
        to="/"
        className="mt-6 inline-block rounded-full bg-primary px-6 py-3 text-sm font-bold uppercase tracking-wider text-primary-foreground hover:opacity-90"
      >
        Browse products
      </Link>
    </div>
  );
}
