'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ShieldCheck,
  ArrowLeft,
  ArrowRight,
  Lock,
  Mail,
  Globe,
  Building2,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
} from 'lucide-react';
import { useRole } from '@/lib/auth/roles';
import { logProductEvent } from '@/lib/analytics';
import { cn } from '@/lib/utils/cn';

export default function SuperAdminLoginPage() {
  const router = useRouter();
  const { login, logout, isReady, isAuthenticated, isSuperAdmin, currentUser, authError } =
    useRole();

  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const displayedError = formError ?? authError;
  const forgotHref = email.trim()
    ? `/forgot-password?email=${encodeURIComponent(email.trim().toLowerCase())}`
    : '/forgot-password';

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password) {
      setFormError('Enter both your Super Admin email and password.');
      return;
    }

    setFormError(null);
    setIsSubmitting(true);

    try {
      const profile = await login(trimmedEmail, password);
      if (profile.role !== 'Super Admin') {
        logout();
        setFormError(
          'This login is restricted to Super Admin accounts. School staff and administrators should sign in at the School Staff Portal.'
        );
        setIsSubmitting(false);
        return;
      }

      void logProductEvent('login', {
        role: profile.role,
        path: '/super-admin/login',
      });
      router.replace('/super-admin');
    } catch (err) {
      setFormError(
        err instanceof Error && err.message
          ? err.message
          : 'Invalid email or password.'
      );
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-[100dvh] w-full flex-col items-center justify-center overflow-x-clip bg-gradient-to-br from-slate-950 via-slate-900 to-violet-950 p-4 sm:p-6 lg:p-10">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div className="absolute -top-32 left-1/2 h-[420px] w-[min(92vw,780px)] -translate-x-1/2 rounded-full bg-violet-500/20 blur-3xl" />
        <div className="absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-emerald-500/10 blur-3xl" />
      </div>

      <div className="relative z-10 mb-5 flex w-full max-w-4xl flex-wrap items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-slate-200 backdrop-blur-sm transition hover:border-violet-400/50 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Back to Home</span>
        </Link>

        <Link
          href="/login"
          className="rounded-lg px-2 py-1 text-xs font-semibold text-emerald-300 underline-offset-4 transition hover:text-emerald-200 hover:underline"
        >
          School Staff Sign In
        </Link>
      </div>

      <div className="relative z-10 grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-3xl border border-white/15 bg-slate-900/90 shadow-2xl backdrop-blur-xl lg:grid-cols-5">
        <div className="relative flex min-w-0 flex-col justify-between overflow-hidden bg-gradient-to-br from-violet-950 via-slate-950 to-slate-900 p-6 text-white sm:p-8 lg:col-span-2">
          <div className="relative z-10 space-y-5">
            <div className="inline-flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-400 to-fuchsia-500 text-slate-950 shadow-lg shadow-violet-500/20">
                <Globe className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-base font-bold tracking-tight">
                  NutriKitchen OS
                </div>
                <div className="text-[11px] font-medium text-violet-300">
                  Platform Owner Console
                </div>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/35 bg-violet-500/15 px-3 py-1 text-[11px] font-semibold text-violet-200">
              <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
              Super Admin Access Only
            </span>

            <div className="space-y-2.5">
              <h1 className="text-[clamp(1.45rem,3vw,1.95rem)] font-extrabold leading-tight tracking-tight">
                Manage All Client Schools
              </h1>
              <p className="text-xs leading-relaxed text-slate-300 sm:text-sm">
                Review incoming school onboarding requests, activate or suspend
                workspaces, spin up demo schools, and monitor any school in real
                time.
              </p>
            </div>
          </div>

          <div className="relative z-10 mt-8 space-y-3 border-t border-white/10 pt-6 text-xs text-violet-200">
            <div className="flex items-start gap-2.5 font-medium">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" aria-hidden="true" />
              <span>Separate from individual school staff logins</span>
            </div>
            <div className="flex items-start gap-2.5 font-medium">
              <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" aria-hidden="true" />
              <span>One-click workspace monitoring with exit banner</span>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSignIn}
          className="flex min-w-0 flex-col justify-center space-y-5 bg-white p-6 sm:p-8 lg:col-span-3"
        >
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900">
              Platform Owner Sign In
            </h2>
            <p className="mt-1 text-xs text-slate-500 sm:text-sm">
              Enter your Super Admin credentials to open the central console.
            </p>
          </div>

          {isReady && isAuthenticated && isSuperAdmin && currentUser && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-violet-200 bg-violet-50 px-3.5 py-2.5 text-xs text-violet-900">
              <span>
                Signed in as <strong>{currentUser.name}</strong> (Super Admin).
              </span>
              <Link
                href="/super-admin"
                className="font-semibold text-violet-800 underline underline-offset-2 hover:text-violet-950"
              >
                Open Console
              </Link>
            </div>
          )}

          {displayedError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="break-words">{displayedError}</span>
            </div>
          )}

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="sa-email"
                className="block text-xs font-semibold text-slate-700"
              >
                Super Admin Email
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="sa-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="care@nutrikitchen.cv"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3.5 text-sm text-slate-900 shadow-sm outline-none transition focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="sa-password"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Password
                </label>
                <Link
                  href={forgotHref}
                  className="text-xs font-semibold text-violet-700 underline-offset-4 hover:text-violet-900 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="sa-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="Enter your password"
                  className={cn(
                    'w-full rounded-xl border bg-white py-2.5 pl-9 pr-10 text-sm text-slate-900 shadow-sm outline-none transition focus:ring-4',
                    displayedError
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/10'
                      : 'border-slate-200 focus:border-violet-500 focus:ring-violet-500/10'
                  )}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-700 to-slate-900 px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-violet-900/20 transition hover:-translate-y-0.5 hover:from-violet-800 hover:to-slate-950 disabled:cursor-not-allowed disabled:opacity-75 disabled:hover:translate-y-0"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Verifying Super Admin…</span>
              </>
            ) : (
              <>
                <span>Open Super Admin Console</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </>
            )}
          </button>

          <p className="text-[11px] leading-relaxed text-slate-500">
            School administrator or kitchen staff?{' '}
            <Link
              href="/login"
              className="font-semibold text-emerald-700 underline underline-offset-2 hover:text-emerald-900"
            >
              Sign in at the School Staff Portal
            </Link>
            .
          </p>
        </form>
      </div>
    </div>
  );
}