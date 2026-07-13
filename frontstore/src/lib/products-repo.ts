import { getAnonClient, getServiceClient } from "./supabase/server";
import { rowToProduct, type DbProduct, type ProductInsert } from "./product-mapper";
import type { Product } from "./products";

const SELECT = "*, categories(name)";

export async function listProducts(): Promise<Product[]> {
  const { data, error } = await getAnonClient()
    .from("products").select(SELECT).order("sort_order", { ascending: true });
  if (error) throw new Error(error.message);
  return (data as DbProduct[]).map(rowToProduct);
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  const { data, error } = await getAnonClient()
    .from("products").select(SELECT).eq("slug", slug).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? rowToProduct(data as DbProduct) : null;
}

export async function listCategories() {
  const { data, error } = await getAnonClient()
    .from("categories").select("id,name,slug,sort_order").order("sort_order");
  if (error) throw new Error(error.message);
  return data as { id: string; name: string; slug: string; sort_order: number }[];
}

export async function createProduct(input: ProductInsert): Promise<{ id: string }> {
  const { data, error } = await getServiceClient()
    .from("products").insert(input).select("id").single();
  if (error) throw new Error(error.message);
  return { id: (data as { id: string }).id };
}

export async function updateProduct(id: string, input: Partial<ProductInsert>) {
  const { error } = await getServiceClient().from("products").update(input).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteProducts(ids: string[]) {
  const { error } = await getServiceClient().from("products").delete().in("id", ids);
  if (error) throw new Error(error.message);
}

export async function setFlags(ids: string[], patch: { out_of_stock?: boolean; sale?: boolean }) {
  const { error } = await getServiceClient().from("products").update(patch).in("id", ids);
  if (error) throw new Error(error.message);
}

export async function createCategory(c: { name: string; slug: string; sort_order: number }) {
  const { error } = await getServiceClient().from("categories").insert(c);
  if (error) throw new Error(error.message);
}
export async function updateCategory(id: string, patch: Partial<{ name: string; slug: string; sort_order: number }>) {
  const { error } = await getServiceClient().from("categories").update(patch).eq("id", id);
  if (error) throw new Error(error.message);
}
export async function deleteCategory(id: string) {
  const svc = getServiceClient();
  const { count } = await svc.from("products").select("id", { count: "exact", head: true }).eq("category_id", id);
  if ((count ?? 0) > 0) throw new Error("Category has products; reassign or remove them first.");
  const { error } = await svc.from("categories").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function productStats() {
  const products = await listProducts();
  const cats = await listCategories();
  return {
    total: products.length,
    outOfStock: products.filter((p) => p.outOfStock).length,
    onSale: products.filter((p) => p.sale).length,
    byCategory: cats.map((c) => ({ name: c.name, count: products.filter((p) => p.category === c.name).length })),
  };
}
