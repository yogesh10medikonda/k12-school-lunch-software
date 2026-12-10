'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { Sidebar } from './sidebar';
import { TopBar } from './top-bar';
import { DemoDataBanner } from '@/mocks/demo-badge';
import { MAIN_NAV_ITEMS } from '@/lib/constants/navigation';
import { useRole } from '@/lib/auth/roles';
import { cn } from '@/lib/utils/cn';

export interface AppLayoutProps {
  children: React.ReactNode;
}

const PUBLIC_PATHS = ['/', '/onboarding', '/login'];

export function AppLayout({ children }: AppLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { activeRole, isAuthenticated, hasPermission } = useRole();

  const [isSidebarCollapsed, setIsSidebarCollapsed] = React.useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);

  const isPublicRoute = PUBLIC_PATHS.includes(pathname);

  React.useEffect(() => {
    if (!isPublicRoute && !isAuthenticated) {
      router.replace('/login');
    }
  }, [isPublicRoute, isAuthenticated, router]);

  if (isPublicRoute) {
    return <>{children}</>;
  }

  const matchedNav = MAIN_NAV_ITEMS.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  );
  const isAuthorized =
    !matchedNav?.requiredPermission || hasPermission(matchedNav.requiredPermission);

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-emerald-50/70 via-slate-50 to-teal-50/40 text-slate-900 font-sans antialiased selection:bg-emerald-100 selection:text-emerald-900">
      <DemoDataBanner />

      <div className="flex">
        <Sidebar
          isCollapsed={isSidebarCollapsed}
          setIsCollapsed={setIsSidebarCollapsed}
          isMobileOpen={isMobileMenuOpen}
          setIsMobileOpen={setIsMobileMenuOpen}
        />

        <div
          className={cn(
            'flex flex-col flex-1 min-w-0 transition-all duration-200',
            isSidebarCollapsed ? 'lg:pl-16' : 'lg:pl-64'
          )}
        >
          <TopBar
            onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
            isSidebarCollapsed={isSidebarCollapsed}
          />

          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
            {!isAuthorized ? (
              <div className="max-w-lg mx-auto mt-12 rounded-2xl border border-amber-200 bg-white/95 p-8 text-center shadow-sm space-y-4">
                <div className="mx-auto w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center">
                  <ShieldAlert className="w-6 h-6" />
                </div>
                <h2 className="text-lg font-bold text-slate-900">
                  Restricted to Authorized Staff
                </h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  Your current role (<strong>{activeRole}</strong>) does not have permission to view{' '}
                  <strong>{matchedNav?.title}</strong>. Only an <strong>Administrator</strong> has full access across all modules.
                </p>
                <div className="pt-2 flex justify-center gap-3">
                  <Link
                    href="/dashboard"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
                  </Link>
                  <Link
                    href="/login"
                    className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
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
