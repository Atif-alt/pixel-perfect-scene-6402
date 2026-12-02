import { useState } from "react";
import { Mail, LockKeyhole, Loader2, ArrowRight, FileText, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { DEMO_USERS, useDemoAuth } from "./demo-auth";

export function AccountForm({ onSuccess }: { onSuccess?: () => void }) {
  const { switchUser } = useDemoAuth();
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  async function submit() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (mode === "signup") {
        const result = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (result.error) throw result.error;
        if (result.data.session) onSuccess?.();
        else setNotice("Check your email to confirm your account, then sign in.");
      } else if (mode === "forgot") {
        const result = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (result.error) throw result.error;
        setNotice("If an account exists for this email, you’ll receive a password reset link.");
      } else {
        const result = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (result.error) throw result.error;
        onSuccess?.();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="w-full max-w-sm mx-auto">
      <div className="flex items-center gap-2 mb-8 text-primary">
        <FileText size={28} />
        <span className="text-2xl font-bold text-foreground">
          DocSpace<span className="text-primary">.</span>
        </span>
      </div>
      <h1 className="text-2xl font-bold mb-2">
        {mode === "signup"
          ? "Create your account"
          : mode === "forgot"
            ? "Reset your password"
            : "Welcome to your workspace"}
      </h1>
      <p className="text-xs text-muted-foreground mb-7">
        {mode === "signup"
          ? "A space for your documents, with your own email."
          : mode === "forgot"
            ? "We’ll send a link to your email address."
            : "Sign in with your email to pick up where you left off."}
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        className="space-y-4"
      >
        <div>
          <label htmlFor="account-email" className="text-xs font-semibold block mb-2">
            Email address
          </label>
          <div className="flex items-center gap-3 border rounded-md bg-background px-3">
            <Mail size={16} className="text-muted-foreground" />
            <input
              id="account-email"
              aria-label="Email address"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-11 w-full min-w-0 bg-transparent text-sm outline-none"
              placeholder="you@example.com"
            />
          </div>
        </div>
        {mode !== "forgot" && (
          <div>
            <label htmlFor="account-password" className="text-xs font-semibold block mb-2">
              Password
            </label>
            <div className="flex items-center gap-3 border rounded-md bg-background px-3">
              <LockKeyhole size={16} className="text-muted-foreground" />
              <input
                id="account-password"
                aria-label="Password"
                type="password"
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                minLength={mode === "signup" ? 8 : 1}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 w-full min-w-0 bg-transparent text-sm outline-none"
                placeholder={mode === "signup" ? "At least 8 characters" : "Your password"}
              />
            </div>
          </div>
        )}
        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
        {notice && (
          <div
            role="status"
            className="text-xs text-success bg-success-soft rounded-md p-3 flex gap-2"
          >
            <CheckCircle2 size={16} className="shrink-0" />
            {notice}
          </div>
        )}
        <Button type="submit" disabled={busy} className="w-full h-11">
          {busy ? <Loader2 className="animate-spin" /> : <ArrowRight />}
          {mode === "signup" ? "Create account" : mode === "forgot" ? "Send reset link" : "Sign in"}
        </Button>
      </form>
      {mode === "login" && (
        <Button
          variant="link"
          className="px-0 text-xs mt-1"
          onClick={() => {
            setMode("forgot");
            setNotice("");
            setError("");
          }}
        >
          Forgot password?
        </Button>
      )}
      <p className="text-xs text-muted-foreground mt-4">
        {mode === "login" ? "New to DocSpace?" : "Already have an account?"}{" "}
        <Button
          variant="link"
          className="px-1 text-xs"
          onClick={() => {
            setMode(mode === "login" ? "signup" : "login");
            setError("");
            setNotice("");
          }}
        >
          {mode === "login" ? "Create account" : "Sign in"}
        </Button>
      </p>
      <div className="border-t mt-6 pt-5">
        <p className="text-xs text-muted-foreground mb-3">Or explore a public demo workspace</p>
        <div className="flex gap-2">
          {DEMO_USERS.map((name) => (
            <Button
              key={name}
              variant="outline"
              disabled={busy}
              className="flex-1 text-xs"
              onClick={() => {
                setBusy(true);
                void switchUser(name)
                  .then(() => onSuccess?.())
                  .catch((e) => setError(String(e)))
                  .finally(() => setBusy(false));
              }}
            >
              {name}
            </Button>
          ))}
        </div>
        <p className="text-[10px] text-muted-foreground mt-3">
          Demo accounts are public. Keep private documents in your own account.
        </p>
      </div>
    </div>
  );
}
export function AccountPage() {
  return (
    <main className="min-h-screen bg-card flex items-center justify-center px-6 py-12">
      <AccountForm />
    </main>
  );
}
