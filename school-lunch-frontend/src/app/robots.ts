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
          '/admin',
          '/ai-assistant',
          '/ai-waste-prevention',
          '/dashboard',
          '/food-waste',
          '/inventory',
          '/login',
          '/menus',
          '/nutrition',
          '/onboarding',
          '/predictive-inventory',
          '/purchase-orders',
          '/reports',
          '/settings',
          '/students',
          '/vendors',
        ],
      },
    ],
    sitemap: 'https://www.nutrikitchen.cv/sitemap.xml',
  };
}
