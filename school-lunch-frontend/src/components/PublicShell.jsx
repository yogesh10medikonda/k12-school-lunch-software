// src/components/PublicShell.jsx
'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { captureUtmParams } from '@/lib/analytics';
import { ArrowRight, Mail, Menu, Sparkles, X } from 'lucide-react';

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
  { href: '/about', label: 'About Us' },
  { href: '/careers', label: 'Careers' },
  { href: '/clients', label: 'Clients & Partners' },
  { href: '/testimonials', label: 'Testimonials' },
];

const FOOTER_PRODUCT = [
  { href: '/services', label: 'Services & Products' },
  { href: '/demo', label: 'Interactive Demo' },
  { href: '/blog', label: 'Blog & Insights' },
  { href: '/faqs', label: 'FAQs' },
  { href: '/onboarding', label: 'Onboarding' },
];

const FOOTER_SUPPORT = [
  { href: '/contact', label: 'Contact Us' },
  { href: '/privacy-terms', label: 'Privacy & Terms' },
  { href: '/login', label: 'Staff Login' },
];

export default function PublicShell({ children }) {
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

  return (
    <div className="flex min-h-[100dvh] w-full flex-col overflow-x-clip bg-white text-slate-900">
      {/* Keyboard Skip Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-emerald-800 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Tap-outside Backdrop for Mobile Drawer */}
      {menuOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          tabIndex={-1}
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/25 backdrop-blur-[1px] xl:hidden"
        />
      )}

      {/* Sticky Glass Header */}
      <header className="sticky top-0 z-50 w-full border-b border-slate-200/80 bg-white/85 shadow-[0_1px_12px_rgba(15,23,42,0.04)] backdrop-blur-xl">
        <div className="mx-auto flex min-h-16 w-full max-w-[1440px] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2 sm:px-6 lg:px-8">
          {/* Brand */}
          <Link
            href="/"
            className="group flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-700 text-sm font-extrabold text-white shadow-sm ring-1 ring-emerald-500/20 transition group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100">
              N
            </span>
            <span className="leading-tight">
              <span className="block text-lg font-bold tracking-tight text-slate-900">
                Nutri<span className="text-emerald-700">Kitchen</span>
              </span>
              <span className="-mt-0.5 block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                K-12 Lunch Suite
              </span>
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-0.5 rounded-full border border-slate-200/80 bg-slate-50/85 p-1 xl:flex"
          >
            {NAV_LINKS.map(({ href, label }) => {
              const active = isActive(href);

              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium transition motion-reduce:transition-none ${
                    active
                      ? 'bg-white text-emerald-800 shadow-sm ring-1 ring-emerald-200/80'
                      : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
                  }`}
                >
                  {label}
                </Link>
              );
            })}
          </nav>

          {/* Actions and Menu Toggle */}
          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden items-center gap-2 sm:flex">
              <Link
                href="/demo"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-emerald-300 bg-emerald-50/90 px-3 py-2 text-sm font-semibold text-emerald-800 shadow-sm transition hover:border-emerald-400 hover:bg-emerald-100 motion-reduce:transition-none"
              >
                <Sparkles className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                Live Demo
              </Link>

              <Link
                href="/onboarding"
                className="whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-emerald-300 hover:text-emerald-800 motion-reduce:transition-none"
              >
                Get Started
              </Link>

              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-emerald-700/15 transition hover:from-emerald-800 hover:to-teal-800 motion-reduce:transition-none"
              >
                Staff Login
              </Link>
            </div>

            <button
              ref={toggleBtnRef}
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-controls="public-mobile-nav"
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-emerald-300 hover:text-emerald-800 motion-reduce:transition-none xl:hidden"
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

        {/* Responsive Navigation Drawer */}
        {menuOpen && (
          <div
            id="public-mobile-nav"
            className="max-h-[calc(100dvh-4.5rem)] overflow-y-auto border-t border-slate-200/80 bg-white/95 px-4 pb-5 pt-3 shadow-xl backdrop-blur-xl sm:px-6 xl:hidden"
          >
            <nav
              aria-label="Mobile navigation"
              className="mx-auto grid max-w-3xl grid-cols-1 gap-1.5 sm:grid-cols-2"
            >
              {NAV_LINKS.map(({ href, label }) => {
                const active = isActive(href);

                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setMenuOpen(false)}
                    className={`rounded-xl px-3.5 py-2.5 text-sm font-medium transition motion-reduce:transition-none ${
                      active
                        ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200/80'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </Link>
                );
              })}
            </nav>

            <div className="mx-auto mt-4 flex max-w-3xl flex-wrap gap-2.5 border-t border-slate-100 pt-4 sm:hidden">
              <Link
                href="/demo"
                onClick={() => setMenuOpen(false)}
                className="inline-flex basis-full items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-center text-sm font-semibold text-emerald-900 transition hover:bg-emerald-100 motion-reduce:transition-none"
              >
                <Sparkles className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                Try Live Demo
              </Link>

              <Link
                href="/onboarding"
                onClick={() => setMenuOpen(false)}
                className="min-w-[130px] flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-center text-sm font-semibold text-slate-800 transition hover:border-emerald-300 motion-reduce:transition-none"
              >
                Get Started
              </Link>

              <Link
                href="/login"
                onClick={() => setMenuOpen(false)}
                className="min-w-[130px] flex-1 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 px-4 py-2.5 text-center text-sm font-semibold text-white shadow-sm"
              >
                Staff Login
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main id="main-content" className="w-full min-w-0 flex-1">
        {children}
      </main>

      {/* Dark Emerald Footer */}
      <footer className="relative w-full overflow-hidden border-t border-emerald-900/40 bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 text-slate-300">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-0 h-72 w-72 rounded-full bg-emerald-500/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20 nk-dot-overlay"
        />

        <div className="relative mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4">
            {/* Brand Column */}
            <div className="space-y-4">
              <Link
                href="/"
                className="inline-flex items-center gap-2.5 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 text-sm font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20">
                  N
                </span>

                <span className="text-lg font-bold tracking-tight text-white">
                  Nutri<span className="text-emerald-400">Kitchen</span>
                </span>
              </Link>

              <p className="max-w-xs text-sm leading-relaxed text-slate-400">
                Smart K-12 school lunch, nutrition compliance, waste analytics,
                and predictive inventory platform.
              </p>

              <a
                href="mailto:care@nutrikitchen.cv"
                className="inline-flex max-w-full items-center gap-2 break-all rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:border-emerald-400/40 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 motion-reduce:transition-none"
              >
                <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Operations: care@nutrikitchen.cv</span>
              </a>

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400">
                <a
                  href="https://ricoz.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition hover:text-emerald-400"
                >
                  ricoz.in
                </a>
                <span aria-hidden="true">&middot;</span>
                <a
                  href="https://innovation.ricoz.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition hover:text-emerald-400"
                >
                  innovation.ricoz.in
                </a>
              </div>
            </div>

            {/* Company Column */}
            <div>
              <p className="mb-3.5 text-xs font-bold uppercase tracking-widest text-white">
                Company
              </p>

              <ul className="space-y-2.5 text-sm">
                {FOOTER_COMPANY.map(({ href, label }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      className="rounded-sm text-slate-400 transition hover:text-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 motion-reduce:transition-none"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Product Column */}
            <div>
              <p className="mb-3.5 text-xs font-bold uppercase tracking-widest text-white">
                Product
              </p>

              <ul className="space-y-2.5 text-sm">
                {FOOTER_PRODUCT.map(({ href, label }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      className="rounded-sm text-slate-400 transition hover:text-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 motion-reduce:transition-none"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Support and Legal */}
            <div>
              <p className="mb-3.5 text-xs font-bold uppercase tracking-widest text-white">
                Support &amp; Legal
              </p>

              <ul className="space-y-2.5 text-sm">
                {FOOTER_SUPPORT.map(({ href, label }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      className="rounded-sm text-slate-400 transition hover:text-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 motion-reduce:transition-none"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>

              <Link
                href="/onboarding"
                className="mt-5 inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 motion-reduce:transition-none"
              >
                Set up your school
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Copyright */}
          <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-center text-xs text-slate-400 sm:flex-row sm:text-left">
            <div className="space-y-1">
              <p>
                &copy; <span suppressHydrationWarning>{new Date().getFullYear()}</span>{' '}
                NutriKitchen &middot; Ricoz Innovation (FIRSTRICOZ PRIVATE LIMITED). All rights reserved.
              </p>
              <p className="text-[11px] text-slate-400">
                CIN: U72900DL2021PTC384199 &middot; Registered Office: Lodha Signet 1, Unit 815, Premier Colony Ground, Manpada, Kalyan, Thane &ndash; 421204
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4">
              <Link
                href="/privacy-terms"
                className="rounded-sm transition hover:text-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 motion-reduce:transition-none"
              >
                Privacy &amp; Terms
              </Link>

              <Link
                href="/contact"
                className="rounded-sm transition hover:text-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 motion-reduce:transition-none"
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
