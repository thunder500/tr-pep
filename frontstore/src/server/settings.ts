import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAnonClient } from "@/lib/supabase/server";
import { SHIPPING_FEE, FREE_SHIPPING_THRESHOLD } from "@/storefront/payment-config";

// DB-driven store settings: the single store_settings row (id=1) holds the
// authoritative shipping fee/threshold and the manual payment receiver handles.
export type StoreSettings = {
  shipping_fee: number;
  free_shipping_threshold: number;
  zelle: string;
  cashapp: string;
  crypto_btc: string;
  crypto_usdt: string;
};

// Used when the row is missing so the storefront still renders sensible values.
const DEFAULT_SETTINGS: StoreSettings = {
  shipping_fee: SHIPPING_FEE,
  free_shipping_threshold: FREE_SHIPPING_THRESHOLD,
  zelle: "",
  cashapp: "",
  crypto_btc: "",
  crypto_usdt: "",
};

// Reads the single settings row with the given (anon) client. Falls back to the
// defaults if the row is missing or the read fails. Shared by the server fn
// below and by createOrderFn so both use one source of truth.
export async function readStoreSettings(
  supabase: SupabaseClient
): Promise<StoreSettings> {
  const { data, error } = await supabase
    .from("store_settings")
    .select(
      "shipping_fee, free_shipping_threshold, zelle, cashapp, crypto_btc, crypto_usdt"
    )
    .eq("id", 1)
    .maybeSingle();

  if (error || !data) return DEFAULT_SETTINGS;

  return {
    shipping_fee: Number(data.shipping_fee ?? DEFAULT_SETTINGS.shipping_fee),
    free_shipping_threshold: Number(
      data.free_shipping_threshold ?? DEFAULT_SETTINGS.free_shipping_threshold
    ),
    zelle: data.zelle ?? "",
    cashapp: data.cashapp ?? "",
    crypto_btc: data.crypto_btc ?? "",
    crypto_usdt: data.crypto_usdt ?? "",
  };
}

// Public read of the store settings, used by cart/checkout for the shipping
// display. Runs on the server with the anon key + RLS public-read.
export const getStoreSettingsFn = createServerFn({ method: "GET" }).handler(
  (): Promise<StoreSettings> => readStoreSettings(getAnonClient())
);
