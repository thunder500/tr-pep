export type Variant = { label: string; price: number };
export type Spec = { label: string; value: string };

export type Category = {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
};

export type Product = {
  id: string;
  slug: string;
  name: string;
  category_id: string;
  tagline: string;
  badge: string | null;
  image_url: string | null;
  out_of_stock: boolean;
  sale: boolean;
  promo: boolean;
  promo_percent: number;
  promo_starts_at: string | null;
  promo_ends_at: string | null;
  status: "published" | "draft";
  variants: Variant[];
  description: string[];
  specs: Spec[];
  coa_url: string | null;
  sort_order: number;
  created_at?: string;
  categories?: { name: string } | null;
};

export type ProductInput = Omit<Product, "id" | "created_at" | "categories">;

export type OrderStatus = "pending_payment" | "paid" | "shipped" | "cancelled" | "completed";
export type PaymentMethod = "zelle" | "cashapp" | "crypto";

export type Order = {
  id: string;
  order_number: string;
  status: OrderStatus;
  customer_email: string;
  customer_name: string;
  shipping_address1: string;
  shipping_address2: string | null;
  shipping_city: string;
  shipping_state: string;
  shipping_zip: string;
  shipping_country: string;
  customer_phone: string | null;
  payment_method: PaymentMethod;
  subtotal: number;
  shipping_fee: number;
  total: number;
  notes: string | null;
  tracking_number: string | null;
  user_id: string | null;
  created_at: string;
  updated_at: string | null;
};

export type OrderItem = {
  id: string;
  order_id: string;
  product_slug: string;
  product_name: string;
  variant: string;
  unit_price: number;
  qty: number;
  line_total: number;
};

export type StoreSettings = {
  id: number;
  zelle: string | null;
  cashapp: string | null;
  crypto_btc: string | null;
  crypto_usdt: string | null;
  shipping_fee: number;
  free_shipping_threshold: number;
  updated_at?: string | null;
};

export type Voucher = {
  id: string;
  code: string;
  percent: number;
  active: boolean;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
};

export type ChatSettings = {
  id: number;
  enabled: boolean;
  provider: string;
  model: string;
  persona: string;
  /** Write-only: set to rotate the provider API key. Never returned by reads. */
  api_key?: string;
};

export type ProfileAddress = {
  label: string; name: string; address1: string; address2?: string | null;
  city: string; state: string; zip: string; country: string; phone?: string | null;
  is_default: boolean;
};

export type Profile = {
  id: string;
  email: string | null;
  display_name: string | null;
  login_method: string | null;
  created_at: string;
  addresses: ProfileAddress[];
};

export type ContactMessage = {
  id: string;
  name: string;
  email: string;
  message: string;
  is_read: boolean;
  created_at: string;
  user_id?: string | null;
};
