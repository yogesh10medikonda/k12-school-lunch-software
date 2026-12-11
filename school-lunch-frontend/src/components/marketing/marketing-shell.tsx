import Link from 'next/link';
import type { ReactNode } from 'react';
import { Leaf, Sprout } from 'lucide-react';

export function MarketingShell({ children }: { children: ReactNode }) {
  return (
    <div
      className="min-h-screen relative overflow-x-hidden text-slate-900 flex flex-col"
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
        className="pointer-events-none fixed -bottom-16 -right-16 z-0 text-emerald-900/[0.045] rotate-[-18deg]"
      >
        <Leaf className="w-96 h-96" strokeWidth={1.1} />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-28 left-10 z-0 text-teal-800/[0.04] rotate-12 hidden xl:block"
      >
        <Sprout className="w-56 h-56" strokeWidth={1.2} />
      </div>

      <header className="border-b border-emerald-900/10 bg-white/80 backdrop-blur-md sticky top-0 z-30">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <Link href="/" className="flex items-center gap-2.5 font-bold text-emerald-950">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center shadow-xs">
              <Leaf className="h-4 w-4" aria-hidden="true" />
            </div>
            <span>NutriKitchen OS</span>
          </Link>
          <nav className="flex items-center gap-3 sm:gap-4 text-sm">
            <Link
              href="/login"
              className="font-semibold text-slate-700 hover:text-emerald-800 px-3 py-1.5 rounded-lg hover:bg-emerald-50/80 transition-colors"
            >
              Staff Login
            </Link>
            <Link
              href="/onboarding"
              className="rounded-xl bg-gradient-to-r from-emerald-800 to-teal-800 px-4 py-2 font-semibold text-white hover:from-emerald-900 hover:to-teal-900 transition-all shadow-xs"
            >
              Set up school
            </Link>
          </nav>
        </div>
      </header>

      <div className="relative z-10 flex-1">{children}</div>

      <footer className="relative z-10 border-t border-emerald-900/10 bg-white/60 backdrop-blur-xs">
        <div className="mx-auto max-w-6xl px-4 py-6 text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>🌿 NutriKitchen OS — K-12 School Lunch Nutrition & Inventory Management</span>
          <span>Emerald Botanical Edition</span>
        </div>
      </footer>
    </div>
  );
}
