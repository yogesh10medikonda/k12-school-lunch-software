import Link from 'next/link';
import type { ReactNode } from 'react';

export function MarketingShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-stone-50 text-stone-900">
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-stone-50">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 font-semibold text-stone-900"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-emerald-900 text-sm font-bold text-white">
              N
            </span>
            <span className="font-[family-name:var(--font-fraunces)] text-xl font-semibold tracking-tight">
              NutriKitchen
            </span>
          </Link>
          <nav className="flex items-center gap-2 sm:gap-3 text-sm">
            <Link
              href="/login"
              className="rounded-lg px-3 py-1.5 font-semibold text-stone-700 transition hover:bg-stone-200/60 hover:text-emerald-900"
            >
              Staff login
            </Link>
            <Link
              href="/onboarding"
              className="rounded-lg bg-emerald-900 px-4 py-2 font-semibold text-white transition hover:bg-emerald-950"
            >
              Set up school
            </Link>
          </nav>
        </div>
      </header>

      <div className="flex-1">{children}</div>

      <footer className="border-t border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-xs text-stone-600 sm:flex-row sm:px-6">
          <span>NutriKitchen &middot; K-12 school lunch planning, stock, and waste logs</span>
          <a
            href="mailto:care@nutrikitchen.cv"
            className="font-medium text-emerald-900 underline decoration-emerald-900/30 underline-offset-4 hover:decoration-emerald-900"
          >
            care@nutrikitchen.cv
          </a>
        </div>
      </footer>
    </div>
  );
}