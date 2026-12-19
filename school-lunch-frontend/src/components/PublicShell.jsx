
'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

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

export default function PublicShell({ children }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      {/* Navbar */}
      <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <span className="h-9 w-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white font-bold flex items-center justify-center shadow-sm">
              N
            </span>
            <div className="leading-tight">
              <span className="font-bold text-lg tracking-tight text-slate-900">
                Nutri<span className="text-emerald-600">Kitchen</span>
              </span>
              <p className="text-[10px] font-medium text-slate-500 -mt-0.5">
                K-12 Lunch Suite
              </p>
            </div>
          </Link>

          <nav className="hidden xl:flex items-center gap-1">
            {NAV_LINKS.map((link) => {
              const active =
                link.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(link.href);

              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
                    active
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden sm:flex items-center gap-2.5 shrink-0">
            <Link
              href="/onboarding"
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-700 hover:border-emerald-300 hover:text-emerald-700 transition"
            >
              Get Started
            </Link>
            <Link
              href="/login"
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 transition"
            >
              Staff Login
            </Link>
          </div>

          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="xl:hidden rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700"
          >
            {menuOpen ? 'Close' : 'Menu'}
          </button>
        </div>

        {/* Mobile Menu */}
        {menuOpen && (
          <div className="xl:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-emerald-50 hover:text-emerald-700"
              >
                {link.label}
              </Link>
            ))}

            <div className="pt-2 flex gap-2">
              <Link
                href="/onboarding"
                className="flex-1 text-center rounded-lg border border-slate-200 py-2 text-sm font-medium"
              >
                Get Started
              </Link>
              <Link
                href="/login"
                className="flex-1 text-center rounded-lg bg-emerald-600 py-2 text-sm font-semibold text-white"
              >
                Staff Login
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="bg-slate-950 text-slate-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 grid gap-10 md:grid-cols-4">
          <div className="md:col-span-1 space-y-3">
            <p className="font-bold text-lg text-white">
              Nutri<span className="text-emerald-400">Kitchen</span>
            </p>
            <p className="text-sm text-slate-400 leading-relaxed">
              Smart K-12 school lunch, nutrition compliance, waste analytics,
              and predictive inventory platform.
            </p>
            <p className="text-xs text-slate-500">
              care@nutrikitchen.cv
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-white mb-3">
              Company
            </p>
            <ul className="space-y-2 text-sm">
              <li><Link href="/about" className="hover:text-emerald-400">About Us</Link></li>
              <li><Link href="/careers" className="hover:text-emerald-400">Careers</Link></li>
              <li><Link href="/clients" className="hover:text-emerald-400">Clients & Partners</Link></li>
              <li><Link href="/testimonials" className="hover:text-emerald-400">Testimonials</Link></li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-white mb-3">
              Product
            </p>
            <ul className="space-y-2 text-sm">
              <li><Link href="/services" className="hover:text-emerald-400">Services & Products</Link></li>
              <li><Link href="/blog" className="hover:text-emerald-400">Blog & Insights</Link></li>
              <li><Link href="/faqs" className="hover:text-emerald-400">FAQs</Link></li>
              <li><Link href="/onboarding" className="hover:text-emerald-400">Onboarding</Link></li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-white mb-3">
              Support & Legal
            </p>
            <ul className="space-y-2 text-sm">
              <li><Link href="/contact" className="hover:text-emerald-400">Contact Us</Link></li>
              <li><Link href="/privacy-terms" className="hover:text-emerald-400">Privacy & Terms</Link></li>
              <li><Link href="/login" className="hover:text-emerald-400">Staff Login</Link></li>
            </ul>
          </div>
        </div>

        <div className="border-t border-slate-800 py-5 px-4 text-center text-xs text-slate-500">
          © {new Date().getFullYear()} NutriKitchen · Ricoz Private Limited. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
