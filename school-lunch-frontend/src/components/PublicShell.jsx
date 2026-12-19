import Link from 'next/link';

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
  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="font-bold text-xl tracking-tight text-emerald-700">
            NutriKitchen
          </Link>

          <nav className="hidden lg:flex items-center gap-5 text-sm font-medium text-slate-700">
            {NAV_LINKS.map((link) => (
              <Link key={link.href} href={link.href} className="hover:text-emerald-700 transition">
                {link.label}
              </Link>
            ))}
          </nav>

          <Link
            href="/login"
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 transition shrink-0"
          >
            Dashboard
          </Link>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-slate-200 bg-slate-50 py-10">
        <div className="max-w-6xl mx-auto px-4 flex flex-col md:flex-row justify-between gap-6 text-sm text-slate-600">
          <div>
            <p className="font-semibold text-slate-900">NutriKitchen</p>
            <p className="mt-1">Smart K-12 School Lunch, Nutrition & Inventory Platform.</p>
          </div>

          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {NAV_LINKS.map((link) => (
              <Link key={link.href} href={link.href} className="hover:text-emerald-700">
                {link.label}
              </Link>
            ))}
            <Link href="/privacy-terms" className="hover:text-emerald-700">
              Privacy & Terms
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
