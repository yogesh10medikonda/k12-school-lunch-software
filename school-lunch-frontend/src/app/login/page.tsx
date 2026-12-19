'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ShieldCheck,
  Apple,
  PackageOpen,
  ChefHat,
  ArrowLeft,
  ArrowRight,
  Lock,
  UtensilsCrossed,
  CheckCircle2,
  AlertCircle,
  Leaf,
  Salad,
  Sprout,
  Eye,
  EyeOff,
  Loader2,
} from 'lucide-react';
import { MOCK_USERS, useRole, UserRole } from '@/lib/auth/roles';
import { cn } from '@/lib/utils/cn';

const ROLE_CARDS: Array<{
  role: UserRole;
  icon: React.ElementType;
  accent: string;
  badgeBg: string;
}> = [
  {
    role: 'Administrator',
    icon: ShieldCheck,
    accent: 'text-emerald-700',
    badgeBg: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  {
    role: 'Nutritionist',
    icon: Apple,
    accent: 'text-teal-700',
    badgeBg: 'bg-teal-50 text-teal-800 border-teal-200',
  },
  {
    role: 'Inventory Manager',
    icon: PackageOpen,
    accent: 'text-amber-700',
    badgeBg: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  {
    role: 'Kitchen Staff',
    icon: ChefHat,
    accent: 'text-sky-700',
    badgeBg: 'bg-sky-50 text-sky-800 border-sky-200',
  },
];

export default function StaffLoginPage() {
  const router = useRouter();
  const { activeRole, usersByRole, loginAs, setActiveRole } = useRole();
  const profiles = usersByRole ?? MOCK_USERS;

  const initialRole: UserRole = activeRole || 'Administrator';
  const [selectedRole, setSelectedRole] = React.useState<UserRole>(initialRole);
  const [passcode, setPasscode] = React.useState<string>(
    () => (profiles[initialRole] ?? MOCK_USERS[initialRole] ?? MOCK_USERS.Administrator).pin || '1234'
  );
  const [isPinDirty, setIsPinDirty] = React.useState(false);
  const [showPin, setShowPin] = React.useState(false);
  const [pinError, setPinError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const selectedProfile =
    profiles[selectedRole] ?? MOCK_USERS[selectedRole] ?? MOCK_USERS.Administrator;

  // Keep default/custom PIN synced on initial role hydration without overwriting user edits
  React.useEffect(() => {
    if (!isPinDirty) {
      setPasscode(selectedProfile.pin || '1234');
    }
  }, [selectedProfile.pin, isPinDirty]);

  const handleSelectRole = (role: UserRole) => {
    const user = profiles[role] ?? MOCK_USERS[role] ?? MOCK_USERS.Administrator;
    setSelectedRole(role);
    setPasscode(user.pin || '1234');
    setIsPinDirty(false);
    setPinError(null);
  };

  const handleSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const expectedPin = (selectedProfile.pin || '1234').trim();
    if (passcode.trim() !== expectedPin) {
      setPinError(
        `Incorrect PIN for ${selectedRole}. (Default PINs: Admin 1234, Nutritionist 2222, Inventory 3333, Kitchen 4444.)`
      );
      return;
    }

    setPinError(null);
    setIsSubmitting(true);
    if (typeof loginAs === 'function') {
      loginAs(selectedRole);
    } else {
      setActiveRole(selectedRole);
    }
    router.push('/dashboard');
  };

  return (
    <div className="relative flex min-h-[100dvh] w-full flex-col items-center justify-center overflow-x-clip bg-gradient-to-b from-emerald-50/90 via-[#f4f8f6] to-slate-50 p-4 sm:p-6 lg:p-10">
      {/* Isolated ambient background so rotated watermarks never cause overflow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div className="absolute -top-32 left-1/2 h-[420px] w-[min(92vw,780px)] -translate-x-1/2 rounded-full bg-gradient-to-r from-emerald-300/35 via-teal-200/30 to-emerald-200/25 blur-3xl" />
        <div className="absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-teal-300/20 blur-3xl" />
        <div className="absolute top-24 -left-24 h-64 w-64 rounded-full bg-emerald-300/20 blur-3xl" />
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(15, 23, 42, 0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(15, 23, 42, 0.04) 1px, transparent 1px)',
            backgroundSize: '36px 36px',
            maskImage:
              'radial-gradient(ellipse 85% 80% at 50% 40%, #000 40%, transparent 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 85% 80% at 50% 40%, #000 40%, transparent 100%)',
          }}
        />
        <div className="absolute -bottom-16 -right-16 rotate-[-18deg] text-emerald-900/[0.045]">
          <Leaf className="h-96 w-96" strokeWidth={1.1} />
        </div>
        <div className="absolute -top-12 -left-12 rotate-12 text-teal-800/[0.04]">
          <Sprout className="h-72 w-72" strokeWidth={1.2} />
        </div>
      </div>

      {/* Top Back Navigation */}
      <div className="relative z-10 mb-5 flex w-full max-w-5xl flex-wrap items-center justify-between gap-2">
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
          New school? Set up here
        </Link>
      </div>

      {/* Main Card */}
      <div className="relative z-10 grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-3xl border border-slate-200/90 bg-white/95 shadow-2xl shadow-slate-900/10 backdrop-blur-xl lg:grid-cols-5">
        {/* Left Dark Emerald Contrast Panel */}
        <div className="relative flex min-w-0 flex-col justify-between overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 p-6 text-white sm:p-8 lg:col-span-2">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-emerald-500/20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'radial-gradient(rgba(167, 243, 208, 0.35) 1px, transparent 1px)',
              backgroundSize: '26px 26px',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -bottom-12 rotate-12 text-emerald-300/10"
          >
            <Salad className="h-56 w-56" strokeWidth={1.2} />
          </div>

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
                  {selectedProfile.schoolName}
                </div>
              </div>
            </Link>

            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-200 backdrop-blur-sm">
                <Leaf className="h-3 w-3 shrink-0" aria-hidden="true" />
                Emerald Botanical Suite
              </span>
            </div>

            <div className="space-y-2.5">
              <h1 className="break-words text-[clamp(1.5rem,3vw,2rem)] font-extrabold leading-tight tracking-tight">
                School Staff Login
              </h1>
              <p className="break-words text-xs leading-relaxed text-slate-300 sm:text-sm">
                Sign in with your assigned role. Only the school Administrator
                has full access; staff roles only see their permitted modules.
              </p>
            </div>
          </div>

          <div className="relative z-10 mt-8 space-y-3 border-t border-white/10 pt-6 text-xs">
            <div className="flex items-start gap-2.5 font-medium text-emerald-200">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                aria-hidden="true"
              />
              <span className="break-words">Admin-only Student ID &amp; Class lookup</span>
            </div>
            <div className="flex items-start gap-2.5 font-medium text-emerald-200">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                aria-hidden="true"
              />
              <span className="break-words">48-hour expiry rescue alerts</span>
            </div>
            <div className="pt-2">
              <Link
                href="/onboarding"
                className="group inline-flex flex-wrap items-center gap-1.5 rounded-md text-emerald-300 underline decoration-emerald-400/50 underline-offset-4 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-emerald-950"
              >
                <span>New school? Register as Administrator first</span>
                <ArrowRight
                  className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>
        </div>

        {/* Right Role Selector & Login Form */}
        <form
          onSubmit={handleSignIn}
          className="min-w-0 space-y-5 bg-white p-6 sm:p-8 lg:col-span-3"
        >
          <div className="min-w-0">
            <h2 className="break-words text-lg font-bold tracking-tight text-slate-900">
              Select Staff Role
            </h2>
            <p className="mt-1 break-words text-xs text-slate-500 sm:text-sm">
              Choose your role and enter the PIN configured by your school
              Administrator.
            </p>
          </div>

          <fieldset className="min-w-0">
            <legend className="sr-only">Staff roles</legend>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {ROLE_CARDS.map(({ role, icon: Icon, accent, badgeBg }) => {
                const user = profiles[role] ?? MOCK_USERS[role] ?? MOCK_USERS.Administrator;
                const isSelected = selectedRole === role;
                return (
                  <button
                    key={role}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectRole(role)}
                    className={cn(
                      'flex h-full min-w-0 flex-col space-y-2.5 rounded-2xl border p-4 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 motion-reduce:transition-none motion-reduce:hover:translate-y-0',
                      isSelected
                        ? 'border-emerald-600 bg-gradient-to-br from-emerald-50/90 to-teal-50/40 shadow-sm ring-2 ring-emerald-600/20'
                        : 'border-slate-200/90 bg-white hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md hover:shadow-emerald-900/5'
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div
                        className={cn(
                          'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset',
                          isSelected
                            ? 'bg-emerald-700 text-white ring-transparent'
                            : cn('bg-slate-50 ring-slate-200/80', accent)
                        )}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <span
                        className={cn(
                          'rounded-full border px-2.5 py-0.5 text-[10px] font-semibold whitespace-nowrap',
                          badgeBg
                        )}
                      >
                        {role === 'Administrator' ? 'Full Access' : 'Restricted'}
                      </span>
                    </div>

                    <div className="min-w-0">
                      <div className="break-words text-sm font-bold text-slate-900">
                        {role}
                      </div>
                      <div className="break-words text-xs font-medium text-slate-500">
                        {user.name}
                      </div>
                    </div>

                    <p className="break-words text-[11px] leading-relaxed text-slate-600">
                      {user.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {pinError && (
            <div
              id="staff-pin-error"
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span className="break-words">{pinError}</span>
            </div>
          )}

          {/* Credentials Box */}
          <div className="space-y-3 rounded-2xl border border-emerald-200/70 bg-gradient-to-br from-emerald-50/60 to-slate-50/60 p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="min-w-0">
                <label
                  htmlFor="staff-email"
                  className="mb-1.5 block text-[11px] font-semibold text-slate-700"
                >
                  Registered Staff Email
                </label>
                <input
                  id="staff-email"
                  type="email"
                  readOnly
                  value={selectedProfile.email}
                  className="w-full min-w-0 cursor-default select-all rounded-xl border border-slate-200 bg-slate-50/90 px-3 py-2 text-xs text-slate-600 shadow-sm outline-none focus-visible:border-emerald-500 focus-visible:ring-2 focus-visible:ring-emerald-500/20"
                />
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="staff-pin"
                  className="mb-1.5 block text-[11px] font-semibold text-slate-700"
                >
                  Staff PIN
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="staff-pin"
                    type={showPin ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    aria-invalid={Boolean(pinError)}
                    aria-describedby={pinError ? 'staff-pin-error' : undefined}
                    value={passcode}
                    onChange={(e) => {
                      setPasscode(e.target.value);
                      setIsPinDirty(true);
                      if (pinError) setPinError(null);
                    }}
                    className={cn(
                      'w-full min-w-0 rounded-xl border bg-white py-2 pl-8 pr-9 text-xs text-slate-900 shadow-sm outline-none transition focus:ring-4',
                      pinError
                        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/10'
                        : 'border-slate-200 focus:border-emerald-500 focus:ring-emerald-500/10'
                    )}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((prev) => !prev)}
                    aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                  >
                    {showPin ? (
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2 text-[11px] font-medium text-emerald-900">
              <Leaf
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700"
                aria-hidden="true"
              />
              <span className="break-words">
                Access Scope: {selectedProfile.badgeText}
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 px-4 py-3.5 text-center text-sm font-semibold whitespace-normal text-white shadow-lg shadow-emerald-700/20 transition duration-200 hover:-translate-y-0.5 hover:from-emerald-800 hover:to-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-75 disabled:hover:translate-y-0 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                <span>Signing in…</span>
              </>
            ) : (
              <>
                <span>Sign in as {selectedRole}</span>
                <ArrowRight
                  className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                  aria-hidden="true"
                />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
