// src/components/layout/app-layout.tsx
'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { ShieldAlert, ArrowLeft, Leaf, Sprout, Loader2, Eye } from 'lucide-react';
import { Sidebar } from './sidebar';
import { TopBar } from './top-bar';
import { DemoDataBanner } from '@/mocks/demo-badge';
import { MAIN_NAV_ITEMS, type NavItem } from '@/lib/constants/navigation';
import { isPublicPath, normalizePath } from '@/lib/constants/routes';
import {
  apiClient,
  getActiveSchoolId,
  getActiveSchoolName,
  setActiveSchoolId,
} from '@/lib/api/client';
import { useRole } from '@/lib/auth/roles';
import { cn } from '@/lib/utils/cn';

export interface AppLayoutProps {
  children: React.ReactNode;
}

function findLongestMatchedNav(currentPath: string): NavItem | undefined {
  let best: NavItem | undefined;
  for (const item of MAIN_NAV_ITEMS) {
    const matches =
      currentPath === item.href || currentPath.startsWith(`${item.href}/`);
    if (matches && (!best || item.href.length > best.href.length)) {
      best = item;
    }
  }
  return best;
}

export function AppLayout({ children }: AppLayoutProps) {
  const currentPath = normalizePath(usePathname());
  const router = useRouter();
  const queryClient = useQueryClient();
  const { activeRole, isAuthenticated, isSuperAdmin, isReady, hasPermission } = useRole();

  const [isSidebarCollapsed, setIsSidebarCollapsed] = React.useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);
  const [monitoredSchoolId, setMonitoredSchoolId] = React.useState('');
  const [monitoredSchoolName, setMonitoredSchoolName] = React.useState('');
  const [schoolChecked, setSchoolChecked] = React.useState(false);

  const isPublicRoute = isPublicPath(currentPath);

  React.useEffect(() => {
    const syncSchool = () => {
      setMonitoredSchoolId(getActiveSchoolId());
      setMonitoredSchoolName(getActiveSchoolName());
      setSchoolChecked(true);
    };
    syncSchool();
    window.addEventListener('nk:school-changed', syncSchool);
    return () => window.removeEventListener('nk:school-changed', syncSchool);
  }, []);

  React.useEffect(() => {
    if (!isSuperAdmin || !monitoredSchoolId || monitoredSchoolName) return;
    let active = true;
    apiClient<{ name?: string } | null>('/schools/me')
      .then((res) => {
        if (active && res.data?.name) {
          setActiveSchoolId(monitoredSchoolId, res.data.name);
        }
      })
      .catch(() => {
        // Ignore lookup failures
      });
    return () => {
      active = false;
    };
  }, [isSuperAdmin, monitoredSchoolId, monitoredSchoolName]);

  const isAllowedWithoutSchool =
    currentPath === '/settings' ||
    currentPath === '/reports/admin-analytics' ||
    currentPath === '/admin/cms' ||
    currentPath.startsWith('/admin/') ||
    currentPath.startsWith('/super-admin');

  const shouldBlockSchoolView =
    !isPublicRoute &&
    isReady &&
    isAuthenticated &&
    isSuperAdmin &&
    !isAllowedWithoutSchool &&
    (!schoolChecked || !monitoredSchoolId);

  React.useEffect(() => {
    if (!isReady) return;
    if (!isPublicRoute && !isAuthenticated) {
      router.replace(
        currentPath.startsWith('/super-admin') ? '/super-admin/login' : '/login'
      );
      return;
    }
    if (
      !isPublicRoute &&
      isAuthenticated &&
      isSuperAdmin &&
      !getActiveSchoolId() &&
      !isAllowedWithoutSchool
    ) {
      router.replace('/super-admin');
    }
  }, [
    isReady,
    isPublicRoute,
    isAuthenticated,
    isSuperAdmin,
    isAllowedWithoutSchool,
    currentPath,
    router,
  ]);

  const handleExitMonitoring = () => {
    setActiveSchoolId(null);
    queryClient.clear();
    router.push('/super-admin');
  };

  if (isPublicRoute) {
    return <>{children}</>;
  }

  if (!isReady || !isAuthenticated) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#f4f8f6] text-slate-600">
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-white/90 px-5 py-3 text-sm font-medium shadow-sm">
          <Loader2
            className="h-4 w-4 animate-spin text-emerald-700 motion-reduce:animate-none"
            aria-hidden="true"
          />
          <span>{isReady ? 'Redirecting to login...' : 'Loading workspace...'}</span>
        </div>
      </div>
    );
  }

  const matchedNav = findLongestMatchedNav(currentPath);
  const isAuthorized =
    !matchedNav?.requiredPermission || hasPermission(matchedNav.requiredPermission);

  return (
    <div className="relative min-h-[100dvh] w-full overflow-x-clip bg-[#f4f8f6] font-sans text-slate-900 antialiased selection:bg-emerald-100 selection:text-emerald-900">
      {/* Mobile-safe fixed ambient gradient backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          backgroundImage:
            'radial-gradient(at 0% 0%, rgba(16, 185, 129, 0.15) 0px, transparent 50%), radial-gradient(at 100% 0%, rgba(13, 148, 136, 0.13) 0px, transparent 46%), radial-gradient(at 50% 100%, rgba(52, 211, 153, 0.09) 0px, transparent 55%), radial-gradient(rgba(6, 78, 59, 0.06) 1px, transparent 1px)',
          backgroundSize: '100% 100%, 100% 100%, 100% 100%, 24px 24px',
        }}
      />

      {/* Subtle Ambient Botanical Watermarks */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-16 -right-16 z-0 rotate-[-18deg] text-emerald-900/[0.04]"
      >
        <Leaf className="h-96 w-96" strokeWidth={1.1} />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed right-12 top-24 z-0 hidden rotate-12 text-teal-800/[0.035] xl:block"
      >
        <Sprout className="h-56 w-56" strokeWidth={1.2} />
      </div>

      <DemoDataBanner />

      <div className="relative z-10 flex min-h-[100dvh] w-full min-w-0">
        <Sidebar
          isCollapsed={isSidebarCollapsed}
          setIsCollapsed={setIsSidebarCollapsed}
          isMobileOpen={isMobileMenuOpen}
          setIsMobileOpen={setIsMobileMenuOpen}
        />

        <div
          className={cn(
            'flex min-h-[100dvh] min-w-0 flex-1 flex-col transition-all duration-200 motion-reduce:transition-none',
            isSidebarCollapsed ? 'lg:pl-16' : 'lg:pl-64'
          )}
        >
          {shouldBlockSchoolView && (
            <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center gap-3 bg-slate-950 text-slate-100">
              <Loader2 className="h-6 w-6 animate-spin text-violet-400" aria-hidden="true" />
              <p className="text-sm font-semibold">Opening Super Admin Console...</p>
            </div>
          )}

          {isSuperAdmin && monitoredSchoolId && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-2 border-b border-violet-500/30 bg-gradient-to-r from-violet-950 via-slate-900 to-violet-950 px-4 py-2 text-xs text-violet-100 sm:px-6"
            >
              <div className="flex min-w-0 items-center gap-2">
                <Eye className="h-3.5 w-3.5 shrink-0 text-violet-300" aria-hidden="true" />
                <span className="truncate">
                  Monitoring Mode:{' '}
                  <strong className="font-semibold text-white">
                    {monitoredSchoolName || 'Selected School'}
                  </strong>
                </span>
              </div>
              <button
                type="button"
                onClick={handleExitMonitoring}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-violet-400/40 bg-violet-500/20 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-violet-500/35"
              >
                <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                Exit to Super Admin Console
              </button>
            </div>
          )}

          <TopBar
            onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
            isSidebarCollapsed={isSidebarCollapsed}
          />

          <main className="mx-auto w-full min-w-0 max-w-[1440px] flex-1 p-4 sm:p-6 lg:p-8">
            {!isAuthorized ? (
              <div className="mx-auto mt-10 max-w-lg space-y-4 rounded-3xl border border-amber-200/90 bg-white/90 p-6 text-center shadow-xl shadow-slate-900/5 backdrop-blur-xl sm:p-8">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-amber-200/80">
                  <ShieldAlert className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="break-words text-lg font-bold text-slate-900">
                  Restricted to Authorized Staff
                </h2>
                <p className="break-words text-xs leading-relaxed text-slate-600 sm:text-sm">
                  Your current role (<strong>{activeRole}</strong>) does not have
                  permission to view <strong>{matchedNav?.title}</strong>. Only
                  an <strong>Administrator</strong> has full access across all
                  modules.
                </p>
                <div className="flex flex-wrap justify-center gap-3 pt-2">
                  <Link
                    href="/dashboard"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:from-emerald-800 hover:to-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 motion-reduce:transition-none"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Back to Dashboard
                  </Link>
                  <Link
                    href="/login"
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-emerald-300 hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 motion-reduce:transition-none"
                  >
                    Switch Staff Login
                  </Link>
                </div>
              </div>
            ) : (
              children
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
