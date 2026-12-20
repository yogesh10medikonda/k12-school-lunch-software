// src/components/layout/layout-switch.tsx
'use client';

import { type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { AppLayout } from '@/components/layout/app-layout';
import { FeedbackWidget } from '@/components/shared/feedback-widget';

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

function normalizePath(pathname: string | null): string {
  if (!pathname) return '/';
  return pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
}

export function LayoutSwitch({ children }: { children: ReactNode }) {
  const currentPath = normalizePath(usePathname());
  const isPublicPage =
    PUBLIC_PATHS.includes(currentPath) || currentPath.startsWith('/blog/');

  if (isPublicPage) {
    return <>{children}</>;
  }

  return (
    <>
      <AppLayout>{children}</AppLayout>
      <FeedbackWidget />
    </>
  );
}
