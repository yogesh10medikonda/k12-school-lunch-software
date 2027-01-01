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
    <div className="flex min-h-[100dvh] w-full flex-col items-center justify-center overflow-x-clip bg-transparent p-4 text-stone-100 sm:p-6 lg:p-10">
      {/* Top Back Navigation */}
      <div className="relative z-10 mb-5 flex w-full max-w-4xl flex-wrap items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-stone-200 backdrop-blur-sm transition hover:border-[#5ce6a5]/50 hover:bg-[#5ce6a5]/10 hover:text-[#5ce6a5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5ce6a5] focus-visible:ring-offset-2 focus-visible:ring-offset-[#070707]"
        >
          <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Back to Home</span>
        </Link>

        <Link
          href="/onboarding"
          className="rounded-lg px-2 py-1 text-xs font-semibold text-[#5ce6a5] underline-offset-4 transition hover:text-[#7ef0b9] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5ce6a5] focus-visible:ring-offset-2 focus-visible:ring-offset-[#070707]"
        >
          New school? Request setup
        </Link>
      </div>

      {/* Main Card */}
      <div className="relative grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-xl border border-white/[0.1] bg-[#0d0d0e]/82 shadow-2xl shadow-black/75 backdrop-blur-md lg:grid-cols-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px bg-gradient-to-r from-transparent via-[#5ce6a5]/60 to-transparent"
        />

        {/* Left Matte Obsidian Brand Panel */}
        <div className="flex min-w-0 flex-col justify-between border-b border-white/[0.08] bg-[#0a120f]/75 p-6 text-stone-100 sm:p-8 lg:col-span-2 lg:border-b-0 lg:border-r">
          <div className="space-y-5">
            <Link
              href="/"
              className="inline-flex min-w-0 items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5ce6a5] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a120f]"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[#5ce6a5]/40 bg-[#0d1411] text-[#5ce6a5] shadow-[0_0_16px_rgba(92,230,165,0.16)]">
                <UtensilsCrossed className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="font-[family-name:var(--font-fraunces)] break-words text-lg font-semibold tracking-tight text-stone-100">
                  <span className="text-[#5ce6a5]">N</span>utriKitchen
                </div>
                <div className="break-words text-[11px] font-medium text-stone-400">
                  Staff workspace
                </div>
              </div>
            </Link>

            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5ce6a5]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Role-based access
            </p>

            <div className="space-y-2.5">
              <h1 className="font-[family-name:var(--font-fraunces)] break-words text-[clamp(1.6rem,3vw,2.1rem)] font-semibold leading-tight tracking-tight text-stone-100">
                School staff sign in
              </h1>
              <p className="break-words text-xs leading-relaxed text-stone-400 sm:text-sm">
                Sign in with the email and password issued by your school
                Administrator. Access permissions are verified on the server.
              </p>
            </div>
          </div>

          <div className="relative z-10 mt-8 space-y-3 border-t border-white/[0.08] pt-6 text-xs">
            <div className="flex items-start gap-2.5 font-medium text-stone-300">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-[#5ce6a5]"
                aria-hidden="true"
              />
              <span>Server-verified role-based access control</span>
            </div>
            <div className="flex items-start gap-2.5 font-medium text-stone-300">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-[#5ce6a5]"
                aria-hidden="true"
              />
              <span>Time-limited session tokens</span>
            </div>
            <div className="pt-2">
              <Link
                href="/onboarding"
                className="group inline-flex flex-wrap items-center gap-1.5 rounded-md text-[#5ce6a5] underline decoration-[#5ce6a5]/40 underline-offset-4 transition hover:text-[#7ef0b9] hover:decoration-[#7ef0b9]"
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
          className="flex min-w-0 flex-col justify-center space-y-5 bg-transparent p-6 sm:p-8 lg:col-span-3"
        >
          <div className="min-w-0">
            <h2 className="font-[family-name:var(--font-fraunces)] break-words text-2xl font-semibold tracking-tight text-stone-100">
              Enter your credentials
            </h2>
            <p className="mt-1 break-words text-xs text-stone-400 sm:text-sm">
              Your assigned role is loaded automatically after sign in.
            </p>
          </div>

          {isReady && isAuthenticated && currentUser && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#5ce6a5]/25 bg-[#5ce6a5]/10 px-3.5 py-2.5 text-xs text-[#d8ffec]">
              <span>
                Signed in as <strong>{currentUser.name}</strong> ({currentUser.role}).
              </span>
              <Link
                href={currentUser.role === 'Super Admin' ? '/super-admin' : '/dashboard'}
                className="font-semibold text-[#5ce6a5] underline underline-offset-2 hover:text-[#7ef0b9]"
              >
                {currentUser.role === 'Super Admin' ? 'Open Super Admin Console' : 'Go to Dashboard'}
              </Link>
            </div>
          )}

          {displayedError && (
            <div
              id="login-error"
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-rose-400"
                aria-hidden="true"
              />
              <span className="break-words">{displayedError}</span>
            </div>
          )}

          <div className="space-y-4">
            <div className="min-w-0 space-y-1.5">
              <label
                htmlFor="staff-email"
                className="block text-xs font-semibold text-stone-300"
              >
                Work Email
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500"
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
                  className="w-full min-w-0 rounded-xl border border-white/15 bg-[#09090b]/90 py-2.5 pl-9 pr-3.5 text-sm text-stone-100 placeholder:text-stone-500 outline-none transition focus:border-[#5ce6a5] focus:ring-2 focus:ring-[#5ce6a5]/20"
                />
              </div>
            </div>

            <div className="min-w-0 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="staff-password"
                  className="block text-xs font-semibold text-stone-300"
                >
                  Password
                </label>
                <Link
                  href={forgotHref}
                  className="rounded text-xs font-semibold text-[#5ce6a5] underline-offset-4 transition hover:text-[#7ef0b9] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5ce6a5] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0d0d0e]"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500"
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
                    'w-full min-w-0 rounded-xl border bg-[#09090b]/90 py-2.5 pl-9 pr-10 text-sm text-stone-100 placeholder:text-stone-500 outline-none transition focus:ring-2',
                    displayedError
                      ? 'border-rose-500/60 focus:border-rose-400 focus:ring-rose-500/20'
                      : 'border-white/15 focus:border-[#5ce6a5] focus:ring-[#5ce6a5]/20'
                  )}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-stone-500 transition hover:text-stone-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5ce6a5]"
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
            className="group inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#5ce6a5] px-4 py-3 text-center text-sm font-semibold text-[#050806] transition hover:bg-[#7ef0b9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5ce6a5] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d0d0e] disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                <span>Signing in&hellip;</span>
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

          <p className="text-[11px] leading-relaxed text-stone-400">
            Forgot your password?{' '}
            <Link
              href={forgotHref}
              className="font-semibold text-[#5ce6a5] underline underline-offset-2 hover:text-[#7ef0b9]"
            >
              Reset it with a 6-digit email code
            </Link>
            . Need staff access? Ask your school Administrator to add your
            account in Settings.{' '}
            <Link
              href="/super-admin/login"
              className="text-stone-400 underline underline-offset-2 hover:text-stone-200"
            >
              Platform owner?
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}