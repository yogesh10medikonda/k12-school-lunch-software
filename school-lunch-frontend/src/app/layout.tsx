
import type { Metadata, Viewport } from 'next';
import { Providers } from './providers';
import { GoogleAnalytics } from '@/components/analytics/google-analytics';
import CommandPalette from '@/components/CommandPalette';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://www.nutrikitchen.cv'),
  title: {
    default: 'NutriKitchen OS | K-12 School Lunch Nutrition & Inventory Management',
    template: '%s | NutriKitchen OS',
  },
  description:
    'Comprehensive SaaS platform for school administrators, nutritionists, kitchen staff, and inventory managers.',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: 'https://www.nutrikitchen.cv',
    siteName: 'NutriKitchen OS',
    title: 'NutriKitchen OS | K-12 School Lunch Nutrition & Inventory Management',
    description:
      'Manage school meal planning, nutrition compliance, inventory, procurement, and food waste prevention.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'NutriKitchen OS | K-12 School Lunch Nutrition & Inventory Management',
    description:
      'Manage school meal planning, nutrition compliance, inventory, procurement, and food waste prevention.',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#064e3b',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const organizationJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'NutriKitchen OS',
    url: 'https://www.nutrikitchen.cv',
    logo: 'https://www.nutrikitchen.cv/opengraph-image',
    description:
      'Comprehensive SaaS platform for school administrators, nutritionists, kitchen staff, and inventory managers.',
  };

  return (
    <html lang="en-IN" className="antialiased">
      <body className="flex min-h-[100dvh] w-full flex-col overflow-x-clip nk-ambient-bg font-sans text-slate-900">
        <Providers>{children}
          <CommandPalette />
        </Providers>
        <GoogleAnalytics />

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(organizationJsonLd).replace(/</g, '\\u003c'),
          }}
        />
      </body>
    </html>
  );
}
