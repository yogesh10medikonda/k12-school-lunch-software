// src/lib/constants/routes.ts
export const PUBLIC_PATHS = [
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
  '/forgot-password',
  '/onboarding',
  '/super-admin/login',
  '/demo',
] as const;

export function normalizePath(pathname: string | null): string {
  if (!pathname) return '/';
  return pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
}

export function isPublicPath(pathname: string | null): boolean {
  const normalized = normalizePath(pathname);
  return (
    (PUBLIC_PATHS as readonly string[]).includes(normalized) ||
    normalized.startsWith('/blog/')
  );
}
