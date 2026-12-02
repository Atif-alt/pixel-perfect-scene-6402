import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
export const DEMO_USERS = ["Atif", "Sara", "Alex"] as const;
export const DEMO_PASSWORD = "DocSpace-demo-2026!";
type Auth = {
  user: User | null;
  loading: boolean;
  error: string;
  switchUser: (name: string) => Promise<void>;
  signOut: () => Promise<void>;
};
const DemoContext = createContext<Auth>({
  user: null,
  loading: true,
  error: "",
  switchUser: async () => {},
  signOut: async () => {},
});
export function DemoProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  async function switchUser(name: string) {
    setLoading(true);
    setError("");
    const result = await supabase.auth.signInWithPassword({
      email: `${name.toLowerCase()}@docspace.demo`,
      password: DEMO_PASSWORD,
    });
    if (result.error) setError(result.error.message);
    else setUser(result.data.user);
    setLoading(false);
  }
  async function signOut() {
    const result = await supabase.auth.signOut();
    if (result.error) throw result.error;
    setUser(null);
    setError("");
  }
  useEffect(() => {
    let active = true;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setUser(session?.user ?? null);
    });
    void supabase.auth.getUser().then(({ data }) => {
      if (!active) return;
      if (data.user) {
        setUser(data.user);
        setLoading(false);
      } else setLoading(false);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);
  return (
    <DemoContext.Provider value={{ user, loading, error, switchUser, signOut }}>
      {children}
    </DemoContext.Provider>
  );
}
export function useDemoAuth() {
  return useContext(DemoContext);
}
