import { supabase, PRODUCT_BUCKET, COA_BUCKET } from "./supabase";
import type { Product, Category, ProductInput, Order, OrderItem, OrderStatus, StoreSettings, ChatSettings, Profile, ContactMessage, Voucher } from "./types";

type VoucherInput = Omit<Voucher, "id" | "created_at">;

const SELECT = "*, categories(name)";

export async function listProducts(): Promise<Product[]> {
  const { data, error } = await supabase.from("products").select(SELECT).order("sort_order");
  if (error) throw error;
  return data as Product[];
}

export async function getProduct(id: string): Promise<Product> {
  const { data, error } = await supabase.from("products").select(SELECT).eq("id", id).single();
  if (error) throw error;
  return data as Product;
}

export async function createProduct(input: ProductInput): Promise<{ id: string }> {
  const { data, error } = await supabase.from("products").insert(input).select("id").single();
  if (error) throw error;
  return data as { id: string };
}

export async function updateProduct(id: string, input: Partial<ProductInput>) {
  const { error } = await supabase.from("products").update(input).eq("id", id);
  if (error) throw error;
}

export async function deleteProducts(ids: string[]) {
  const { error } = await supabase.from("products").delete().in("id", ids);
  if (error) throw error;
}

export async function setFlags(ids: string[], patch: { out_of_stock?: boolean; sale?: boolean }) {
  const { error } = await supabase.from("products").update(patch).in("id", ids);
  if (error) throw error;
}

export async function listCategories(): Promise<Category[]> {
  const { data, error } = await supabase.from("categories").select("*").order("sort_order");
  if (error) throw error;
  return data as Category[];
}

export async function createCategory(c: { name: string; slug: string; sort_order: number }) {
  const { error } = await supabase.from("categories").insert(c);
  if (error) throw error;
}

export async function updateCategory(
  id: string,
  patch: Partial<{ name: string; slug: string; sort_order: number }>
) {
  const { error } = await supabase.from("categories").update(patch).eq("id", id);
  if (error) throw error;
}

export async function deleteCategory(id: string) {
  const { count } = await supabase
    .from("products")
    .select("id", { count: "exact", head: true })
    .eq("category_id", id);
  if ((count ?? 0) > 0) throw new Error("Category has products; reassign them first.");
  const { error } = await supabase.from("categories").delete().eq("id", id);
  if (error) throw error;
}

export async function uploadImage(file: File): Promise<string> {
  const path = `${Date.now()}-${file.name.replace(/[^a-z0-9.]+/gi, "-")}`;
  const { error } = await supabase.storage.from(PRODUCT_BUCKET).upload(path, file, { upsert: false });
  if (error) throw error;
  return supabase.storage.from(PRODUCT_BUCKET).getPublicUrl(path).data.publicUrl;
}

export async function uploadCoa(file: File): Promise<string> {
  const path = `${Date.now()}-${file.name.replace(/[^a-z0-9.]+/gi, "-")}`;
  const { error } = await supabase.storage.from(COA_BUCKET).upload(path, file, { upsert: false });
  if (error) throw error;
  return supabase.storage.from(COA_BUCKET).getPublicUrl(path).data.publicUrl;
}

export async function listOrders(): Promise<Order[]> {
  const { data, error } = await supabase
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data as Order[];
}

export async function getOrderItems(orderId: string): Promise<OrderItem[]> {
  const { data, error } = await supabase
    .from("order_items")
    .select("*")
    .eq("order_id", orderId);
  if (error) throw error;
  return data as OrderItem[];
}

export async function listOrderItems(): Promise<OrderItem[]> {
  const { data, error } = await supabase.from("order_items").select("*");
  if (error) throw error;
  return data as OrderItem[];
}

export async function updateOrderStatus(id: string, status: OrderStatus) {
  const { error } = await supabase
    .from("orders")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export async function updateOrderTracking(id: string, tracking_number: string) {
  const { error } = await supabase
    .from("orders")
    .update({ tracking_number, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export async function saveOrderNotes(id: string, notes: string) {
  const { error } = await supabase
    .from("orders")
    .update({ notes, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export async function getSettings(): Promise<StoreSettings> {
  const { data, error } = await supabase
    .from("store_settings")
    .select("*")
    .eq("id", 1)
    .single();
  if (error) throw error;
  return data as StoreSettings;
}

export async function updateSettings(
  patch: Partial<Omit<StoreSettings, "id" | "updated_at">>
) {
  const { error } = await supabase
    .from("store_settings")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", 1);
  if (error) throw error;
}

export async function getChatSettings(): Promise<ChatSettings> {
  const { data, error } = await supabase
    .from("chat_settings")
    .select("id, enabled, provider, model, persona")
    .eq("id", 1)
    .single();
  if (error) throw error;
  return data as ChatSettings;
}

export async function updateChatSettings(
  patch: Partial<Omit<ChatSettings, "id">>
) {
  const { error } = await supabase
    .from("chat_settings")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", 1);
  if (error) throw error;
}

export async function listProfiles(): Promise<Profile[]> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, display_name, login_method, created_at, addresses")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data as Profile[];
}

// Contact-form messages (admin Inbox) --------------------------------------
export async function listContactMessages(): Promise<ContactMessage[]> {
  const { data, error } = await supabase
    .from("contact_messages")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as ContactMessage[];
}

export async function markMessageRead(id: string): Promise<void> {
  const { error } = await supabase
    .from("contact_messages")
    .update({ is_read: true })
    .eq("id", id);
  if (error) throw error;
}

export async function deleteContactMessage(id: string): Promise<void> {
  const { error } = await supabase.from("contact_messages").delete().eq("id", id);
  if (error) throw error;
}

export async function unreadMessageCount(): Promise<number> {
  const { count, error } = await supabase
    .from("contact_messages")
    .select("id", { count: "exact", head: true })
    .eq("is_read", false);
  if (error) throw error;
  return count ?? 0;
}

// Vouchers (admin-managed discount codes) ---------------------------------
export async function listVouchers(): Promise<Voucher[]> {
  const { data, error } = await supabase
    .from("vouchers")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Voucher[];
}

export async function createVoucher(v: VoucherInput) {
  const { error } = await supabase.from("vouchers").insert(v);
  if (error) throw error;
}

export async function updateVoucher(id: string, patch: Partial<VoucherInput>) {
  const { error } = await supabase.from("vouchers").update(patch).eq("id", id);
  if (error) throw error;
}

export async function deleteVoucher(id: string) {
  const { error } = await supabase.from("vouchers").delete().eq("id", id);
  if (error) throw error;
}

// Tally how many orders redeemed each voucher code (usage_count is not stored on
// the voucher because the anon storefront cannot write to the table).
export async function voucherUsage(): Promise<Record<string, number>> {
  const { data, error } = await supabase
    .from("orders")
    .select("voucher_code")
    .not("voucher_code", "is", null);
  if (error) throw error;
  const counts: Record<string, number> = {};
  for (const r of (data ?? []) as { voucher_code: string | null }[]) {
    if (r.voucher_code) counts[r.voucher_code] = (counts[r.voucher_code] ?? 0) + 1;
  }
  return counts;
}

export const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

export const fmt = (n: number) => `$${n.toFixed(2)}`;
