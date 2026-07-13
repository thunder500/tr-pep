import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, ADMIN_EMAIL } from "./lib/supabase";

type AuthState = { session: Session | null; loading: boolean; isAdmin: boolean };

const Ctx = createContext<AuthState>({ session: null, loading: true, isAdmin: false });
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const isAdmin =
    !!session?.user?.email && session.user.email.toLowerCase() === ADMIN_EMAIL;

  return (
    <Ctx.Provider value={{ session, loading, isAdmin }}>{children}</Ctx.Provider>
  );
}
