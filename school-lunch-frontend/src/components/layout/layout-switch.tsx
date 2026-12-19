'use client';

import { type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { AppLayout } from '@/components/layout/app-layout';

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
  const currentPath = pathname || '';
  const isPublicPage =
    PUBLIC_PATHS.includes(currentPath) || currentPath.startsWith('/blog/');

  if (isPublicPage) {
    return <>{children}</>;
  }

  return <AppLayout>{children}</AppLayout>;
}
