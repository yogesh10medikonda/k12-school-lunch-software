// src/app/robots.ts
import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: [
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
        ],
        disallow: [
          '/login',
          '/onboarding',
          '/dashboard',
          '/settings',
          '/inventory',
          '/menus',
          '/students',
          '/vendors',
          '/purchase-orders',
          '/food-waste',
          '/reports',
          '/nutrition',
          '/cms',
        ],
      },
    ],
    sitemap: 'https://nutrikitchen.cv/sitemap.xml',
  };
}
