'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ShieldCheck,
  ArrowLeft,
  ArrowRight,
  Lock,
  Mail,
  KeyRound,
  UtensilsCrossed,
  CheckCircle2,
  AlertCircle,
  Leaf,
  Sprout,
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { apiClient, AppApiError } from '@/lib/api/client';
import { cn } from '@/lib/utils/cn';

type Step = 'request' | 'reset' | 'done';

function ForgotPasswordContent() {
  const searchParams = useSearchParams();
  const initialEmail = (searchParams.get('email') || '').trim().toLowerCase();
  const isSetupMode = searchParams.get('mode') === 'setup';

  const [step, setStep] = React.useState<Step>(
    isSetupMode && initialEmail ? 'reset' : 'request'
  );
  const [email, setEmail] = React.useState(initialEmail);
  const [code, setCode] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [resending, setResending] = React.useState(false);
  const [cooldown, setCooldown] = React.useState(0);
  const [error, setError] = React.useState<string | null>(null);
  const [info, setInfo] = React.useState<string | null>(
    isSetupMode && initialEmail
      ? 'Enter the 6-digit setup code sent to your email and choose a password (minimum 10 characters).'
      : null
  );

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmed = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError('Enter a valid work email address.');
      return;
    }

    setError(null);
    setInfo(null);
    setIsSubmitting(true);
    try {
      const res = await apiClient<unknown>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: trimmed }),
      });
      setEmail(trimmed);
      setInfo(
        res.message ||
          'If an active account exists for that email, a 6-digit verification code has been sent.'
      );
      setCooldown(60);
      setStep('reset');
    } catch (err) {
      setError(
        err instanceof AppApiError || err instanceof Error
          ? err.message
          : 'Could not request a verification code.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendCode = async () => {
    if (resending || cooldown > 0) return;

    const trimmed = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError('Enter a valid work email address first.');
      return;
    }

    setError(null);
    setResending(true);
    try {
      const res = await apiClient<unknown>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: trimmed }),
      });
      setCode('');
      setInfo(
        res.message ||
          'If an active account exists for that email, a fresh 6-digit code has been sent.'
      );
      setCooldown(60);
    } catch (err) {
      setError(
        err instanceof AppApiError || err instanceof Error
          ? err.message
          : 'Could not resend verification code.'
      );
    } finally {
      setResending(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedEmail = email.trim().toLowerCase();
    const trimmedCode = code.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Enter a valid work email address.');
      return;
    }
    if (!/^\d{6}$/.test(trimmedCode)) {
      setError('Enter the 6-digit verification code from your email.');
      return;
    }
    if (newPassword.length < 10 || newPassword.length > 200) {
      setError('New password must be between 10 and 200 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      const res = await apiClient<unknown>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email: trimmedEmail,
          code: trimmedCode,
          newPassword,
        }),
      });
      setInfo(
        res.message || 'Password updated successfully. You can now sign in.'
      );
      setCode('');
      setNewPassword('');
      setConfirmPassword('');
      setStep('done');
    } catch (err) {
      setError(
        err instanceof AppApiError || err instanceof Error
          ? err.message
          : 'Invalid or expired verification code.'
      );
    } finally {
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
          href="/login"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/85 px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm backdrop-blur-sm transition hover:border-emerald-300 hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
        >
          <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Back to Sign In</span>
        </Link>

        <Link
          href="/"
          className="rounded-lg px-2 py-1 text-xs font-semibold text-emerald-800 underline-offset-4 transition hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
        >
          NutriKitchen Home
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
                {isSetupMode ? 'Account Setup' : 'Email OTP Recovery'}
              </span>
            </div>

            <div className="space-y-2.5">
              <h1 className="break-words text-[clamp(1.5rem,3vw,2rem)] font-extrabold leading-tight tracking-tight">
                {isSetupMode ? 'Set Up Your Password' : 'Reset Your Password'}
              </h1>
              <p className="break-words text-xs leading-relaxed text-slate-300 sm:text-sm">
                {isSetupMode
                  ? 'Activate your approved Administrator account using the 6-digit setup code sent to your email.'
                  : 'Enter your work email to receive a one-time 6-digit code and set a new password securely.'}
              </p>
            </div>
          </div>

          <div className="relative z-10 mt-8 space-y-3 border-t border-white/10 pt-6 text-xs">
            <div className="flex items-start gap-2.5 font-medium text-emerald-200">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                aria-hidden="true"
              />
              <span>Single-use 6-digit verification codes</span>
            </div>
            <div className="flex items-start gap-2.5 font-medium text-emerald-200">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                aria-hidden="true"
              />
              <span>Previous active sessions are signed out on reset</span>
            </div>
          </div>
        </div>

        {/* Right Panel */}
        <div className="flex min-w-0 flex-col justify-center space-y-5 bg-white p-6 sm:p-8 lg:col-span-3">
          {step === 'request' && (
            <form onSubmit={handleRequestCode} className="space-y-5">
              <div className="min-w-0">
                <h2 className="break-words text-lg font-bold tracking-tight text-slate-900">
                  Request a verification code
                </h2>
                <p className="mt-1 break-words text-xs text-slate-500 sm:text-sm">
                  We will send a 6-digit code if an active staff account matches
                  your email address.
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="break-words">{error}</span>
                </div>
              )}

              <div className="min-w-0 space-y-1.5">
                <label
                  htmlFor="reset-email"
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
                    id="reset-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="you@school.edu"
                    className="w-full min-w-0 rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3.5 text-sm text-slate-900 shadow-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                  />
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
                    <span>Sending code…</span>
                  </>
                ) : (
                  <>
                    <span>Send 6-digit code</span>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </>
                )}
              </button>

              <p className="text-center text-[11px] text-slate-500">
                Already have a 6-digit code?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep('reset');
                  }}
                  className="font-semibold text-emerald-700 underline underline-offset-2 hover:text-emerald-900"
                >
                  Enter it now
                </button>
              </p>
            </form>
          )}

          {step === 'reset' && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div className="min-w-0">
                <h2 className="break-words text-lg font-bold tracking-tight text-slate-900">
                  {isSetupMode ? 'Activate your account' : 'Enter code & new password'}
                </h2>
                <p className="mt-1 break-words text-xs text-slate-500 sm:text-sm">
                  Check your inbox (and spam folder) for a 6-digit code from
                  NutriKitchen OS.
                </p>
              </div>

              {info && (
                <div
                  role="status"
                  className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/90 px-3.5 py-2.5 text-xs text-emerald-900"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                  <span className="break-words">{info}</span>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="break-words">{error}</span>
                </div>
              )}

              <div className="space-y-3.5">
                <div className="min-w-0 space-y-1.5">
                  <label
                    htmlFor="verify-email"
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
                      id="verify-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="you@school.edu"
                      className="w-full min-w-0 rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3.5 text-sm text-slate-900 shadow-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                    />
                  </div>
                </div>

                <div className="min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="otp-code"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      6-Digit Verification Code
                    </label>
                    <button
                      type="button"
                      disabled={resending || cooldown > 0}
                      onClick={handleResendCode}
                      className="inline-flex items-center gap-1 rounded text-[11px] font-semibold text-emerald-700 underline-offset-2 hover:text-emerald-900 hover:underline disabled:cursor-not-allowed disabled:text-slate-400 disabled:no-underline"
                    >
                      <RefreshCw
                        className={cn('h-3 w-3', resending && 'animate-spin')}
                        aria-hidden="true"
                      />
                      {cooldown > 0 ? `Resend in ${cooldown}s` : resending ? 'Sending…' : 'Resend code'}
                    </button>
                  </div>
                  <div className="relative">
                    <KeyRound
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id="otp-code"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      pattern="\d{6}"
                      maxLength={6}
                      required
                      value={code}
                      onChange={(e) => {
                        setCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                        if (error) setError(null);
                      }}
                      placeholder="123456"
                      className="w-full min-w-0 rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3.5 text-sm font-semibold tracking-[0.28em] text-slate-900 shadow-sm outline-none transition placeholder:tracking-normal placeholder:font-normal focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                    />
                  </div>
                </div>

                <div className="min-w-0 space-y-1.5">
                  <label
                    htmlFor="new-password"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    New Password
                  </label>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id="new-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      minLength={10}
                      maxLength={200}
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="Minimum 10 characters"
                      className="w-full min-w-0 rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-10 text-sm text-slate-900 shadow-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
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

                <div className="min-w-0 space-y-1.5">
                  <label
                    htmlFor="confirm-password"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id="confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      minLength={10}
                      maxLength={200}
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="Re-enter your new password"
                      className="w-full min-w-0 rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3.5 text-sm text-slate-900 shadow-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                    />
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
                    <span>Updating password…</span>
                  </>
                ) : (
                  <>
                    <span>
                      {isSetupMode ? 'Activate Account & Set Password' : 'Reset Password'}
                    </span>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </>
                )}
              </button>

              <p className="text-center text-[11px] text-slate-500">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setInfo(null);
                    setStep('request');
                  }}
                  className="font-semibold text-emerald-700 underline underline-offset-2 hover:text-emerald-900"
                >
                  Use a different email address
                </button>
              </p>
            </form>
          )}

          {step === 'done' && (
            <div className="space-y-5 text-center sm:text-left">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 sm:mx-0">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-lg font-bold tracking-tight text-slate-900">
                  Password updated
                </h2>
                <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
                  {info ||
                    'Your password has been updated successfully. You can now sign in with your new password.'}
                </p>
              </div>
              <Link
                href="/login"
                className="group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-emerald-700/20 transition hover:from-emerald-800 hover:to-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
              >
                <span>Go to Sign In</span>
                <ArrowRight
                  className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-[100dvh] items-center justify-center bg-[#f4f8f6] text-slate-600">
          <div className="flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-white/90 px-5 py-3 text-sm font-medium shadow-sm">
            <Loader2 className="h-4 w-4 animate-spin text-emerald-700" aria-hidden="true" />
            <span>Loading recovery page...</span>
          </div>
        </div>
      }
    >
      <ForgotPasswordContent />
    </React.Suspense>
  );
}