// Customer account module: Supabase auth client, auth context, and the sign-in
// / sign-up form. Consumed by the frontstore app via the "@customer" path alias.
export { supabaseBrowser, browserSupabase } from "./client";
export { AuthProvider, useAuth } from "./auth";
export { AuthForm } from "./auth-form";
