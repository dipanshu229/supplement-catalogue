import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Eye, EyeOff, Loader2, Lock } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const REMEMBERED_EMAIL_KEY = "diet-admin-email";
const BASE = import.meta.env.BASE_URL || "/";

function friendlyError(err: unknown): string {
  const message =
    err instanceof Error ? err.message : String(err ?? "");
  const lower = message.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "Email or password is wrong. Check the password and try again, or tap “Forgot password?”.";
  }
  if (lower.includes("email not confirmed")) {
    return "This email is not confirmed yet. Open the confirmation link sent to your email, then sign in.";
  }
  if (lower.includes("rate limit") || lower.includes("too many")) {
    return "Too many tries. Wait a few minutes, then try again.";
  }
  if (
    lower.includes("fetch") ||
    lower.includes("network") ||
    lower.includes("failed to")
  ) {
    return "No internet connection. Check your network and try again.";
  }
  return message || "Could not sign in. Please try again.";
}

/**
 * Simple admin sign-in shared by /admin, /admin/login and /auth.
 * - Email is remembered on this device after a successful login.
 * - The Supabase session is persisted (see lib/supabase.ts), so the
 *   admin stays signed in on this phone/browser until they sign out.
 */
export default function AdminLogin({
  onSuccess,
}: {
  onSuccess?: () => void;
}) {
  const navigate = useNavigate();
  const { signIn, signOut } = useAuth();
  const [email, setEmail] = useState(
    () => localStorage.getItem(REMEMBERED_EMAIL_KEY) ?? "",
  );
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  // If the email is already remembered, jump straight to the password.
  useEffect(() => {
    if (email) passwordRef.current?.focus();
    else emailRef.current?.focus();
    // Only on first mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSigningIn(true);
    setError("");
    setNotice("");
    try {
      const cleanEmail = email.trim().toLowerCase();
      await signIn(cleanEmail, password);

      const [p, o] = await Promise.all([
        supabase.rpc("is_admin"),
        supabase.rpc("is_orders_admin"),
      ]);

      if (p.data !== true && o.data !== true) {
        await signOut();
        setError(
          "This email signed in, but it does not have admin access. Use the admin email.",
        );
        return;
      }

      localStorage.setItem(REMEMBERED_EMAIL_KEY, cleanEmail);
      onSuccess?.();
    } catch (err) {
      console.error("Admin sign-in error:", err);
      setError(friendlyError(err));
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleForgotPassword = async () => {
    const cleanEmail = email.trim().toLowerCase();
    setError("");
    setNotice("");
    if (!cleanEmail) {
      setError("Type your admin email above first, then tap “Forgot password?”.");
      emailRef.current?.focus();
      return;
    }
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(
      cleanEmail,
      { redirectTo: `${window.location.origin}/admin` },
    );
    if (resetError) {
      setError(friendlyError(resetError));
    } else {
      setNotice(
        `Password reset link sent to ${cleanEmail}. Open it on this phone and you will land in the admin panel.`,
      );
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-black px-6 py-10 text-white">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <img
            src={`${BASE}logoo.png`}
            alt="The Diet Store Jind"
            className="mx-auto mb-4 h-14 w-auto object-contain"
          />
          <h1 className="font-['Orbitron'] text-2xl font-normal uppercase tracking-[0.15em]">
            Admin Panel
          </h1>
          <p className="mt-2 text-sm text-[#999999]">
            Sign in once — you will stay logged in on this device.
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label htmlFor="admin-email" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#999999]">
              Email
            </label>
            <Input
              ref={emailRef}
              id="admin-email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder="Admin email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-12 border-[#2b2a27] bg-[#111111] text-base text-white placeholder:text-[#999999] focus-visible:border-[#c2202f]/40"
              disabled={isSigningIn}
              required
            />
          </div>
          <div>
            <label htmlFor="admin-password" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#999999]">
              Password
            </label>
            <div className="relative">
              <Input
                ref={passwordRef}
                id="admin-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-12 border-[#2b2a27] bg-[#111111] pr-12 text-base text-white placeholder:text-[#999999] focus-visible:border-[#c2202f]/40"
                disabled={isSigningIn}
                required
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center text-[#999999] hover:text-white"
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {error && (
            <p role="alert" className="border border-[#c2202f]/40 bg-[#c2202f]/10 px-3 py-2.5 text-sm text-[#ff8a94]">
              {error}
            </p>
          )}
          {notice && (
            <p className="border border-emerald-500/40 bg-emerald-500/10 px-3 py-2.5 text-sm text-emerald-300">
              {notice}
            </p>
          )}

          <Button
            type="submit"
            className="h-12 w-full cursor-pointer bg-[#c2202f] text-base font-semibold text-white hover:bg-[#de3746]"
            disabled={isSigningIn}
          >
            {isSigningIn ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Signing in...
              </>
            ) : (
              <>
                <Lock className="mr-2 h-4 w-4" />
                Sign In
              </>
            )}
          </Button>

          <button
            type="button"
            onClick={handleForgotPassword}
            className="w-full cursor-pointer py-1 text-center text-sm font-semibold text-[#999999] hover:text-white"
          >
            Forgot password?
          </button>
        </form>

        <button
          onClick={() => navigate("/")}
          className="mt-6 w-full cursor-pointer text-center text-xs text-[#999999] hover:text-white"
        >
          ← Back to home
        </button>
      </div>
    </div>
  );
}
