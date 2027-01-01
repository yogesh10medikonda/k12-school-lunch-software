// src/components/PublicShell.jsx
'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { captureUtmParams } from '@/lib/analytics';
import { ArrowRight, Mail, Menu, X } from 'lucide-react';

const NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/about', label: 'About' },
  { href: '/services', label: 'Services' },
  { href: '/blog', label: 'Blog' },
  { href: '/careers', label: 'Careers' },
  { href: '/clients', label: 'Clients' },
  { href: '/testimonials', label: 'Reviews' },
  { href: '/faqs', label: 'FAQs' },
  { href: '/contact', label: 'Contact' },
];

const FOOTER_COMPANY = [
  { href: '/about', label: 'About' },
  { href: '/careers', label: 'Careers' },
  { href: '/clients', label: 'Clients & Partners' },
  { href: '/testimonials', label: 'Reviews' },
];

const FOOTER_PRODUCT = [
  { href: '/services', label: 'Modules' },
  { href: '/demo', label: 'Interactive demo' },
  { href: '/blog', label: 'Blog' },
  { href: '/faqs', label: 'FAQs' },
  { href: '/onboarding', label: 'Onboarding' },
];

const FOOTER_SUPPORT = [
  { href: '/contact', label: 'Contact' },
  { href: '/privacy-terms', label: 'Privacy & Terms' },
  { href: '/login', label: 'Staff login' },
];

