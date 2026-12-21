'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Utensils,
  ChevronLeft,
  ChevronRight,
  X,
  ShieldCheck,
  Lock,
  Globe,
} from 'lucide-react';
import { MAIN_NAV_ITEMS } from '@/lib/constants/navigation';
import { apiClient, getActiveSchoolId, getActiveSchoolName } from '@/lib/api/client';
import { useRole } from '@/lib/auth/roles';
import { cn } from '@/lib/utils/cn';

export interface SidebarProps {
  isCollapsed: boolean;
  setIsCollapsed: (collapsed: boolean) => void;
  isMobileOpen: boolean;
  setIsMobileOpen: (open: boolean) => void;
}

export function Sidebar({
  isCollapsed,
  setIsCollapsed,
  isMobileOpen,
  setIsMobileOpen,
}: SidebarProps) {
  const pathname = usePathname();
  const currentPath = pathname || '';
  const {
    hasPermission,
    activeRole,
    isSuperAdmin,
    currentUser,
    isAuthenticated,
    isReady,
  } = useRole();
  const [monitoredSchoolId, setMonitoredSchoolId] = React.useState('');
  const [monitoredSchoolName, setMonitoredSchoolName] = React.useState('');
  const [liveCounts, setLiveCounts] = React.useState<{
    lowStockCount: number;
    pendingPOCount: number;
  } | null>(null);
  const canViewInventory = hasPermission('view_inventory');
  const canViewPO = hasPermission('view_purchase_orders');
  const prevSchoolIdRef = React.useRef('');
  const lastFetchRef = React.useRef<{ key: string; at: number }>({ key: '', at: 0 });

  React.useEffect(() => {
    const syncSchool = () => {
      const nextId = getActiveSchoolId();
      if (prevSchoolIdRef.current !== nextId) {
        prevSchoolIdRef.current = nextId;
        setLiveCounts(null);
        lastFetchRef.current = { key: '', at: 0 };
      }
      setMonitoredSchoolId(nextId);
      setMonitoredSchoolName(getActiveSchoolName());
    };
    syncSchool();
    window.addEventListener('nk:school-changed', syncSchool);
    return () => window.removeEventListener('nk:school-changed', syncSchool);
  }, []);

  React.useEffect(() => {
    if (!isReady || !isAuthenticated) {
      setLiveCounts(null);
      lastFetchRef.current = { key: '', at: 0 };
      return;
    }
    if (isSuperAdmin && !monitoredSchoolId) {
      setLiveCounts(null);
      return;
    }
    if (!canViewInventory && !canViewPO) {
      setLiveCounts(null);
      return;
    }

    const scopeKey = isSuperAdmin
      ? monitoredSchoolId
      : currentUser?.email || 'self';
    const onKeyPage =
      currentPath === '/dashboard' ||
      currentPath.startsWith('/inventory') ||
      currentPath.startsWith('/purchase-orders');

    if (
      lastFetchRef.current.key === scopeKey &&
      Date.now() - lastFetchRef.current.at < (onKeyPage ? 5000 : 30000)
    ) {
      return;
    }

    let cancelled = false;

    const fetchBadges = async () => {
      try {
        const res = await apiClient<{
          summary?: {
            lowStockCount?: number;
            pendingPOCount?: number;
          };
          lowStockCount?: number;
          pendingPOCount?: number;
        }>('/reports/summary?period=yearly');
        if (cancelled) return;
        const payload = res?.data?.summary ?? res?.data;
        const toCount = (value: unknown): number => {
          const n = Number(value);
          return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
        };
        lastFetchRef.current = { key: scopeKey, at: Date.now() };
        setLiveCounts({
          lowStockCount: toCount(payload?.lowStockCount),
          pendingPOCount: toCount(payload?.pendingPOCount),
        });
      } catch {
        if (!cancelled) setLiveCounts(null);
      }
    };

    void fetchBadges();

    return () => {
      cancelled = true;
    };
  }, [
    isReady,
    isAuthenticated,
    isSuperAdmin,
    monitoredSchoolId,
    currentUser?.email,
    canViewInventory,
    canViewPO,
    currentPath,
  ]);

  React.useEffect(() => {
    setIsMobileOpen(false);
  }, [currentPath, setIsMobileOpen]);

  const workspaceLabel = isSuperAdmin
    ? monitoredSchoolId
      ? monitoredSchoolName || 'Monitoring School'
      : 'Platform Owner'
    : currentUser?.schoolName || 'School Workspace';

  React.useEffect(() => {
    if (!isMobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMobileOpen, setIsMobileOpen]);

  const showLabels = !isCollapsed || isMobileOpen;

  const navContent = (
    <div className="relative flex h-full min-h-0 flex-col bg-gradient-to-b from-slate-950 via-slate-900 to-emerald-950 text-slate-200">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-15"
        style={{
          backgroundImage:
            'radial-gradient(rgba(167, 243, 208, 0.35) 1px, transparent 1px)',
          backgroundSize: '26px 26px',
        }}
      />

      {/* Brand Header */}
      <div className="relative z-10 flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-4">
        <Link
          href="/dashboard"
          className="flex min-w-0 items-center gap-3 transition-opacity hover:opacity-90"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-950 shadow-lg shadow-emerald-500/20">
            <Utensils className="h-5 w-5" aria-hidden="true" />
          </div>
          {showLabels && (
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-bold leading-tight tracking-tight text-white">
                NutriKitchen OS
              </span>
              <span className="truncate text-[10px] font-medium text-emerald-300">
                K-12 School Lunch Suite
              </span>
            </div>
          )}
        </Link>

        <button
          type="button"
          onClick={() => setIsMobileOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Scrollable Navigation List */}
      <nav
        aria-label="Dashboard navigation"
        className="relative z-10 min-h-0 flex-1 space-y-1 overflow-y-auto p-3"
      >
        {isSuperAdmin && (
          <Link
            href="/super-admin"
            title="Super Admin Console"
            className={cn(
              'mb-2 flex select-none items-center gap-3 rounded-xl border border-violet-400/30 bg-violet-500/15 px-3 py-2.5 text-xs font-semibold text-violet-100 transition hover:bg-violet-500/25 hover:text-white',
              !showLabels && 'justify-center px-2'
            )}
          >
            <Globe className="h-4 w-4 shrink-0 text-violet-300" aria-hidden="true" />
            {showLabels && (
              <span className="min-w-0 flex-1 truncate">Super Admin Console</span>
            )}
          </Link>
        )}
        {MAIN_NAV_ITEMS.map((item) => {
          const isAuthorized =
            !item.requiredPermission || hasPermission(item.requiredPermission);
          const isActive =
            currentPath === item.href ||
            (item.href !== '/dashboard' &&
              currentPath.startsWith(`${item.href}/`));

          let badgeText = item.badge;
          let badgeVariant = item.badgeVariant;
          if (item.href === '/inventory') {
            if (liveCounts && liveCounts.lowStockCount > 0) {
              badgeText = `${liveCounts.lowStockCount} Low`;
              badgeVariant = 'warning';
            } else {
              badgeText = undefined;
            }
          } else if (item.href === '/purchase-orders') {
            if (liveCounts && liveCounts.pendingPOCount > 0) {
              badgeText = `${liveCounts.pendingPOCount} Pending`;
              badgeVariant = 'default';
            } else {
              badgeText = undefined;
            }
          }

          if (!isAuthorized) {
            return (
              <div
                key={item.href}
                className={cn(
                  'flex select-none items-center gap-3 rounded-xl px-3 py-2 text-xs text-slate-500 opacity-45 cursor-not-allowed',
                  !showLabels && 'justify-center px-2'
                )}
                title={`Restricted: Requires ${item.requiredPermission}`}
              >
                <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {showLabels && (
                  <>
                    <span className="min-w-0 flex-1 truncate font-medium line-through">
                      {item.title}
                    </span>
                    <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </>
                )}
              </div>
            );
          }

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'group flex select-none items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-medium transition-all duration-150',
                isActive
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 font-semibold text-white shadow-md shadow-emerald-950/40 ring-1 ring-emerald-300/30'
                  : 'text-slate-300 hover:bg-white/[0.08] hover:text-white',
                !showLabels && 'justify-center px-2'
              )}
              title={item.title}
            >
              <item.icon
                className={cn(
                  'h-4 w-4 shrink-0 transition-transform duration-150 group-hover:scale-105',
                  isActive
                    ? 'text-white'
                    : 'text-slate-400 group-hover:text-emerald-300'
                )}
                aria-hidden="true"
              />
              {showLabels && (
                <span className="min-w-0 flex-1 break-words leading-snug lg:truncate">
                  {item.title}
                </span>
              )}
              {showLabels && badgeText && (
                <span
                  className={cn(
                    'ml-auto shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold tabular-nums',
                    badgeVariant === 'warning'
                      ? 'border-amber-400/30 bg-amber-500/20 text-amber-200'
                      : 'border-emerald-400/30 bg-emerald-500/20 text-emerald-200'
                  )}
                >
                  {badgeText}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Sidebar Footer */}
      <div className="relative z-10 shrink-0 border-t border-white/10 bg-slate-950/45 p-3 backdrop-blur-sm">
        {showLabels ? (
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/15 text-emerald-300">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="flex min-w-0 flex-col">
                <span className="truncate text-[11px] font-semibold text-white">
                  {activeRole}
                </span>
                <span className="truncate text-[10px] text-slate-400">
                  {workspaceLabel}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white lg:flex"
              aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setIsCollapsed(false)}
            className="hidden w-full items-center justify-center rounded-lg py-2 text-slate-400 transition hover:bg-white/10 hover:text-white lg:flex"
            aria-label="Expand sidebar"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-white/10 shadow-xl transition-all duration-200 lg:flex',
          isCollapsed ? 'w-16' : 'w-64'
        )}
      >
        {navContent}
      </aside>

      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/65 backdrop-blur-sm transition-opacity lg:hidden"
          onClick={() => setIsMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-[min(85vw,18rem)] shadow-2xl transition-transform duration-200 lg:hidden',
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {navContent}
      </aside>
    </>
  );
}
