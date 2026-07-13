import { describe, it, expect } from "vitest";
import { rowToProduct, slugify, type DbProduct } from "./product-mapper";

const row: DbProduct = {
  id: "1", slug: "tirzepatide", name: "Tirz", category_id: "c1",
  tagline: "Dual agonist", badge: "Best Seller", image_url: "http://img/x.png",
  out_of_stock: false, sale: false,
  variants: [{ label: "5 mg", price: 69 }],
  description: ["para one"], specs: [{ label: "Purity", value: "99%" }],
  coa_url: "http://coa/x.pdf",
  coa_files: [{ label: "Tirz 5mg", url: "http://coa/x.pdf" }],
  sort_order: 0, created_at: "2026-01-01T00:00:00Z",
  categories: { name: "Incretin Mimetics" },
};

describe("product-mapper", () => {
  it("slugify normalizes", () => {
    expect(slugify("CJC-1295 with DAC 5mg")).toBe("cjc-1295-with-dac-5mg");
  });
  it("rowToProduct maps DB row to store Product", () => {
    const p = rowToProduct(row);
    expect(p).toEqual({
      slug: "tirzepatide", name: "Tirz", image: "http://img/x.png",
      category: "Incretin Mimetics", badge: "Best Seller",
      outOfStock: false, sale: false,
      variants: [{ label: "5 mg", price: 69 }],
      tagline: "Dual agonist", description: ["para one"],
      specs: [{ label: "Purity", value: "99%" }],
      coaUrl: "http://coa/x.pdf",
      coaFiles: [{ label: "Tirz 5mg", url: "http://coa/x.pdf" }],
    });
  });
});
