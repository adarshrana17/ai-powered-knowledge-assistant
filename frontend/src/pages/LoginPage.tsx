import { useState } from "react";
import type { FormEvent } from "react";
import { AppLogo } from "../components/AppLogo";
import { useAuth } from "../context/auth-context";

interface LoginPageProps {
  onNavigate: (path: "/register" | "/", notice?: string) => void;
  notice?: string;
}

export function LoginPage({ onNavigate, notice }: LoginPageProps) {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    if (!email.trim() || !password) {
      setError("Email and password are required");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      await login(email, password);
      onNavigate("/");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to login at the moment"
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[#060714] p-4 text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_15%_15%,rgba(99,102,241,0.16),transparent_42%),radial-gradient(circle_at_85%_85%,rgba(139,92,246,0.14),transparent_45%)]"
      />

      <div className="relative z-10 w-full max-w-md rounded-2xl border border-white/[0.08] bg-[#0e1026]/95 p-6 shadow-2xl shadow-black/60 backdrop-blur-md sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <AppLogo className="h-10 w-10 shrink-0 shadow-md shadow-indigo-950/60" />
          <div>
            <h1 className="text-base font-semibold text-white sm:text-lg">
              AI-Powered Knowledge Assistant
            </h1>
            <p className="text-xs text-slate-400">
              Sign in to access your conversations
            </p>
          </div>
        </div>

        {notice && (
          <div className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-950/40 px-4 py-2.5 text-xs text-emerald-200 sm:text-sm">
            {notice}
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl border border-red-500/30 bg-red-950/40 px-4 py-2.5 text-xs text-red-200 sm:text-sm">
            {error}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="w-full rounded-xl border border-white/10 bg-[#151835] px-3.5 py-2.5 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-indigo-400/60"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-xl border border-white/10 bg-[#151835] py-2.5 pl-3.5 pr-16 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-indigo-400/60"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs text-slate-400 hover:bg-white/[0.06] hover:text-white"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-4 py-2.5 text-sm font-medium text-white shadow-md shadow-indigo-950/60 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-400 sm:text-sm">
          Don&apos;t have an account?{" "}
          <button
            type="button"
            onClick={() => onNavigate("/register")}
            className="font-medium text-indigo-400 hover:text-indigo-300"
          >
            Create an account
          </button>
        </p>
      </div>
    </div>
  );
}
