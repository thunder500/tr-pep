import { createFileRoute } from "@tanstack/react-router";
import { StorefrontHome } from "@/storefront/home";
import { listProductsFn, listCategoryNamesFn } from "@/server/store";

export const Route = createFileRoute("/")({
  loader: async () => ({
    products: await listProductsFn(),
    categories: await listCategoryNamesFn(),
  }),
  head: () => ({
    meta: [
      { title: "Trusted-pep | High Quality Research Compounds" },
      { name: "description", content: "Your partner for high quality research peptides and compounds. For research use only." },
      { property: "og:title", content: "Trusted-pep" },
      { property: "og:description", content: "High quality research peptides. For research use only." },
    ],
  }),
  component: HomeRoute,
});

function HomeRoute() {
  const { products, categories } = Route.useLoaderData();
  return <StorefrontHome products={products} categories={categories} />;
}
