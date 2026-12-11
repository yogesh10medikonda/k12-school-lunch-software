
'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ShieldCheck,
  Apple,
  PackageOpen,
  ChefHat,
  ArrowRight,
  Lock,
  UtensilsCrossed,
  CheckCircle2,
  AlertCircle,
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

  const {
    activeRole,
    usersByRole,
    loginAs,
    setActiveRole,
  } = useRole();

  const profiles = usersByRole ?? MOCK_USERS;

  const [selectedRole, setSelectedRole] =
    React.useState<UserRole>(activeRole || 'Administrator');

  const [passcode, setPasscode] = React.useState('1234');
  const [pinError, setPinError] =
    React.useState<string | null>(null);

  const selectedProfile =
    profiles[selectedRole] ?? MOCK_USERS.Administrator;

  const handleSignIn = (e: React.FormEvent) => {
    e.preventDefault();

    const expectedPin = selectedProfile.pin || '1234';

    if (passcode.trim() !== expectedPin) {
      setPinError(
        `Incorrect PIN for ${selectedRole}. (Default demo PIN is 1234 unless changed in Settings.)`
      );
      return;
    }

    setPinError(null);

    if (typeof loginAs === 'function') {
      loginAs(selectedRole);
    } else {
      setActiveRole(selectedRole);
    }

    router.push('/dashboard');
  };

  return (
    <div
      className="min-h-screen relative flex items-center justify-center p-4 sm:p-6 overflow-hidden bg-slate-950"
      style={{
        backgroundImage:
          'radial-gradient(circle at 15% 20%, rgba(16, 185, 129, 0.28), transparent 42%), radial-gradient(circle at 85% 80%, rgba(20, 184, 166, 0.25), transparent 45%), radial-gradient(rgba(255,255,255,0.08) 1px, transparent 1px)',
        backgroundSize: '100% 100%, 100% 100%, 24px 24px',
      }}
    >
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-5 rounded-2xl border border-white/15 bg-white/95 shadow-2xl shadow-emerald-950/40 overflow-hidden backdrop-blur-xl">

        {/* Left Brand & Role Overview */}
        <div className="lg:col-span-2 bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-900 text-white p-7 flex flex-col justify-between">
          <div className="space-y-4">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <div className="h-10 w-10 rounded-xl bg-emerald-600 flex items-center justify-center shadow-inner">
                <UtensilsCrossed className="w-5 h-5 text-white" />
              </div>

              <div>
                <div className="font-bold text-base tracking-tight">
                  NutriKitchen OS
                </div>

                <div className="text-[11px] text-emerald-300">
                  {selectedProfile.schoolName}
                </div>
              </div>
            </Link>

            <h1 className="text-2xl font-bold leading-snug pt-3">
              School Staff Login
            </h1>

            <p className="text-xs text-slate-300 leading-relaxed">
              Sign in with your assigned role. Only the school Administrator has full
              access; staff roles only see their permitted modules.
            </p>
          </div>

          <div className="space-y-2.5 pt-8 border-t border-white/10 text-xs">
            <div className="flex items-center gap-2 text-emerald-300 font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Admin-only Student ID & Class lookup</span>
            </div>

            <div className="flex items-center gap-2 text-emerald-300 font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>48-hour expiry rescue alerts</span>
            </div>

            <div className="pt-2">
              <Link
                href="/onboarding"
                className="text-emerald-200 underline hover:text-white"
              >
                New school? Register as Administrator first →
              </Link>
            </div>
          </div>
        </div>

        {/* Right Role Selector & Login Form */}
        <form
          onSubmit={handleSignIn}
          className="lg:col-span-3 p-6 sm:p-8 space-y-5"
        >
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Select Staff Role
            </h2>

            <p className="text-xs text-slate-500">
              Choose your role and enter the PIN configured by your school Administrator.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {ROLE_CARDS.map(({ role, icon: Icon, accent, badgeBg }) => {
              const user = profiles[role] ?? MOCK_USERS[role];
              const isSelected = selectedRole === role;

              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => {
                    setSelectedRole(role);
                    setPinError(null);
                  }}
                  className={cn(
                    'text-left rounded-xl border p-3.5 transition-all space-y-2',
                    isSelected
                      ? 'border-emerald-600 bg-emerald-50/50 ring-2 ring-emerald-600/20 shadow-xs'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  )}
                >
                  <div className="flex items-center justify-between">
                    <div className={cn('p-2 rounded-lg bg-slate-50', accent)}>
                      <Icon className="w-4 h-4" />
                    </div>

                    <span
                      className={cn(
                        'text-[10px] font-semibold px-2 py-0.5 rounded-full border',
                        badgeBg
                      )}
                    >
                      {role === 'Administrator' ? 'Full Access' : 'Restricted'}
                    </span>
                  </div>

                  <div>
                    <div className="font-bold text-sm text-slate-900">
                      {role}
                    </div>

                    <div className="text-[11px] text-slate-500">
                      {user.name}
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-600 leading-snug line-clamp-2">
                    {user.description}
                  </p>
                </button>
              );
            })}
          </div>

          {pinError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{pinError}</span>
            </div>
          )}

          {/* Credentials Box */}
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Registered Staff Email
                </label>

                <input
                  type="email"
                  readOnly
                  value={selectedProfile.email}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Staff PIN
                </label>

                <div className="relative">
                  <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />

                  <input
                    type="password"
                    required
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-700"
                  />
                </div>
              </div>
            </div>

            <div className="text-[11px] text-emerald-800 font-medium">
              Access Scope: {selectedProfile.badgeText}
            </div>
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm py-3 px-4 shadow-sm transition"
          >
            <span>Sign in as {selectedRole}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
