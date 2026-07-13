import { createClient } from "@supabase/supabase-js";

/**
 * SSR-safe browser Supabase client.
 *
 * This app server-renders, so session persistence and token refresh must only
 * run in the browser (there is no localStorage on the server). detectSessionInUrl
 * stays on so the OAuth redirect back to /account can hydrate the session.
 */
export const supabaseBrowser = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
  {
    auth: {
      persistSession: typeof window !== "undefined",
      autoRefreshToken: typeof window !== "undefined",
      detectSessionInUrl: true,
    },
  }
);

/** Backwards-compatible alias for the previous export name. */
export const browserSupabase = supabaseBrowser;
