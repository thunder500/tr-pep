import { createServerFn } from "@tanstack/react-start";
import {
  listProducts,
  getProductBySlug,
  listCategories,
} from "@/lib/products-repo";

// Public storefront reads. Run on the server; use the anon key + RLS public-read.
export const listProductsFn = createServerFn({ method: "GET" }).handler(() =>
  listProducts()
);

export const getProductBySlugFn = createServerFn({ method: "GET" })
  .inputValidator((d: { slug: string }) => d)
  .handler(({ data }) => getProductBySlug(data.slug));

export const listCategoryNamesFn = createServerFn({ method: "GET" }).handler(
  async () => {
    const cats = await listCategories();
    return ["All", ...cats.map((c) => c.name)];
  }
);
