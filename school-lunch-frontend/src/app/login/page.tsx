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
  Leaf,
  Salad,
  Sprout,
} from 'lucide-react';
import { MOCK_USERS, useRole, UserRole } from '@/lib/auth/roles';
import { cn } from '@/lib/utils/cn';

const ROLE_CARDS: Array<{
  role: UserRole;
  emoji: string;
  icon: React.ElementType;
  accent: string;
  badgeBg: string;
}> = [
  {
    role: 'Administrator',
    emoji: '🛡️',
    icon: ShieldCheck,
    accent: 'text-emerald-700',
    badgeBg: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  {
    role: 'Nutritionist',
    emoji: '🥗',
    icon: Apple,
    accent: 'text-teal-700',
    badgeBg: 'bg-teal-50 text-teal-800 border-teal-200',
  },
  {
    role: 'Inventory Manager',
    emoji: '🌿',
    icon: PackageOpen,
    accent: 'text-amber-700',
    badgeBg: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  {
    role: 'Kitchen Staff',
    emoji: '🍎',
    icon: ChefHat,
    accent: 'text-sky-700',
    badgeBg: 'bg-sky-50 text-sky-800 border-sky-200',
  },
];

export default function StaffLoginPage() {
  const router = useRouter();
  const { activeRole, usersByRole, loginAs, setActiveRole } = useRole();
  const profiles = usersByRole ?? MOCK_USERS;

  const [selectedRole, setSelectedRole] = React.useState<UserRole>(
    activeRole || 'Administrator'
  );
  const [passcode, setPasscode] = React.useState('1234');
  const [pinError, setPinError] = React.useState<string | null>(null);

  const selectedProfile = profiles[selectedRole] ?? MOCK_USERS.Administrator;

  const handleSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    const expectedPin = selectedProfile.pin || '1234';
    if (passcode.trim() !== expectedPin) {
      setPinError(
        `Incorrect PIN for ${selectedRole}. (Default PINs: Admin 1234, Nutritionist 2222, Inventory 3333, Kitchen 4444.)`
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
      className="min-h-screen relative flex items-center justify-center p-4 sm:p-6 overflow-hidden"
      style={{
        backgroundColor: '#f3f7f5',
        backgroundImage:
          'radial-gradient(at 0% 0%, rgba(16, 185, 129, 0.18) 0px, transparent 52%), radial-gradient(at 100% 100%, rgba(13, 148, 136, 0.15) 0px, transparent 50%), radial-gradient(rgba(6, 78, 59, 0.065) 1px, transparent 1px)',
        backgroundSize: '100% 100%, 100% 100%, 22px 22px',
      }}
    >
      {/* Ambient Botanical Watermarks */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-16 -right-16 z-0 text-emerald-900/[0.05] rotate-[-18deg]"
      >
        <Leaf className="w-96 h-96" strokeWidth={1.1} />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-12 -left-12 z-0 text-teal-800/[0.045] rotate-12"
      >
        <Sprout className="w-72 h-72" strokeWidth={1.2} />
      </div>

      <div className="relative z-10 w-full max-w-4xl grid grid-cols-1 lg:grid-cols-5 rounded-2xl border border-emerald-900/15 bg-white/95 shadow-2xl overflow-hidden backdrop-blur-md">
        {/* Left Rich Emerald Botanical Panel */}
        <div className="relative overflow-hidden lg:col-span-2 bg-gradient-to-br from-[#062c22] via-[#0a3f30] to-[#0f5240] text-white p-7 flex flex-col justify-between">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -bottom-10 text-emerald-300/10 rotate-12"
          >
            <Salad className="w-52 h-52" strokeWidth={1.2} />
          </div>

          <div className="relative z-10 space-y-4">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <div className="h-10 w-10 rounded-xl bg-emerald-500/20 border border-emerald-300/30 flex items-center justify-center shadow-inner">
                <UtensilsCrossed className="w-5 h-5 text-emerald-300" />
              </div>
              <div>
                <div className="font-bold text-base tracking-tight">NutriKitchen OS</div>
                <div className="text-[11px] text-emerald-300">
                  {selectedProfile.schoolName}
                </div>
              </div>
            </Link>

            <div className="pt-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-400/15 border border-emerald-300/25 text-emerald-200 text-[11px] font-medium">
                🌿 Emerald Botanical Suite
              </span>
            </div>

            <h1 className="text-2xl font-bold leading-snug">
              School Staff Login
            </h1>
            <p className="text-xs text-emerald-100/80 leading-relaxed">
              Sign in with your assigned role. Only the school Administrator has full
              access; staff roles only see their permitted modules.
            </p>
          </div>

          <div className="relative z-10 space-y-2.5 pt-8 border-t border-white/10 text-xs">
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
        <form onSubmit={handleSignIn} className="lg:col-span-3 p-6 sm:p-8 space-y-5 bg-white/80">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Select Staff Role</h2>
            <p className="text-xs text-slate-500">
              Choose your role and enter the PIN configured by your school Administrator.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {ROLE_CARDS.map(({ role, emoji, icon: Icon, accent, badgeBg }) => {
              const user = profiles[role] ?? MOCK_USERS[role];
              const isSelected = selectedRole === role;
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => {
                    setSelectedRole(role);
                    setPasscode(user.pin || '1234');
                    setPinError(null);
                  }}
                  className={cn(
                    'text-left rounded-xl border p-3.5 transition-all space-y-2',
                    isSelected
                      ? 'border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-600/20 shadow-xs'
                      : 'border-slate-200/90 hover:border-emerald-300 bg-white'
                  )}
                >
                  <div className="flex items-center justify-between">
                    <div className={cn('p-2 rounded-lg bg-emerald-50/70 flex items-center gap-1', accent)}>
                      <Icon className="w-4 h-4" />
                      <span className="text-xs">{emoji}</span>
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
                    <div className="font-bold text-sm text-slate-900">{role}</div>
                    <div className="text-[11px] text-slate-500">{user.name}</div>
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
          <div className="rounded-xl bg-emerald-50/50 border border-emerald-900/10 p-4 space-y-3">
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
              🌿 Access Scope: {selectedProfile.badgeText}
            </div>
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 hover:from-emerald-800 hover:to-teal-800 text-white font-semibold text-sm py-3 px-4 shadow-md transition"
          >
            <span>Sign in as {selectedRole}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
