import { describe, it, expect, vi } from "vitest";

vi.mock("./supabase/server", () => {
  const row = {
    id: "1", slug: "s", name: "N", category_id: "c", tagline: "t",
    badge: null, image_url: null, out_of_stock: false, sale: false,
    variants: [{ label: "5 mg", price: 9 }], description: [], specs: [],
    sort_order: 0, created_at: "x", categories: { name: "Compounds" },
  };
  const builder = {
    select: () => builder, order: () => Promise.resolve({ data: [row], error: null }),
  };
  const client = { from: () => builder };
  return { getAnonClient: () => client, getServiceClient: () => client };
});

import { listProducts } from "./products-repo";

describe("products-repo", () => {
  it("listProducts maps rows to Products", async () => {
    const products = await listProducts();
    expect(products[0].name).toBe("N");
    expect(products[0].category).toBe("Compounds");
  });
});
