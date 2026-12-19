//frountend/src/components/layout/layout-shell.tsx
'use client';
import { usePathname } from 'next/navigation';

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

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isPublicPage =
    PUBLIC_PATHS.includes(pathname) || pathname.startsWith('/blog/');

  // Render full-width without dashboard sidebar/topbar on public pages
  if (isPublicPage) {
    return <>{children}</>;
  }

  // ...keep your existing sidebar + topbar JSX below exactly as it is
