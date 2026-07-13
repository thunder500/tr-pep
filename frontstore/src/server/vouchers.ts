import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAnonClient } from "@/lib/supabase/server";

export type VoucherInfo = { code: string; percent: number };

// Server-side voucher validation against the DB. Schedule-aware (respects
// starts_at / ends_at) and only honors active codes. Returns null for any
// invalid, inactive, expired, or unknown code. The storefront NEVER decides the
// discount; this is the single source of truth for both order flows.
export async function validateVoucher(
  supabase: SupabaseClient,
  code?: string | null
): Promise<VoucherInfo | null> {
  if (!code) return null;
  const norm = code.trim().toUpperCase();
  if (!norm) return null;
  const { data } = await supabase
    .from("vouchers")
    .select("code, percent, active, starts_at, ends_at")
    .eq("code", norm)
    .maybeSingle();
  if (!data || !data.active || !data.percent || data.percent <= 0) return null;
  const now = Date.now();
  if (data.starts_at && now < new Date(data.starts_at).getTime()) return null;
  if (data.ends_at && now > new Date(data.ends_at).getTime()) return null;
  return { code: data.code, percent: data.percent };
}

// Lets the storefront check a code (e.g. from ?voucher= or the checkout field)
// and get back the real percent to display. Validation is repeated server-side
// at checkout, so a tampered client value can never change what is charged.
export const validateVoucherFn = createServerFn({ method: "POST" })
  .inputValidator((d: { code: string }) => d)
  .handler(async ({ data }): Promise<VoucherInfo | null> => {
    return validateVoucher(getAnonClient(), data.code);
  });
