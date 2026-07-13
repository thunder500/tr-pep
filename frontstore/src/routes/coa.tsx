import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { FileText } from "lucide-react";
import { type Product } from "@/lib/products";
import { listProductsFn } from "@/server/store";
import { resolvePhoto } from "@/storefront/resolve-image";
import { ProductVial } from "@/storefront/product-vial";
import { SiteHeader } from "@/storefront/site-header";
import { SiteFooter } from "@/storefront/site-footer";

export const Route = createFileRoute("/coa")({
  loader: () => listProductsFn(),
  head: () => ({
    meta: [
      { title: "Test Results | Trusted-pep" },
      {
        name: "description",
        content:
          "Third-party Certificate of Analysis (COA) lab reports for every Trusted-pep research compound — identity, purity, and endotoxin testing.",
      },
    ],
  }),
  component: CoaRoute,
});

function CoaRoute() {
  const products = Route.useLoaderData() as Product[];

  // Land on the product card referenced by the URL hash (e.g. /coa#retatrutide),
  // which is how the product-page "View Certificate of Analysis" button links here.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return;
    const el = document.getElementById(id);
    if (el) {
      requestAnimationFrame(() =>
        el.scrollIntoView({ behavior: "smooth", block: "start" })
      );
    }
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground font-display">
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-16">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-primary">
          Quality &amp; Transparency
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight md:text-4xl">
          Test Results
        </h1>
        <p className="mt-4 max-w-2xl text-muted-foreground">
          Every batch is verified by an accredited third-party lab. Open the
          Certificate of Analysis (COA) for each compound below — identity, purity,
          and endotoxin testing included.
        </p>

        <div className="mt-10 space-y-4">
          {products.map((p) => (
            <div
              key={p.slug}
              id={p.slug}
              className="flex scroll-mt-24 flex-col gap-4 rounded-2xl border border-border/60 bg-card p-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-center gap-4">
                {resolvePhoto({ name: p.name, image: p.image }) ? (
                  <img
                    src={resolvePhoto({ name: p.name, image: p.image })!}
                    alt=""
                    className="h-16 w-16 shrink-0 rounded-xl border border-border/60 bg-white object-cover"
                  />
                ) : (
                  <ProductVial
                    product={p}
                    className="h-16 w-16 shrink-0 rounded-xl border border-border/60 bg-white p-1"
                  />
                )}
                <div>
                  <h2 className="text-base font-bold">{p.name}</h2>
                  <p className="text-sm text-muted-foreground">{p.tagline}</p>
                </div>
              </div>

              {p.coaFiles && p.coaFiles.length > 0 ? (
                <div className="flex flex-wrap gap-2 sm:max-w-[60%] sm:justify-end">
                  {p.coaFiles.map((c) => (
                    <a
                      key={c.url}
                      href={c.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-bold uppercase tracking-wider text-primary-foreground transition hover:opacity-90"
                    >
                      <FileText className="h-4 w-4" />
                      {c.label}
                    </a>
                  ))}
                </div>
              ) : (
                <span className="shrink-0 text-sm text-muted-foreground">
                  Certificate of analysis available on request.
                </span>
              )}
            </div>
          ))}

          {products.length === 0 && (
            <p className="text-muted-foreground">No compounds available.</p>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
