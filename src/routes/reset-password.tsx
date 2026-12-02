import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Reset password — DocSpace" },
      { name: "description", content: "Securely choose a new password for your DocSpace account." },
      { property: "og:title", content: "Reset password — DocSpace" },
      { property: "og:description", content: "Restore access to your document workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ResetPassword,
});
function ResetPassword() {
  const [recovery, setRecovery] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery")
      setRecovery(true);
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
    });
    return () => subscription.unsubscribe();
  }, []);
  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-card">
      <div className="w-full max-w-sm">
        <h1 className="text-2xl font-bold mb-4">Reset your password</h1>
        {done ? (
          <>
            <p className="text-sm text-success mb-5">Your password has been updated.</p>
            <Button asChild>
              <Link to="/">Go to workspace</Link>
            </Button>
          </>
        ) : !recovery ? (
          <>
            <p className="text-sm text-muted-foreground mb-5">
              Open the password reset link from your email to continue.
            </p>
            <Button asChild variant="outline">
              <Link to="/">Back to sign in</Link>
            </Button>
          </>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setBusy(true);
              setError("");
              void supabase.auth
                .updateUser({ password })
                .then((result) => {
                  if (result.error) setError(result.error.message);
                  else setDone(true);
                })
                .finally(() => setBusy(false));
            }}
          >
            <label className="block text-sm mb-2" htmlFor="new-password">
              New password
            </label>
            <input
              id="new-password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              className="border rounded-md bg-background w-full p-3 mb-4"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {error && (
              <p role="alert" className="text-xs text-destructive mb-4">
                {error}
              </p>
            )}
            <Button disabled={busy} type="submit">
              {busy ? "Updating…" : "Update password"}
            </Button>
          </form>
        )}
      </div>
    </main>
  );
}
