'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  Menu,
  Search,
  Bell,
  Shield,
  ChevronDown,
  AlertTriangle,
  Info,
  LogOut,
  Settings,
  BarChart3,
  Globe,
} from 'lucide-react';

import { useRole } from '@/lib/auth/roles';
import { DemoDataPill } from '@/mocks/demo-badge';

export interface TopBarProps {
  onOpenMobileMenu: () => void;
  isSidebarCollapsed: boolean;
}

export function TopBar({ onOpenMobileMenu }: TopBarProps) {
  const router = useRouter();
  const { activeRole, logout, currentUser, isSuperAdmin, hasPermission } = useRole();

  const [searchVal, setSearchVal] = React.useState('');
  const [isNotificationsOpen, setIsNotificationsOpen] = React.useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = React.useState(false);

  const closeAllMenus = React.useCallback(() => {
    setIsNotificationsOpen(false);
    setIsProfileMenuOpen(false);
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

  const handleSignOut = () => {
    const target = isSuperAdmin ? '/super-admin/login' : '/login';
    closeAllMenus();
    logout();
    router.replace(target);
  };

  const displayName = currentUser?.name || 'Staff User';
  const displayEmail = currentUser?.email || '';
  const displayRole = currentUser?.role || activeRole;

  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <header className="sticky top-0 z-20 flex min-h-16 w-full flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-white/85 px-4 py-2 shadow-[0_1px_12px_rgba(15,23,42,0.04)] backdrop-blur-xl sm:px-6">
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

      <div
        className="flex shrink-0 items-center gap-2 sm:gap-2.5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="hidden md:flex">
          <DemoDataPill />
        </div>

        {/* Read-only verified role badge */}
        <div
          className="flex items-center gap-1.5 rounded-xl border border-emerald-200/90 bg-emerald-50/85 px-2.5 py-1.5 text-xs font-medium text-emerald-900 shadow-sm"
          title="Verified role from your active session"
        >
          <Shield
            className="h-3.5 w-3.5 shrink-0 text-emerald-700"
            aria-hidden="true"
          />
          <span className="hidden font-semibold sm:inline whitespace-nowrap">
            {displayRole}
          </span>
        </div>

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            aria-expanded={isNotificationsOpen}
            aria-label="View notifications"
            onClick={() => {
              setIsNotificationsOpen((prev) => !prev);
              setIsProfileMenuOpen(false);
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

        {/* Profile menu */}
        <div className="relative">
          <button
            type="button"
            aria-expanded={isProfileMenuOpen}
            aria-haspopup="menu"
            onClick={() => {
              setIsProfileMenuOpen((prev) => !prev);
              setIsNotificationsOpen(false);
            }}
            className="flex items-center gap-2 rounded-xl border border-transparent py-1 pl-1 pr-1.5 transition hover:border-slate-200 hover:bg-white sm:pr-2"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-700 to-teal-700 text-xs font-bold text-white shadow-sm">
              {initials}
            </div>

            <div className="hidden flex-col text-left lg:flex">
              <span className="max-w-[140px] truncate text-xs font-semibold leading-tight text-slate-900">
                {displayName}
              </span>
              <span className="max-w-[140px] truncate text-[10px] leading-tight text-slate-500">
                {displayRole}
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
                  {displayName}
                </p>
                {displayEmail && (
                  <p className="mt-0.5 break-all text-[11px] text-slate-500">
                    {displayEmail}
                  </p>
                )}
                <p className="mt-1.5 inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 ring-1 ring-emerald-200/70">
                  {displayRole}
                </p>
              </div>

              <div className="space-y-0.5 p-1.5">
                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsProfileMenuOpen(false);
                      router.push('/super-admin');
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-semibold text-violet-700 transition hover:bg-violet-50 hover:text-violet-900"
                  >
                    <Globe className="h-3.5 w-3.5 shrink-0 text-violet-600" aria-hidden="true" />
                    <span>Super Admin Console</span>
                  </button>
                )}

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
                    <span>Staff Accounts &amp; Settings</span>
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
                  onClick={handleSignOut}
                  className="mt-1 flex w-full items-center gap-2 rounded-xl border-t border-slate-100 px-3 py-2 text-left font-semibold text-rose-600 transition hover:bg-rose-50"
                >
                  <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
