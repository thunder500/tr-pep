import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let service: SupabaseClient | null = null;
let anon: SupabaseClient | null = null;

/** Service-role client. Bypasses RLS. SERVER ONLY. */
export function getServiceClient(): SupabaseClient {
  if (!service) {
    const url = process.env.VITE_SUPABASE_URL!;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    if (!url || !key) throw new Error("Missing Supabase service env vars");
    service = createClient(url, key, { auth: { persistSession: false } });
  }
  return service;
}

/** Anon client for public reads, used inside server functions. */
export function getAnonClient(): SupabaseClient {
  if (!anon) {
    const url = process.env.VITE_SUPABASE_URL!;
    const key = process.env.VITE_SUPABASE_ANON_KEY!;
    if (!url || !key) throw new Error("Missing Supabase anon env vars");
    anon = createClient(url, key, { auth: { persistSession: false } });
  }
  return anon;
}
