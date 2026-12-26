"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";

import { ErrorBanner } from "@/components/shared/ErrorBanner";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";
import { ApiError, api } from "@/lib/api";
import { ROLE_HOME_ROUTE } from "@/lib/constants";
import type { UserProfile } from "@/types/user";

export default function LoginPage() {
  const router = useRouter();
  const { signIn, signOut } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    setInfo(null);
    setSubmitting(true);

    try {
      await signIn(email.trim(), password);
      const profile = await api.get<UserProfile>("/api/users/me");
      router.replace(ROLE_HOME_ROUTE[profile.role]);
    } catch (err) {
      await signOut().catch(() => undefined);
      if (err instanceof ApiError) {
        if (err.status === 403) {
          setError("Your account has been deactivated. Contact the administrator.");
        } else if (err.status === 0) {
          setError("Connection lost. Please check your network and try again.");
        } else {
          setError(err.message);
        }
      } else {
        const firebaseCode =
          typeof err === "object" && err !== null && "code" in err
            ? String((err as { code?: unknown }).code ?? "")
            : "";
        if (
          firebaseCode === "auth/invalid-credential" ||
          firebaseCode === "auth/wrong-password" ||
          firebaseCode === "auth/user-not-found"
        ) {
          setError("Invalid email or password.");
        } else if (firebaseCode) {
          setError(`Sign-in failed (${firebaseCode}).`);
        } else {
          setError("Sign-in failed. Check browser console for details.");
        }
        console.error("Login error:", err);
      }
    } finally {
      setSubmitting(false);
    }
  }

  function handleForgotPassword(): void {
    setError(null);
    setInfo("Forgot your password? Please contact the ScanMark administrator to have your password reset.");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-sm rounded-md border border-border bg-card p-8">
        <div className="flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="ScanMark logo" className="h-10 w-10" />
          <h1 className="mt-4 text-2xl font-semibold tracking-[-0.96px] text-navy dark:text-foreground">
            ScanMark
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Code 128 Barcode Attendance
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
          {info && (
            <div className="rounded-md border border-success/30 border-l-4 border-l-success bg-success-light px-4 py-3 text-sm text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
              {info}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="email" className="block text-sm font-medium text-foreground">
              Email
            </label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@university.edu"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="password" className="block text-sm font-medium text-foreground">
              Password
            </label>
            <div className="relative">
              <Input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-400 hover:text-navy dark:hover:text-slate-200"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? (
              <span className="inline-flex items-center gap-2">
                <LoadingSpinner size="sm" />
                Signing In...
              </span>
            ) : (
              "Sign In"
            )}
          </Button>
        </form>

        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={handleForgotPassword}
            className="text-xs text-slate-500 underline-offset-4 hover:text-navy hover:underline dark:hover:text-slate-200"
          >
            Forgot password?
          </button>
        </div>
      </div>
    </main>
  );
}
