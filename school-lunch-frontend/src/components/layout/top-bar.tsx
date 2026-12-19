'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  Menu,
  Search,
  Bell,
  Shield,
  ChevronDown,
  Check,
  AlertTriangle,
  Info,
  Lock,
  LogOut,
  ArrowRight,
  Settings,
  BarChart3,
} from 'lucide-react';

import { useRole, UserRole } from '@/lib/auth/roles';
import { DemoDataPill } from '@/mocks/demo-badge';
import { cn } from '@/lib/utils/cn';

export interface TopBarProps {
  onOpenMobileMenu: () => void;
  isSidebarCollapsed: boolean;
}

const ROLES: UserRole[] = [
  'Administrator',
  'Nutritionist',
  'Inventory Manager',
  'Kitchen Staff',
];

export function TopBar({ onOpenMobileMenu }: TopBarProps) {
  const router = useRouter();

  const {
    activeRole,
    switchRoleWithPin,
    logout,
    currentUser,
    hasPermission,
  } = useRole();

  const [searchVal, setSearchVal] = React.useState('');
  const [isNotificationsOpen, setIsNotificationsOpen] = React.useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = React.useState(false);
  const [isRoleMenuOpen, setIsRoleMenuOpen] = React.useState(false);

  const [pendingRole, setPendingRole] = React.useState<UserRole | null>(null);
  const [switchPin, setSwitchPin] = React.useState('');
  const [switchError, setSwitchError] = React.useState<string | null>(null);

  const closeAllMenus = React.useCallback(() => {
    setIsNotificationsOpen(false);
    setIsProfileMenuOpen(false);
    setIsRoleMenuOpen(false);
    setPendingRole(null);
    setSwitchError(null);
  }, []);

  React.useEffect(() => {
    const handleWindowClick = () => closeAllMenus();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAllMenus();
    };

    window.addEventListener('click', handleWindowClick);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('click', handleWindowClick);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [closeAllMenus]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchVal.trim()) return;

    if (hasPermission('view_students')) {
      router.push(`/students?search=${encodeURIComponent(searchVal)}`);
    } else if (hasPermission('view_inventory')) {
      router.push('/inventory');
    }

    setSearchVal('');
  };

  // Select a role and always request its PIN.
  const handleSelectRole = (r: UserRole) => {
    if (r === activeRole) {
      setIsRoleMenuOpen(false);
      return;
    }

    setPendingRole(r);
    setSwitchPin('');
    setSwitchError(null);
  };

  // Verify the target role's PIN before switching.
  const handleConfirmSwitch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingRole) return;

    const result = switchRoleWithPin(pendingRole, switchPin);

    if (!result.ok) {
      setSwitchError(result.message || 'Invalid PIN');
      return;
    }

    setPendingRole(null);
    setSwitchPin('');
    setSwitchError(null);
    setIsRoleMenuOpen(false);
  };

  const handleFullLogin = () => {
    closeAllMenus();
    logout();
    router.push('/login');
  };

  const initials = (currentUser.name || 'NK')
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <header className="sticky top-0 z-20 flex min-h-16 w-full flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-white/85 px-4 py-2 shadow-[0_1px_12px_rgba(15,23,42,0.04)] backdrop-blur-xl sm:px-6">
      {/* LEFT SECTION: MOBILE MENU AND SEARCH */}
      <div className="flex min-w-0 flex-1 items-center gap-3 max-w-xl">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="flex shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white p-2 text-slate-600 shadow-sm transition hover:border-emerald-300 hover:text-emerald-800 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        <form
          onSubmit={handleSearchSubmit}
          className="relative hidden w-full max-w-md min-w-0 sm:block"
        >
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />

          <input
            type="text"
            value={searchVal}
            onChange={(e) => setSearchVal(e.target.value)}
            placeholder={
              hasPermission('view_students')
                ? 'Search students, recipes, ingredients, POs...'
                : 'Search recipes or ingredients...'
            }
            className="h-9 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50/85 pl-9 pr-4 text-xs text-slate-800 placeholder:text-slate-400 transition focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/10"
          />
        </form>
      </div>

      {/* RIGHT SECTION */}
      <div
        className="flex shrink-0 items-center gap-2 sm:gap-2.5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="hidden md:flex">
          <DemoDataPill />
        </div>

        {/* ROLE SWITCHER */}
        <div className="relative">
          <button
            type="button"
            aria-expanded={isRoleMenuOpen}
            aria-haspopup="menu"
            onClick={() => {
              setIsRoleMenuOpen((prev) => !prev);
              setIsNotificationsOpen(false);
              setIsProfileMenuOpen(false);
              setPendingRole(null);
              setSwitchPin('');
              setSwitchError(null);
            }}
            className="flex items-center gap-1.5 rounded-xl border border-emerald-200/90 bg-emerald-50/85 px-2.5 py-1.5 text-xs font-medium text-emerald-900 shadow-sm transition hover:border-emerald-300 hover:bg-emerald-100/80"
            title="Switch active staff role"
          >
            <Shield
              className="h-3.5 w-3.5 shrink-0 text-emerald-700"
              aria-hidden="true"
            />
            <span className="hidden font-semibold sm:inline whitespace-nowrap">
              {activeRole}
            </span>
            <span className="text-[10px] font-semibold sm:hidden">Role</span>
            <ChevronDown
              className="h-3 w-3 shrink-0 text-emerald-700 opacity-80"
              aria-hidden="true"
            />
          </button>

          {isRoleMenuOpen && (
            <div className="fixed inset-x-3 top-[4.5rem] z-50 max-h-[calc(100dvh-5.5rem)] overflow-y-auto rounded-2xl border border-slate-200/90 bg-white/95 py-2 text-xs shadow-2xl shadow-slate-900/15 backdrop-blur-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-72">
              <div className="border-b border-slate-100 px-3.5 py-2">
                <p className="font-bold text-slate-900">
                  Switch Domain / Staff Role
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  PIN verification required for every role switch.
                </p>
              </div>

              <div className="space-y-0.5 p-1.5">
                {ROLES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => handleSelectRole(r)}
                    className={cn(
                      'flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition',
                      activeRole === r
                        ? 'bg-emerald-50 font-semibold text-emerald-800 ring-1 ring-emerald-200/80'
                        : 'text-slate-700 hover:bg-slate-50'
                    )}
                  >
                    <span className="break-words">{r}</span>
                    {activeRole === r ? (
                      <Check
                        className="h-4 w-4 shrink-0 text-emerald-700"
                        aria-hidden="true"
                      />
                    ) : (
                      <Lock
                        className="h-3.5 w-3.5 shrink-0 text-slate-400"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                ))}
              </div>

              {/* PIN VERIFICATION FORM */}
              {pendingRole && (
                <form
                  onSubmit={handleConfirmSwitch}
                  className="mx-2.5 mb-2 mt-1 space-y-2 rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-3"
                >
                  <div className="font-semibold text-slate-800">
                    Enter PIN for {pendingRole}
                  </div>

                  <input
                    type="password"
                    autoFocus
                    required
                    placeholder="Enter role PIN..."
                    value={switchPin}
                    onChange={(e) => {
                      setSwitchPin(e.target.value);
                      setSwitchError(null);
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
                  />

                  {switchError && (
                    <p
                      role="alert"
                      className="text-[11px] font-medium text-rose-600"
                    >
                      {switchError}
                    </p>
                  )}

                  <div className="flex flex-wrap justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setPendingRole(null);
                        setSwitchPin('');
                        setSwitchError(null);
                      }}
                      className="rounded-lg px-2.5 py-1 text-[11px] font-medium text-slate-500 transition hover:bg-white hover:text-slate-800"
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      className="rounded-lg bg-gradient-to-r from-emerald-700 to-teal-700 px-3 py-1 text-[11px] font-semibold text-white shadow-sm transition hover:from-emerald-800 hover:to-teal-800"
                    >
                      Verify &amp; Switch
                    </button>
                  </div>
                </form>
              )}

              {/* FULL LOGIN LINK */}
              <div className="border-t border-slate-100 px-2 pt-1.5">
                <button
                  type="button"
                  onClick={handleFullLogin}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-2 font-semibold text-emerald-700 transition hover:bg-emerald-50 hover:text-emerald-900"
                >
                  <span>Open Full Staff Login Screen</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* NOTIFICATIONS */}
        <div className="relative">
          <button
            type="button"
            aria-expanded={isNotificationsOpen}
            aria-label="View notifications"
            onClick={() => {
              setIsNotificationsOpen((prev) => !prev);
              setIsProfileMenuOpen(false);
              setIsRoleMenuOpen(false);
              setPendingRole(null);
            }}
            className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-slate-600 transition hover:border-slate-200 hover:bg-white hover:text-slate-900"
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-amber-500 ring-2 ring-white" />
          </button>

          {isNotificationsOpen && (
            <div className="fixed inset-x-3 top-[4.5rem] z-50 max-h-[calc(100dvh-5.5rem)] overflow-y-auto rounded-2xl border border-slate-200/90 bg-white/95 p-3.5 shadow-2xl shadow-slate-900/15 backdrop-blur-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96">
              <div className="mb-2.5 flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-xs font-bold text-slate-900">
                  Operational Alerts
                </span>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-200/80 bg-amber-50/80 p-3 text-xs">
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="font-semibold text-amber-950">
                      Check Low Stock Items
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-amber-800">
                      Review ingredients at or below minimum stock
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-xl border border-rose-200/80 bg-rose-50/80 p-3 text-xs">
                  <Info
                    className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="font-semibold text-rose-950">
                      48-Hour Expiry Rescue
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-rose-800">
                      Use expiring ingredients in today&apos;s menu
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* PROFILE MENU */}
        <div className="relative">
          <button
            type="button"
            aria-expanded={isProfileMenuOpen}
            aria-haspopup="menu"
            onClick={() => {
              setIsProfileMenuOpen((prev) => !prev);
              setIsNotificationsOpen(false);
              setIsRoleMenuOpen(false);
              setPendingRole(null);
            }}
            className="flex items-center gap-2 rounded-xl border border-transparent py-1 pl-1 pr-1.5 transition hover:border-slate-200 hover:bg-white sm:pr-2"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-700 to-teal-700 text-xs font-bold text-white shadow-sm">
              {initials}
            </div>

            <div className="hidden flex-col text-left lg:flex">
              <span className="max-w-[140px] truncate text-xs font-semibold leading-tight text-slate-900">
                {currentUser.name}
              </span>
              <span className="max-w-[140px] truncate text-[10px] leading-tight text-slate-500">
                {currentUser.role}
              </span>
            </div>

            <ChevronDown
              className="hidden h-3.5 w-3.5 shrink-0 text-slate-400 lg:block"
              aria-hidden="true"
            />
          </button>

          {isProfileMenuOpen && (
            <div className="fixed inset-x-3 top-[4.5rem] z-50 max-h-[calc(100dvh-5.5rem)] overflow-y-auto rounded-2xl border border-slate-200/90 bg-white/95 py-2 text-xs shadow-2xl shadow-slate-900/15 backdrop-blur-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-60">
              <div className="border-b border-slate-100 px-3.5 py-2.5">
                <p className="break-words font-bold text-slate-900">
                  {currentUser.name}
                </p>
                <p className="mt-0.5 break-all text-[11px] text-slate-500">
                  {currentUser.email}
                </p>
                <p className="mt-1.5 inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 ring-1 ring-emerald-200/70 break-words">
                  {currentUser.schoolName}
                </p>
              </div>

              <div className="space-y-0.5 p-1.5">
                {hasPermission('manage_settings') && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsProfileMenuOpen(false);
                      router.push('/settings');
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-slate-700 transition hover:bg-slate-50 hover:text-slate-900"
                  >
                    <Settings className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                    <span>Staff Registration &amp; Settings</span>
                  </button>
                )}

                {hasPermission('view_reports') && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsProfileMenuOpen(false);
                      router.push('/reports');
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-slate-700 transition hover:bg-slate-50 hover:text-slate-900"
                  >
                    <BarChart3 className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                    <span>Generate Reports</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleFullLogin}
                  className="mt-1 flex w-full items-center gap-2 rounded-xl border-t border-slate-100 px-3 py-2 text-left font-semibold text-rose-600 transition hover:bg-rose-50"
                >
                  <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Sign Out to Login Screen</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
