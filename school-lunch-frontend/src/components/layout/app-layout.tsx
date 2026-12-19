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
  const currentPath = pathname || '';
  const router = useRouter();
  const { activeRole, isAuthenticated, isReady, hasPermission } = useRole();

  const [isSidebarCollapsed, setIsSidebarCollapsed] = React.useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);

  const isPublicRoute =
    PUBLIC_PATHS.includes(currentPath) || currentPath.startsWith('/blog/');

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
    (item) => currentPath === item.href || currentPath.startsWith(`${item.href}/`)
  );
  const isAuthorized =
    !matchedNav?.requiredPermission || hasPermission(matchedNav.requiredPermission);

  return (
    <div
      className="relative min-h-[100dvh] w-full overflow-x-clip font-sans text-slate-900 antialiased selection:bg-emerald-100 selection:text-emerald-900"
      style={{
        backgroundColor: '#f4f8f6',
        backgroundImage:
          'radial-gradient(at 0% 0%, rgba(16, 185, 129, 0.15) 0px, transparent 50%), radial-gradient(at 100% 0%, rgba(13, 148, 136, 0.13) 0px, transparent 46%), radial-gradient(at 50% 100%, rgba(52, 211, 153, 0.09) 0px, transparent 55%), radial-gradient(rgba(6, 78, 59, 0.06) 1px, transparent 1px)',
        backgroundSize: '100% 100%, 100% 100%, 100% 100%, 24px 24px',
        backgroundAttachment: 'fixed',
      }}
    >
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
            'flex min-h-[100dvh] min-w-0 flex-1 flex-col transition-all duration-200',
            isSidebarCollapsed ? 'lg:pl-16' : 'lg:pl-64'
          )}
        >
          <TopBar
            onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
            isSidebarCollapsed={isSidebarCollapsed}
          />

          <main className="mx-auto w-full min-w-0 max-w-[1440px] flex-1 p-4 sm:p-6 lg:p-8">
            {!isAuthorized ? (
              <div className="mx-auto mt-10 max-w-lg rounded-3xl border border-amber-200/90 bg-white/90 p-6 sm:p-8 text-center shadow-xl shadow-slate-900/5 backdrop-blur-xl space-y-4">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-amber-200/80">
                  <ShieldAlert className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="break-words text-lg font-bold text-slate-900">
                  Restricted to Authorized Staff
                </h2>
                <p className="break-words text-xs sm:text-sm leading-relaxed text-slate-600">
                  Your current role (<strong>{activeRole}</strong>) does not have
                  permission to view <strong>{matchedNav?.title}</strong>. Only
                  an <strong>Administrator</strong> has full access across all
                  modules.
                </p>
                <div className="flex flex-wrap justify-center gap-3 pt-2">
                  <Link
                    href="/dashboard"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:from-emerald-800 hover:to-teal-800"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Back to Dashboard
                  </Link>
                  <Link
                    href="/login"
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-emerald-300 hover:text-emerald-800"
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
