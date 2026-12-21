// src/components/layout/layout-switch.tsx
'use client';

import { type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { AppLayout } from '@/components/layout/app-layout';
import { FeedbackWidget } from '@/components/shared/feedback-widget';
import { isPublicPath, normalizePath } from '@/lib/constants/routes';

export function LayoutSwitch({ children }: { children: ReactNode }) {
  const currentPath = normalizePath(usePathname());
  const isSuperAdminRoute =
    currentPath === '/super-admin' || currentPath.startsWith('/super-admin/');

  if (isPublicPath(currentPath) || isSuperAdminRoute) {
    return <>{children}</>;
  }

  return (
    <>
      <AppLayout>{children}</AppLayout>
      <FeedbackWidget />
    </>
  );
}
