import { Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { FileText } from "lucide-react";
import { type Product } from "@/lib/products";
import { trackViewContent } from "@/lib/pixel";
import { promoActive, applyPromo } from "@/lib/promo";
import { ProductVial } from "./product-vial";
import { useCart } from "./cart";
import { SiteHeader } from "./site-header";
import { SiteFooter } from "./site-footer";

export function ProductPage({
  product,
  related,
}: {
  product: Product;
  related: Product[];
}) {
  const [selected, setSelected] = useState(0);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const { addItem } = useCart();
  const active = product.variants[selected];
  const fmt = (n: number) => `$${n.toFixed(2)}`;
  const onPromo = promoActive(product);
  const pct = product.promoPercent ?? 0;

  // Meta Pixel: ViewContent with value only (no product name/id), once per product.
  useEffect(() => {
    const price = product.variants[0]?.price;
    if (typeof price === "number") trackViewContent(price);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.slug]);

  const handleAdd = () => {
    addItem(
      {
        slug: product.slug,
        name: product.name,
        variant: active.label,
        price: onPromo ? applyPromo(active.price, pct) : active.price,
      },
      qty
    );
    setAdded(true);
    setTimeout(() => setAdded(false), 1300);
  };

  return (
    <div className="min-h-screen bg-background text-foreground font-display">
      <SiteHeader />

      {/* Breadcrumb */}
      <div className="border-b border-border/60 bg-secondary/30">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-3 text-xs uppercase tracking-wider text-muted-foreground">
          <Link to="/" className="hover:text-primary">Shop</Link>
          <span>/</span>
          <span className="text-foreground/70">{product.category}</span>
          <span>/</span>
          <span className="text-primary">{product.name}</span>
        </div>
      </div>

      <section className="mx-auto grid max-w-7xl gap-12 px-4 py-12 lg:grid-cols-2 lg:py-16">
        {/* Image */}
        <div className="relative">
          <div className="relative overflow-hidden rounded-3xl border border-border/60 bg-gradient-to-br from-white to-[oklch(0.92_0.02_150)] p-8">
            <span className="absolute bottom-4 right-4 rounded-full bg-[color:var(--color-brand-deep)]/90 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-foreground">
              {product.category}
            </span>
            {onPromo && (
              <div className="pointer-events-none absolute right-[-52px] top-8 z-20 w-56 rotate-45 bg-destructive py-2 text-center text-lg font-extrabold uppercase tracking-wider text-destructive-foreground shadow-lg">
                {pct}% OFF
              </div>
            )}
            <ProductVial
              product={product}
              selectedDose={active.label}
              className={`mx-auto h-[28rem] w-full ${product.outOfStock ? "opacity-60" : ""}`}
            />
          </div>
          <div className="mt-4 flex gap-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="aspect-square w-20 overflow-hidden rounded-xl border border-border/60 bg-white p-2">
                <ProductVial product={product} className="h-full w-full" />
              </div>
            ))}
          </div>
        </div>

        {/* Details */}
        <div className="flex flex-col">
          <div className="flex flex-wrap items-center gap-2">
            {product.badge && (
              <span className="rounded-full bg-[color:var(--color-brand-gold)] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[color:var(--color-brand-deep)]">
                {product.badge}
              </span>
            )}
            {product.sale && (
              <span className="rounded-full bg-destructive px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-destructive-foreground">
                Sale
              </span>
            )}
            <span className="text-xs font-semibold uppercase tracking-[0.25em] text-primary">
              {product.category}
            </span>
          </div>

          <h1 className="mt-3 text-4xl font-extrabold tracking-tight md:text-5xl">{product.name}</h1>
          <p className="mt-3 text-base text-muted-foreground">{product.tagline}</p>

          <div className="mt-6 flex flex-wrap items-baseline gap-3">
            {onPromo ? (
              <>
                <span className="text-4xl font-bold text-primary">{fmt(applyPromo(active.price, pct))}</span>
                <span className="text-xl text-muted-foreground line-through">{fmt(active.price)}</span>
                <span className="rounded bg-destructive px-2 py-0.5 text-sm font-extrabold text-destructive-foreground">{pct}% OFF</span>
              </>
            ) : (
              <span className="text-4xl font-bold text-primary">{fmt(active.price)}</span>
            )}
            {product.variants.length > 1 && (
              <span className="text-sm text-muted-foreground">
                Range {fmt(Math.min(...product.variants.map((v) => v.price)))} to {fmt(Math.max(...product.variants.map((v) => v.price)))}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs uppercase tracking-wider text-muted-foreground">
            Earn up to {Math.round(active.price)} research points.
          </p>

          {/* Variant selector */}
          <div className="mt-8">
            <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">
              {product.category === "Supplies" ? "Size" : "Choose dosage"}
            </div>
            <div className="flex flex-wrap gap-2">
              {product.variants.map((v, i) => (
                <button
                  key={v.label}
                  onClick={() => setSelected(i)}
                  className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
                    i === selected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-secondary text-foreground/80 hover:border-primary/60"
                  }`}
                >
                  {v.label} · {fmt(v.price)}
                </button>
              ))}
            </div>
          </div>

          {/* Quantity + Add */}
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-full border border-border bg-secondary">
              <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="px-4 py-2.5 text-lg font-bold hover:text-primary">−</button>
              <span className="w-10 text-center text-sm font-semibold">{qty}</span>
              <button onClick={() => setQty((q) => q + 1)} className="px-4 py-2.5 text-lg font-bold hover:text-primary">+</button>
            </div>
            <button
              type="button"
              disabled={product.outOfStock}
              onClick={handleAdd}
              className="flex-1 rounded-full bg-primary px-7 py-3.5 text-sm font-bold uppercase tracking-wider text-primary-foreground shadow-[0_10px_40px_-10px_oklch(0.62_0.16_150_/_0.6)] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {product.outOfStock
                ? "Notify Me When Back"
                : added
                ? "Added to Cart ✓"
                : `Add to Cart · ${fmt(active.price * qty)}`}
            </button>
          </div>

          {/* Trust strip */}
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {["3rd-Party Tested", "≥99% Purity", "Secure Checkout", "Discreet Ship"].map((b) => (
              <div key={b} className="rounded-xl border border-border/60 bg-card p-3 text-center text-xs font-semibold uppercase tracking-wider text-foreground/80">
                {b}
              </div>
            ))}
          </div>

          {/* Certificate of Analysis — links to the Test Results page,
              scrolled to this product's card. */}
          <Link
            to="/coa"
            hash={product.slug}
            className="mt-10 flex items-center justify-between gap-4 rounded-2xl border border-border/60 bg-card px-6 py-4 text-sm font-semibold transition-colors hover:border-primary"
          >
            <span className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-primary" />
              View Certificate of Analysis
            </span>
            <span aria-hidden className="text-primary">→</span>
          </Link>
        </div>
      </section>

      {/* Description */}
      <section className="border-t border-border/60 bg-secondary/30">
        <div className="mx-auto max-w-4xl px-4 py-16">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-primary">Description</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">About {product.name}</h2>
          <div className="mt-6 space-y-5 text-base leading-relaxed text-foreground/85">
            {product.description.map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </div>

          <div className="mt-10 rounded-2xl border border-destructive/40 bg-destructive/10 p-5 text-sm text-foreground/90">
            <strong className="text-destructive">For Research Use Only.</strong>{" "}
            Not for human or veterinary consumption. Must be 21+ to purchase. Handle in a controlled laboratory environment.
          </div>
        </div>
      </section>

      {/* Related */}
      {related.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-20">
          <h2 className="text-3xl font-bold tracking-tight md:text-4xl">Related Compounds</h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((p) => (
              <RelatedCard key={p.slug} product={p} />
            ))}
          </div>
        </section>
      )}

      <SiteFooter />
    </div>
  );
}

function RelatedCard({ product }: { product: Product }) {
  const minPrice = Math.min(...product.variants.map((v) => v.price));
  return (
    <Link
      to="/product/$slug"
      params={{ slug: product.slug }}
      className="group flex flex-col overflow-hidden rounded-2xl border border-border/60 bg-card transition hover:-translate-y-1 hover:border-primary/60"
    >
      <div className="aspect-square bg-gradient-to-br from-white to-[oklch(0.92_0.02_150)] p-4">
        <ProductVial product={product} className="h-full w-full transition-transform duration-500 group-hover:scale-105" />
      </div>
      <div className="flex flex-1 flex-col gap-1 p-4">
        <h3 className="font-semibold">{product.name}</h3>
        <p className="text-xs text-muted-foreground line-clamp-2">{product.tagline}</p>
        <span className="mt-2 text-lg font-bold text-primary">from ${minPrice.toFixed(2)}</span>
      </div>
    </Link>
  );
}