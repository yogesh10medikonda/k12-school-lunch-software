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
  UtensilsCrossed,
  CheckCircle2,
  AlertCircle,
  Leaf,
  Sprout,
  Eye,
  EyeOff,
  Loader2,
} from 'lucide-react';
import { useRole } from '@/lib/auth/roles';
import { logProductEvent } from '@/lib/analytics';
import { cn } from '@/lib/utils/cn';

export default function StaffLoginPage() {
  const router = useRouter();
  const { login, isReady, isAuthenticated, currentUser, authError } = useRole();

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
      setFormError('Enter both your work email and password.');
      return;
    }

    setFormError(null);
    setIsSubmitting(true);

    try {
      const profile = await login(trimmedEmail, password);
      void logProductEvent('login', {
        role: profile.role,
        path: '/login',
      });
      router.replace(
        profile.role === 'Super Admin' ? '/super-admin' : '/dashboard'
      );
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
    <div className="relative flex min-h-[100dvh] w-full flex-col items-center justify-center overflow-x-clip bg-gradient-to-b from-emerald-50/90 via-[#f4f8f6] to-slate-50 p-4 sm:p-6 lg:p-10">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div className="absolute -top-32 left-1/2 h-[420px] w-[min(92vw,780px)] -translate-x-1/2 rounded-full bg-gradient-to-r from-emerald-300/35 via-teal-200/30 to-emerald-200/25 blur-3xl" />
        <div className="absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-teal-300/20 blur-3xl" />
        <div className="absolute top-24 -left-24 h-64 w-64 rounded-full bg-emerald-300/20 blur-3xl" />
        <div className="absolute -bottom-16 -right-16 rotate-[-18deg] text-emerald-900/[0.045]">
          <Leaf className="h-96 w-96" strokeWidth={1.1} />
        </div>
        <div className="absolute -top-12 -left-12 rotate-12 text-teal-800/[0.04]">
          <Sprout className="h-72 w-72" strokeWidth={1.2} />
        </div>
      </div>

      {/* Top Back Navigation */}
      <div className="relative z-10 mb-5 flex w-full max-w-4xl flex-wrap items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/85 px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm backdrop-blur-sm transition hover:border-emerald-300 hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
        >
          <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Back to Home</span>
        </Link>

        <Link
          href="/onboarding"
          className="rounded-lg px-2 py-1 text-xs font-semibold text-emerald-800 underline-offset-4 transition hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
        >
          New school? Request setup
        </Link>
      </div>

      {/* Main Card */}
      <div className="relative z-10 grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-3xl border border-slate-200/90 bg-white/95 shadow-2xl shadow-slate-900/10 backdrop-blur-xl lg:grid-cols-5">
        {/* Left Dark Emerald Panel */}
        <div className="relative flex min-w-0 flex-col justify-between overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 p-6 text-white sm:p-8 lg:col-span-2">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-emerald-500/20 blur-3xl"
          />

          <div className="relative z-10 space-y-5">
            <Link
              href="/"
              className="inline-flex min-w-0 items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-950 shadow-lg shadow-emerald-500/20">
                <UtensilsCrossed className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="break-words text-base font-bold tracking-tight">
                  NutriKitchen OS
                </div>
                <div className="break-words text-[11px] font-medium text-emerald-300">
                  K-12 School Lunch Suite
                </div>
              </div>
            </Link>

            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-200">
                <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                Verified Staff Access
              </span>
            </div>

            <div className="space-y-2.5">
              <h1 className="break-words text-[clamp(1.5rem,3vw,2rem)] font-extrabold leading-tight tracking-tight">
                School Staff Sign In
              </h1>
              <p className="break-words text-xs leading-relaxed text-slate-300 sm:text-sm">
                Sign in with the email and password issued by your school
                Administrator. Access permissions are verified on the server.
              </p>
            </div>
          </div>

          <div className="relative z-10 mt-8 space-y-3 border-t border-white/10 pt-6 text-xs">
            <div className="flex items-start gap-2.5 font-medium text-emerald-200">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                aria-hidden="true"
              />
              <span>Server-verified role-based access control</span>
            </div>
            <div className="flex items-start gap-2.5 font-medium text-emerald-200">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                aria-hidden="true"
              />
              <span>Time-limited session tokens</span>
            </div>
            <div className="pt-2">
              <Link
                href="/onboarding"
                className="group inline-flex flex-wrap items-center gap-1.5 rounded-md text-emerald-300 underline decoration-emerald-400/50 underline-offset-4 transition hover:text-white"
              >
                <span>Need an account? Request school onboarding</span>
                <ArrowRight
                  className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>
        </div>

        {/* Right Sign-In Form */}
        <form
          onSubmit={handleSignIn}
          className="flex min-w-0 flex-col justify-center space-y-5 bg-white p-6 sm:p-8 lg:col-span-3"
        >
          <div className="min-w-0">
            <h2 className="break-words text-lg font-bold tracking-tight text-slate-900">
              Enter your credentials
            </h2>
            <p className="mt-1 break-words text-xs text-slate-500 sm:text-sm">
              Your assigned role is loaded automatically after sign in.
            </p>
          </div>

          {isReady && isAuthenticated && currentUser && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2.5 text-xs text-emerald-900">
              <span>
                Signed in as <strong>{currentUser.name}</strong> ({currentUser.role}).
              </span>
              <Link
                href={currentUser.role === 'Super Admin' ? '/super-admin' : '/dashboard'}
                className="font-semibold text-emerald-800 underline underline-offset-2 hover:text-emerald-950"
              >
                {currentUser.role === 'Super Admin' ? 'Open Super Admin Console' : 'Go to Dashboard'}
              </Link>
            </div>
          )}

          {displayedError && (
            <div
              id="login-error"
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span className="break-words">{displayedError}</span>
            </div>
          )}

          <div className="space-y-4">
            <div className="min-w-0 space-y-1.5">
              <label
                htmlFor="staff-email"
                className="block text-xs font-semibold text-slate-700"
              >
                Work Email
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="staff-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="you@school.edu"
                  className="w-full min-w-0 rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3.5 text-sm text-slate-900 shadow-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                />
              </div>
            </div>

            <div className="min-w-0 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="staff-password"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Password
                </label>
                <Link
                  href={forgotHref}
                  className="rounded text-xs font-semibold text-emerald-700 underline-offset-4 transition hover:text-emerald-900 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1"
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
                  id="staff-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  aria-invalid={Boolean(displayedError)}
                  aria-describedby={displayedError ? 'login-error' : undefined}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="Enter your password"
                  className={cn(
                    'w-full min-w-0 rounded-xl border bg-white py-2.5 pl-9 pr-10 text-sm text-slate-900 shadow-sm outline-none transition focus:ring-4',
                    displayedError
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/10'
                      : 'border-slate-200 focus:border-emerald-500 focus:ring-emerald-500/10'
                  )}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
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
            className="group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 px-4 py-3.5 text-center text-sm font-semibold text-white shadow-lg shadow-emerald-700/20 transition duration-200 hover:-translate-y-0.5 hover:from-emerald-800 hover:to-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-75 disabled:hover:translate-y-0"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                <span>Signing in…</span>
              </>
            ) : (
              <>
                <span>Sign in</span>
                <ArrowRight
                  className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </>
            )}
          </button>

          <p className="text-[11px] leading-relaxed text-slate-500">
            Forgot your password?{' '}
            <Link
              href={forgotHref}
              className="font-semibold text-emerald-700 underline underline-offset-2 hover:text-emerald-900"
            >
              Reset it with a 6-digit email code
            </Link>
            . Need staff access? Ask your school Administrator to add your
            account in Settings.{' '}
            <Link
              href="/super-admin/login"
              className="text-slate-400 underline underline-offset-2 hover:text-slate-600"
            >
              Platform owner?
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
