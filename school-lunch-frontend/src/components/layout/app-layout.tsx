'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ShieldAlert, ArrowLeft, Leaf, Sprout } from 'lucide-react';
import { Sidebar } from './sidebar';
import { TopBar } from './top-bar';
import { DemoDataBanner } from '@/mocks/demo-badge';
import { MAIN_NAV_ITEMS } from '@/lib/constants/navigation';
import { useRole } from '@/lib/auth/roles';
import { cn } from '@/lib/utils/cn';

export interface AppLayoutProps {
  children: React.ReactNode;
}

const PUBLIC_PATHS = [
  '/',
  '/about',
  '/services',
  '/blog',
  '/careers',
  '/clients',
  '/testimonials',
  '/faqs',
  '/contact',
  '/privacy-terms',
  '/login',
  '/onboarding',
];


export function AppLayout({ children }: AppLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { activeRole, isAuthenticated, isReady, hasPermission } = useRole();

  const [isSidebarCollapsed, setIsSidebarCollapsed] = React.useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);

  const isPublicRoute =
  PUBLIC_PATHS.includes(pathname) || pathname.startsWith('/blog/');

  React.useEffect(() => {
    if (!isReady) return;
    if (!isPublicRoute && !isAuthenticated) {
      router.replace('/login');
    }
  }, [isReady, isPublicRoute, isAuthenticated, router]);

  if (isPublicRoute) {
    return <>{children}</>;
  }

  if (!isReady || !isAuthenticated) {
    return null;
  }

  const matchedNav = MAIN_NAV_ITEMS.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  );
  const isAuthorized =
    !matchedNav?.requiredPermission || hasPermission(matchedNav.requiredPermission);

  return (
    <div
      className="min-h-screen relative overflow-x-hidden text-slate-900 font-sans antialiased selection:bg-emerald-100 selection:text-emerald-900"
      style={{
        backgroundColor: '#f3f7f5',
        backgroundImage:
          'radial-gradient(at 0% 0%, rgba(16, 185, 129, 0.16) 0px, transparent 52%), radial-gradient(at 100% 0%, rgba(13, 148, 136, 0.13) 0px, transparent 48%), radial-gradient(at 50% 100%, rgba(52, 211, 153, 0.08) 0px, transparent 55%), radial-gradient(rgba(6, 78, 59, 0.065) 1px, transparent 1px)',
        backgroundSize: '100% 100%, 100% 100%, 100% 100%, 22px 22px',
      }}
    >
      {/* Subtle Botanical Ambient Watermarks */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-16 -right-16 z-0 text-emerald-900/[0.04] rotate-[-18deg]"
      >
        <Leaf className="w-96 h-96" strokeWidth={1.1} />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-24 right-12 z-0 text-teal-800/[0.035] rotate-12 hidden xl:block"
      >
        <Sprout className="w-56 h-56" strokeWidth={1.2} />
      </div>

      <DemoDataBanner />

      <div className="relative z-10 flex">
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
              <div className="max-w-lg mx-auto mt-12 rounded-2xl border border-amber-200 bg-white/95 backdrop-blur-md p-8 text-center shadow-lg space-y-4">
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
