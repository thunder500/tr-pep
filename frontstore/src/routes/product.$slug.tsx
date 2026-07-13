import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { type Product } from "@/lib/products";
import { ProductPage } from "@/storefront/product";
import { getProductBySlugFn, listProductsFn } from "@/server/store";

export const Route = createFileRoute("/product/$slug")({
  loader: async ({ params }) => {
    const product = await getProductBySlugFn({ data: { slug: params.slug } });
    if (!product) throw notFound();
    const all = await listProductsFn();
    const related = all
      .filter((p) => p.category === product.category && p.slug !== product.slug)
      .slice(0, 4);
    return { product, related };
  },
  head: ({ loaderData }) => {
    const p = loaderData?.product;
    const title = p ? `${p.name} | Trusted-pep` : "Product | Trusted-pep";
    const desc = p?.tagline ?? "Research-grade peptides and compounds.";
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        ...(p?.image ? [{ property: "og:image", content: p.image }] : []),
      ],
    };
  },
  component: ProductRoute,
  notFoundComponent: () => (
    <div className="mx-auto max-w-2xl px-4 py-32 text-center">
      <h1 className="text-4xl font-bold">Product not found</h1>
      <p className="mt-4 text-muted-foreground">The compound you’re looking for isn’t in our catalog.</p>
      <Link to="/" className="mt-8 inline-block rounded-full bg-primary px-6 py-3 text-sm font-bold uppercase tracking-wider text-primary-foreground">
        Back to shop
      </Link>
    </div>
  ),
  errorComponent: ({ error }) => (
    <div className="mx-auto max-w-2xl px-4 py-32 text-center">
      <h1 className="text-3xl font-bold">Something went wrong</h1>
      <p className="mt-4 text-muted-foreground">{error.message}</p>
    </div>
  ),
});

function ProductRoute() {
  const { product, related } = Route.useLoaderData() as {
    product: Product;
    related: Product[];
  };
  return <ProductPage product={product} related={related} />;
}
