'use client';

import { type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
// keep your existing AppShell import here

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

export function LayoutSwitch({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isPublicPage =
    PUBLIC_PATHS.includes(pathname) || pathname.startsWith('/blog/');

  if (isPublicPage) {
    return <>{children}</>;
  }

  // keep your existing return (<AppShell>{children}</AppShell> etc.) below
