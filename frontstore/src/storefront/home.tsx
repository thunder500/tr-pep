import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Search } from "lucide-react";
import vialTb from "@/assets/vial-tb500.png";
import vialBpc from "@/assets/vial-bpc157.png";
import vialDerm from "@/assets/vial-dermorphin.png";
import { type Product } from "@/lib/products";
import { promoActive, applyPromo } from "@/lib/promo";
import { ProductVial } from "./product-vial";
import { useCart } from "./cart";
import { SiteHeader } from "./site-header";
import { SiteFooter } from "./site-footer";

export function StorefrontHome({
  products,
  categories,
}: {
  products: Product[];
  categories: string[];
}) {
  const [acknowledged, setAcknowledged] = useState(false);
  const [agree, setAgree] = useState(false);

  return (
    <div className="min-h-screen bg-background text-foreground font-display">
      {!acknowledged && <LegalModal agree={agree} setAgree={setAgree} onAccept={() => setAcknowledged(true)} />}

      {/* Promo bar */}
      <div className="bg-[color:var(--color-brand-deep)] text-foreground/90 text-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2">
          <p className="truncate">
            <span className="mr-2">🌿</span>
            20% OFF RetaWednesday Deal. Ends Midnight
          </p>
          <Link to="/support" className="hidden sm:inline text-foreground/70 hover:text-foreground">Terms and Conditions</Link>
        </div>
      </div>

      <SiteHeader />
      <Hero />
      <Trust />
      <NewArrivals products={products} categories={categories} />
      <Categories products={products} categories={categories} />
      <Quality />
      <CTA />
      <SiteFooter />
    </div>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,oklch(0.30_0.10_150)_0%,oklch(0.16_0.02_160)_60%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_120%,oklch(0.45_0.15_85_/_0.25)_0%,transparent_50%)]" />
      </div>
      <div className="mx-auto grid max-w-7xl gap-12 px-4 py-24 lg:grid-cols-2 lg:py-32">
        <div className="flex flex-col justify-center">
          <p className="text-sm font-semibold uppercase tracking-[0.3em] text-primary">
            Research-Grade Peptides
          </p>
          <h1 className="mt-4 text-5xl font-extrabold leading-[1.05] tracking-tight md:text-6xl lg:text-7xl">
            Precision-Grade
            <br />
            <span className="bg-gradient-to-r from-[color:var(--color-brand-leaf)] to-[color:var(--color-brand-gold)] bg-clip-text text-transparent">
              Research.
            </span>
          </h1>
          <p className="mt-6 max-w-lg text-lg text-muted-foreground">
            Trusted-pep is your partner for high-purity research compounds, independently
            tested, transparently reported, and shipped fast.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <button
              type="button"
              onClick={() => document.getElementById("shop")?.scrollIntoView({ behavior: "smooth" })}
              className="rounded-full bg-primary px-7 py-3.5 text-sm font-bold uppercase tracking-wider text-primary-foreground shadow-[0_10px_40px_-10px_oklch(0.62_0.16_150_/_0.6)] hover:opacity-90"
            >
              Shop Now
            </button>
            <Link to="/faq" className="rounded-full border border-border bg-card/40 px-7 py-3.5 text-sm font-bold uppercase tracking-wider hover:border-primary">
              Learn More
            </Link>
          </div>
          <div className="mt-10 flex gap-8 text-sm">
            {[
              ["99.5%+", "Avg purity"],
              ["3rd-Party", "Lab tested"],
              ["48hr", "Ship time"],
            ].map(([k, v]) => (
              <div key={k as string}>
                <div className="text-2xl font-bold text-primary">{k}</div>
                <div className="text-muted-foreground">{v}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="relative flex min-h-[24rem] items-center justify-center">
          <div className="absolute h-80 w-80 rounded-full bg-[color:var(--color-brand-leaf)]/20 blur-3xl" />
          <div className="relative flex items-end justify-center">
            <img
              src={vialBpc}
              alt="Trusted-pep BPC-157 research vial"
              className="vfloat vfloat-b relative z-[2] -mr-10 h-56 w-auto drop-shadow-[0_8px_16px_oklch(0_0_0_/_0.55)] sm:h-64 md:h-72"
            />
            <img
              src={vialTb}
              alt="Trusted-pep TB-500 research vial"
              className="vfloat vfloat-a relative z-[3] h-72 w-auto drop-shadow-[0_12px_20px_oklch(0_0_0_/_0.6)] sm:h-80 md:h-96"
            />
            <img
              src={vialDerm}
              alt="Trusted-pep Dermorphin research vial"
              className="vfloat vfloat-c relative z-[1] -ml-10 h-56 w-auto drop-shadow-[0_8px_16px_oklch(0_0_0_/_0.55)] sm:h-64 md:h-72"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

function Trust() {
  const items = [
    "Third-Party Tested",
    "99%+ Purity",
    "Discreet Shipping",
    "USA Based",
    "Bulk Pricing",
    "Secure Checkout",
  ];
  return (
    <section className="border-y border-border/60 bg-secondary/40">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-10 gap-y-3 px-4 py-6 text-sm font-medium uppercase tracking-wider text-muted-foreground">
        {items.map((i) => (
          <span key={i} className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
            {i}
          </span>
        ))}
      </div>
    </section>
  );
}

function NewArrivals({
  products,
  categories,
}: {
  products: Product[];
  categories: string[];
}) {
  const [filter, setFilter] = useState<string>("All");
  const [query, setQuery] = useState("");

  const q = query.toLowerCase().trim();
  const visible = products.filter((p) => {
    const matchesCategory = filter === "All" || p.category === filter;
    const matchesQuery =
      q === "" ||
      p.name.toLowerCase().includes(q) ||
      (p.tagline ?? "").toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q);
    return matchesCategory && matchesQuery;
  }).sort((a, b) => Number(!!b.promo) - Number(!!a.promo));

  return (
    <section id="shop" className="mx-auto max-w-7xl px-4 py-24">
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.3em] text-primary">Catalog</p>
          <h2 className="mt-2 text-4xl font-bold tracking-tight md:text-5xl">All Compounds</h2>
          <p className="mt-2 text-sm text-muted-foreground">{visible.length} of {products.length} products</p>
        </div>
        <div className="flex flex-col items-start gap-3 md:items-end">
          <div className="relative w-full md:w-72">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search compounds..."
              aria-label="Search products"
              className="w-full rounded-full border border-border bg-secondary/40 py-2.5 pl-10 pr-5 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <button
                key={c}
                onClick={() => setFilter(c)}
                className={`rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-wider transition ${
                  filter === c
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-secondary text-foreground/80 hover:border-primary/60"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {visible.length > 0 ? (
          visible.map((p, i) => (
            <ProductCard key={`${filter}-${i}-${p.name}`} product={p} />
          ))
        ) : (
          <div className="col-span-full flex flex-col items-center gap-4 py-20 text-center">
            <p className="text-muted-foreground">No compounds match your search.</p>
            <button
              type="button"
              onClick={() => { setQuery(""); setFilter("All"); }}
              className="rounded-full border border-border bg-secondary px-5 py-2.5 text-sm font-semibold uppercase tracking-wider hover:border-primary"
            >
              Clear search
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

function ProductCard({ product }: { product: Product }) {
  const [selected, setSelected] = useState(0);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const { addItem } = useCart();
  const prices = product.variants.map((v) => v.price);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const active = product.variants[selected];
  const fmt = (n: number) => `$${n.toFixed(2)}`;
  const onPromo = promoActive(product);
  const pct = product.promoPercent ?? 0;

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
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-border/60 bg-card transition hover:-translate-y-1 hover:border-primary/60 hover:shadow-[0_20px_60px_-20px_oklch(0.62_0.16_150_/_0.4)]">
      {onPromo && (
        <div className="pointer-events-none absolute right-[-38px] top-[22px] z-20 w-[150px] rotate-45 bg-destructive py-1 text-center text-xs font-extrabold uppercase tracking-wider text-destructive-foreground shadow-md">
          {pct}% OFF
        </div>
      )}
      <div className="absolute left-4 top-4 z-10 flex flex-col gap-1.5">
        {product.badge && (
          <span className="rounded-full bg-[color:var(--color-brand-gold)] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[color:var(--color-brand-deep)]">
            {product.badge}
          </span>
        )}
        {product.sale && (
          <span className="rounded-full bg-destructive px-3 py-1 text-xs font-bold uppercase tracking-wider text-destructive-foreground">
            Sale
          </span>
        )}
        {product.outOfStock && (
          <span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Out of Stock
          </span>
        )}
      </div>
      <Link
        to="/product/$slug"
        params={{ slug: product.slug }}
        className="relative block aspect-square bg-gradient-to-br from-white to-[oklch(0.92_0.02_150)] p-4"
      >
        <ProductVial
          product={product}
          selectedDose={active.label}
          className={`h-full w-full transition-transform duration-500 group-hover:scale-105 ${product.outOfStock ? "opacity-60" : ""}`}
        />
        <span className="absolute bottom-3 right-3 rounded-full bg-[color:var(--color-brand-deep)]/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-foreground">
          {product.category}
        </span>
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <Link
          to="/product/$slug"
          params={{ slug: product.slug }}
          className="text-lg font-semibold hover:text-primary"
        >
          <h3>{product.name}</h3>
        </Link>
        <p className="-mt-2 text-xs text-muted-foreground line-clamp-2">{product.tagline}</p>

        <div className="flex items-baseline justify-between gap-2">
          <span className="text-2xl font-bold text-primary">{fmt(active.price)}</span>
          <span className="text-xs uppercase tracking-wider text-muted-foreground">
            {minPrice === maxPrice
              ? "Single option"
              : `${fmt(minPrice)} to ${fmt(maxPrice)}`}
          </span>
        </div>

        {product.variants.length > 1 && (
          <div>
            <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              {product.category === "Supplies" ? "Size" : "Dosage"}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {product.variants.map((v, i) => (
                <button
                  key={v.label}
                  onClick={() => setSelected(i)}
                  className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                    i === selected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-secondary text-foreground/80 hover:border-primary/60"
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {product.outOfStock ? (
          <button
            disabled
            className="mt-auto rounded-full bg-secondary px-4 py-2.5 text-sm font-semibold uppercase tracking-wider opacity-50"
          >
            Notify Me
          </button>
        ) : (
          <div className="mt-auto space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                Quantity
              </span>
              <div className="flex items-center rounded-full border border-border bg-secondary">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="px-3 py-1.5 text-base font-bold leading-none hover:text-primary"
                  aria-label="Decrease quantity"
                >
                  −
                </button>
                <span className="w-7 text-center text-sm font-semibold">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => q + 1)}
                  className="px-3 py-1.5 text-base font-bold leading-none hover:text-primary"
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Link
                to="/product/$slug"
                params={{ slug: product.slug }}
                className="rounded-full border border-border bg-secondary px-3 py-2.5 text-center text-xs font-semibold uppercase tracking-wider transition hover:border-primary"
              >
                View Details
              </Link>
              <button
                type="button"
                onClick={handleAdd}
                className="rounded-full bg-primary px-3 py-2.5 text-center text-xs font-semibold uppercase tracking-wider text-primary-foreground transition hover:opacity-90"
              >
                {added ? "Added ✓" : "Add to Cart"}
              </button>
            </div>
          </div>
        )}
      </div>
    </article>
  );
}

function Categories({
  products,
  categories,
}: {
  products: Product[];
  categories: string[];
}) {
  const tints: Record<string, string> = {
    "Incretin Mimetics": "from-[color:var(--color-brand-leaf)]/30",
    "Compounds": "from-[color:var(--color-brand-gold)]/25",
    "Capsules & Tablets": "from-[color:var(--color-brand-deep)]/50",
    "Supplies": "from-[color:var(--color-brand-leaf)]/15",
  };
  const cats = (categories.filter((c) => c !== "All") as string[]).map((name) => ({
    name,
    count: products.filter((p) => p.category === name).length,
    tint: tints[name],
  }));
  return (
    <section className="mx-auto max-w-7xl px-4 pb-24">
      <h2 className="text-3xl font-bold tracking-tight md:text-4xl">Browse by Category</h2>
      <div className="mt-8 grid gap-5 md:grid-cols-3">
        {cats.map((c) => (
          <button
            key={c.name}
            type="button"
            onClick={() => document.getElementById("shop")?.scrollIntoView({ behavior: "smooth" })}
            className={`group relative overflow-hidden rounded-2xl border border-border/60 bg-gradient-to-br ${c.tint} to-card p-8 text-left transition hover:border-primary`}
          >
            <div className="text-xs font-semibold uppercase tracking-[0.25em] text-muted-foreground">
              {c.count} compounds
            </div>
            <div className="mt-3 text-2xl font-bold">{c.name}</div>
            <div className="mt-8 text-sm font-semibold uppercase tracking-wider text-primary">
              Explore →
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}

function Quality() {
  const features = [
    { t: "Independently Tested", d: "Every batch verified by accredited third-party labs with full purity and identity reporting." },
    { t: "Reconstitution Ready", d: "Sold in lyophilized powder form, compatible with standard diluents for research workflows." },
    { t: "Cold-Chain Logistics", d: "Temperature-controlled fulfillment and discreet packaging keep compounds stable in transit." },
    { t: "Researcher Support", d: "Our team answers product specification and purity questions only. We do not provide usage, dosing, or reconstitution guidance." },
  ];
  return (
    <section className="border-t border-border/60 bg-secondary/30">
      <div className="mx-auto max-w-7xl px-4 py-24">
        <div className="grid gap-12 lg:grid-cols-2">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.3em] text-primary">Quality Standard</p>
            <h2 className="mt-3 text-4xl font-bold tracking-tight md:text-5xl">
              Research deserves<br />a trusted source.
            </h2>
            <p className="mt-6 max-w-md text-muted-foreground">
              We hold every compound to a single uncompromising standard so your data
              isn't the variable in question.
            </p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            {features.map((f) => (
              <div key={f.t} className="rounded-xl border border-border/60 bg-card p-6">
                <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M5 12l5 5L20 7" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </div>
                <h3 className="font-semibold">{f.t}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{f.d}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function CTA() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-24">
      <div className="relative overflow-hidden rounded-3xl border border-border/60 bg-gradient-to-br from-[color:var(--color-brand-deep)] via-card to-background p-12 md:p-16">
        <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-[color:var(--color-brand-leaf)]/20 blur-3xl" />
        <h2 className="max-w-2xl text-3xl font-bold tracking-tight md:text-5xl">
          Stay ahead of new compounds and lab updates.
        </h2>
        <p className="mt-4 max-w-xl text-muted-foreground">
          Join our research newsletter for new arrivals, restocks, and deal alerts.
        </p>
        <form className="relative mt-8 flex max-w-md flex-col gap-3 sm:flex-row" onSubmit={(e) => e.preventDefault()}>
          <input
            type="email"
            required
            placeholder="research@yourlab.com"
            className="flex-1 rounded-full border border-border bg-background/70 px-5 py-3 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none"
          />
          <button className="rounded-full bg-primary px-6 py-3 text-sm font-bold uppercase tracking-wider text-primary-foreground hover:opacity-90">
            Subscribe
          </button>
        </form>
      </div>
    </section>
  );
}

function LegalModal({ agree, setAgree, onAccept }: { agree: boolean; setAgree: (v: boolean) => void; onAccept: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl bg-card shadow-2xl">
        <div className="bg-destructive px-6 py-4 text-center text-lg font-bold uppercase tracking-wider text-destructive-foreground">
          Important Legal Notice: Please Read
        </div>
        <div className="space-y-4 p-6 text-sm text-foreground/90">
          <p>
            Access to this website is restricted to registered users only. The products
            on this website are for legitimate research use only. They are not intended
            to prevent, treat, or cure any illness or disease and are not intended for
            human consumption.
          </p>
          <p>
            By accessing this site, you acknowledge that you are at least 21 years of
            age, understand these terms, and have a legitimate research basis for
            purchasing these products.
          </p>
          <p className="rounded-lg border border-border bg-secondary/60 p-3 text-xs">
            <strong className="text-destructive">NOTE:</strong> All compounds are sold
            individually and DO NOT include research supplies such as bacteriostatic
            water or syringes. Most are sold in powder form and require reconstitution.
          </p>
          <label className="flex items-start gap-3 pt-2 text-sm">
            <input
              type="checkbox"
              checked={agree}
              onChange={(e) => setAgree(e.target.checked)}
              className="mt-1 h-4 w-4 accent-[oklch(0.62_0.16_150)]"
            />
            <span>I acknowledge that I agree to comply with these terms.</span>
          </label>
          <button
            disabled={!agree}
            onClick={onAccept}
            className="mt-2 w-full rounded-full bg-primary py-3 text-sm font-bold uppercase tracking-wider text-primary-foreground transition disabled:cursor-not-allowed disabled:opacity-40"
          >
            Acknowledge & Enter
          </button>
        </div>
      </div>
    </div>
  );
}