export default function PublicShell({ children, theme = 'dark' }) {
  const isDark = theme === 'dark';
  const pathname = usePathname();
  useEffect(() => {
    captureUtmParams();
  }, [pathname]);
  const currentPath = pathname || '';
  const [menuOpen, setMenuOpen] = useState(false);
  const toggleBtnRef = useRef(null);

  const isActive = (href) =>
    href === '/'
      ? currentPath === '/'
      : currentPath === href || currentPath.startsWith(`${href}/`);

  useEffect(() => {
    setMenuOpen(false);
  }, [currentPath]);

  useEffect(() => {
    if (!menuOpen) return;

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        toggleBtnRef.current?.focus();
      }
    };

    const mediaQuery = window.matchMedia('(min-width: 1280px)');
    const onViewportChange = (event) => {
      if (event.matches) setMenuOpen(false);
    };

    window.addEventListener('keydown', onKeyDown);
    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', onViewportChange);
    }

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (mediaQuery.removeEventListener) {
        mediaQuery.removeEventListener('change', onViewportChange);
      }
    };
  }, [menuOpen]);

  const footerLinkCls = isDark
    ? 'text-stone-400 transition hover:text-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5ce6a5] motion-reduce:transition-none'
    : 'text-emerald-100/75 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 motion-reduce:transition-none';

  const footerHeadingCls = isDark
    ? 'mb-3.5 text-xs font-semibold uppercase tracking-[0.14em] text-stone-200'
    : 'mb-3.5 text-xs font-semibold uppercase tracking-[0.14em] text-emerald-200';

  const footerFocusCls = isDark
    ? 'focus-visible:outline-[#5ce6a5]'
    : 'focus-visible:outline-emerald-300';

  return (
    <div
      className={`flex min-h-[100dvh] w-full flex-col overflow-x-clip ${
        isDark ? 'bg-transparent text-stone-100' : 'bg-stone-50 text-stone-900'
      }`}
    >
      <a
        href="#main-content"
        className={`sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:px-4 focus:py-2 focus:text-sm focus:font-semibold ${
          isDark
            ? 'focus:bg-[#5ce6a5] focus:text-[#050806]'
            : 'focus:bg-emerald-900 focus:text-white'
        }`}
      >
        Skip to main content
      </a>

      {menuOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          tabIndex={-1}
          onClick={() => setMenuOpen(false)}
          className={`fixed inset-0 z-40 xl:hidden ${
            isDark ? 'bg-black/65' : 'bg-stone-950/25'
          }`}
        />
      )}

      {/* Sticky Header */}
      <header
        className={`sticky top-0 z-50 w-full border-b ${
          isDark
            ? 'border-white/[0.08] bg-[#070707]/85 backdrop-blur-md'
            : 'border-stone-200 bg-stone-50'
        }`}
      >
        <div className="mx-auto flex min-h-16 w-full max-w-[1440px] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2 sm:px-6 lg:px-8">
          <Link
            href="/"
            className={`flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 ${
              isDark
                ? 'focus-visible:outline-[#5ce6a5]'
                : 'focus-visible:outline-emerald-900'
            }`}
          >
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-sm font-bold ${
                isDark
                  ? 'border border-[#5ce6a5]/45 bg-[#0d1411] text-[#5ce6a5] shadow-[0_0_14px_rgba(92,230,165,0.18)]'
                  : 'bg-emerald-900 text-white'
              }`}
            >
              N
            </span>
            <span
              className={`font-[family-name:var(--font-fraunces)] text-xl font-semibold tracking-tight ${
                isDark ? 'text-stone-100' : 'text-stone-900'
              }`}
            >
              {isDark ? (
                <>
                  <span className="text-[#5ce6a5]">N</span>utriKitchen
                </>
              ) : (
                'NutriKitchen'
              )}
            </span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 xl:flex"
          >
            {NAV_LINKS.map(({ href, label }) => {
              const active = isActive(href);

              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition motion-reduce:transition-none ${
                    isDark
                      ? active
                        ? 'bg-[#5ce6a5]/10 text-[#5ce6a5]'
                        : 'text-stone-400 hover:bg-white/[0.05] hover:text-stone-100'
                      : active
                        ? 'bg-emerald-900/10 text-emerald-950'
                        : 'text-stone-600 hover:bg-stone-200/60 hover:text-stone-900'
                  }`}
                >
                  {label}
                </Link>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden items-center gap-2 sm:flex">
              <Link
                href="/demo"
                className={`whitespace-nowrap rounded-lg border px-3.5 py-2 text-sm font-semibold transition motion-reduce:transition-none ${
                  isDark
                    ? 'border-white/15 bg-white/[0.03] text-stone-100 hover:border-[#5ce6a5]/50 hover:text-[#5ce6a5]'
                    : 'border-stone-300 bg-white text-stone-800 hover:border-emerald-900 hover:text-emerald-900'
                }`}
              >
                Demo
              </Link>

              <Link
                href="/onboarding"
                className={`whitespace-nowrap px-2.5 py-2 text-sm font-medium transition motion-reduce:transition-none ${
                  isDark
                    ? 'text-stone-300 hover:text-[#5ce6a5]'
                    : 'text-stone-700 hover:text-emerald-900'
                }`}
              >
                Get started
              </Link>

              <Link
                href="/login"
                className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition motion-reduce:transition-none ${
                  isDark
                    ? 'bg-[#5ce6a5] text-[#050806] hover:bg-[#7ef0b9]'
                    : 'bg-emerald-900 text-white hover:bg-emerald-950'
                }`}
              >
                Staff login
              </Link>
            </div>

            <button
              ref={toggleBtnRef}
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-controls="public-mobile-nav"
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold transition motion-reduce:transition-none xl:hidden ${
                isDark
                  ? 'border-white/15 bg-white/[0.03] text-stone-100 hover:border-[#5ce6a5]/50 hover:text-[#5ce6a5]'
                  : 'border-stone-300 bg-white text-stone-800 hover:border-emerald-900 hover:text-emerald-900'
              }`}
            >
              {menuOpen ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{menuOpen ? 'Close' : 'Menu'}</span>
            </button>
          </div>
        </div>

        {menuOpen && (
          <div
            id="public-mobile-nav"
            className={`max-h-[calc(100dvh-4.5rem)] overflow-y-auto border-t px-4 pb-5 pt-3 shadow-sm sm:px-6 xl:hidden ${
              isDark
                ? 'border-white/[0.08] bg-[#0a0a0c]/95 backdrop-blur-md'
                : 'border-stone-200 bg-white'
            }`}
          >
            <nav
              aria-label="Mobile navigation"
              className="mx-auto grid max-w-3xl grid-cols-1 gap-1 sm:grid-cols-2"
            >
              {NAV_LINKS.map(({ href, label }) => {
                const active = isActive(href);

                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setMenuOpen(false)}
                    className={`rounded-lg px-3.5 py-2.5 text-sm font-medium transition motion-reduce:transition-none ${
                      isDark
                        ? active
                          ? 'bg-[#5ce6a5]/10 text-[#5ce6a5]'
                          : 'text-stone-300 hover:bg-white/[0.05] hover:text-stone-100'
                        : active
                          ? 'bg-emerald-50 text-emerald-950'
                          : 'text-stone-700 hover:bg-stone-100 hover:text-stone-900'
                    }`}
                  >
                    {label}
                  </Link>
                );
              })}
            </nav>

            <div
              className={`mx-auto mt-4 flex max-w-3xl flex-wrap gap-2.5 border-t pt-4 sm:hidden ${
                isDark ? 'border-white/[0.08]' : 'border-stone-200'
              }`}
            >
              <Link
                href="/demo"
                onClick={() => setMenuOpen(false)}
                className={`basis-full rounded-lg border px-4 py-2.5 text-center text-sm font-semibold transition motion-reduce:transition-none ${
                  isDark
                    ? 'border-white/15 bg-white/[0.03] text-stone-100 hover:border-[#5ce6a5]/50'
                    : 'border-stone-300 bg-white text-stone-900 hover:border-emerald-900'
                }`}
              >
                Try live demo
              </Link>

              <Link
                href="/onboarding"
                onClick={() => setMenuOpen(false)}
                className={`min-w-[130px] flex-1 rounded-lg border px-4 py-2.5 text-center text-sm font-semibold transition motion-reduce:transition-none ${
                  isDark
                    ? 'border-white/15 bg-white/[0.04] text-stone-200 hover:border-[#5ce6a5]/50'
                    : 'border-stone-300 bg-stone-50 text-stone-800 hover:border-emerald-900'
                }`}
              >
                Get started
              </Link>

              <Link
                href="/login"
                onClick={() => setMenuOpen(false)}
                className={`min-w-[130px] flex-1 rounded-lg px-4 py-2.5 text-center text-sm font-semibold ${
                  isDark
                    ? 'bg-[#5ce6a5] text-[#050806]'
                    : 'bg-emerald-900 text-white'
                }`}
              >
                Staff login
              </Link>
            </div>
          </div>
        )}
      </header>

      <main id="main-content" className="w-full min-w-0 flex-1 bg-transparent">
        {children}
      </main>

      {/* Footer */}
      <footer
        className={`w-full border-t ${
          isDark
            ? 'border-white/[0.08] bg-[#050506]/85 text-stone-300 backdrop-blur-sm'
            : 'border-emerald-900 bg-emerald-950 text-stone-200'
        }`}
      >
        <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-4">
              <Link
                href="/"
                className={`inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 ${footerFocusCls}`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-sm font-bold ${
                    isDark
                      ? 'border border-[#5ce6a5]/45 bg-[#0d1411] text-[#5ce6a5]'
                      : 'bg-white text-emerald-950'
                  }`}
                >
                  N
                </span>
                <span
                  className={`font-[family-name:var(--font-fraunces)] text-xl font-semibold tracking-tight ${
                    isDark ? 'text-stone-100' : 'text-white'
                  }`}
                >
                  {isDark ? (
                    <>
                      <span className="text-[#5ce6a5]">N</span>utriKitchen
                    </>
                  ) : (
                    'NutriKitchen'
                  )}
                </span>
              </Link>

              <p
                className={`max-w-xs text-sm leading-relaxed ${
                  isDark ? 'text-stone-400' : 'text-emerald-100/75'
                }`}
              >
                Early preview product by Ricoz Innovation (FIRSTRICOZ PRIVATE
                LIMITED) for school meal planning, stock alerts, and waste logs.
                Not a full production release yet.
              </p>

              <a
                href="mailto:care@nutrikitchen.cv"
                className={`inline-flex max-w-full items-center gap-2 break-all text-xs font-medium underline underline-offset-4 transition focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none ${footerFocusCls} ${
                  isDark
                    ? 'text-[#5ce6a5] decoration-[#5ce6a5]/35 hover:text-[#7ef0b9] hover:decoration-[#7ef0b9]'
                    : 'text-emerald-200 decoration-emerald-200/40 hover:text-white hover:decoration-white'
                }`}
              >
                <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>care@nutrikitchen.cv</span>
              </a>

              <div
                className={`flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs ${
                  isDark ? 'text-stone-400' : 'text-emerald-100/70'
                }`}
              >
                <a
                  href="https://ricoz.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={
                    isDark ? 'transition hover:text-stone-100' : 'transition hover:text-white'
                  }
                >
                  ricoz.in
                </a>
                <span aria-hidden="true">&middot;</span>
                <a
                  href="https://innovation.ricoz.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={
                    isDark ? 'transition hover:text-stone-100' : 'transition hover:text-white'
                  }
                >
                  innovation.ricoz.in
                </a>
              </div>
            </div>

            <div>
              <p className={footerHeadingCls}>Company</p>
              <ul className="space-y-2.5 text-sm">
                {FOOTER_COMPANY.map(({ href, label }) => (
                  <li key={href}>
                    <Link href={href} className={footerLinkCls}>
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className={footerHeadingCls}>Product</p>
              <ul className="space-y-2.5 text-sm">
                {FOOTER_PRODUCT.map(({ href, label }) => (
                  <li key={href}>
                    <Link href={href} className={footerLinkCls}>
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className={footerHeadingCls}>Support &amp; Legal</p>
              <ul className="space-y-2.5 text-sm">
                {FOOTER_SUPPORT.map(({ href, label }) => (
                  <li key={href}>
                    <Link href={href} className={footerLinkCls}>
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>

              <Link
                href="/onboarding"
                className={`mt-5 inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none ${footerFocusCls} ${
                  isDark
                    ? 'border-white/15 bg-white/[0.03] text-stone-100 hover:border-[#5ce6a5]/50 hover:text-[#5ce6a5]'
                    : 'border-emerald-200/30 text-white hover:bg-emerald-900'
                }`}
              >
                Set up your school
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div
            className={`mt-10 flex flex-col items-start justify-between gap-3 border-t pt-6 text-xs sm:flex-row sm:items-center ${
              isDark
                ? 'border-white/[0.08] text-stone-400'
                : 'border-emerald-900 text-emerald-100/70'
            }`}
          >
            <div className="space-y-1">
              <p>
                &copy; <span suppressHydrationWarning>{new Date().getFullYear()}</span>{' '}
                NutriKitchen &middot; Ricoz Innovation (FIRSTRICOZ PRIVATE LIMITED).
              </p>
              <p
                className={`text-[11px] ${
                  isDark ? 'text-stone-500' : 'text-emerald-100/60'
                }`}
              >
                CIN: U72900DL2021PTC384199 &middot; Registered Office: Lodha Signet 1, Unit 815, Premier Colony Ground, Manpada, Kalyan, Thane &ndash; 421204
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <Link
                href="/privacy-terms"
                className={`transition focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none ${footerFocusCls} ${
                  isDark ? 'hover:text-stone-100' : 'hover:text-white'
                }`}
              >
                Privacy &amp; Terms
              </Link>
              <Link
                href="/contact"
                className={`transition focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none ${footerFocusCls} ${
                  isDark ? 'hover:text-stone-100' : 'hover:text-white'
                }`}
              >
                Support
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}