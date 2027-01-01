import type { Metadata, Viewport } from 'next';
import { Fraunces } from 'next/font/google';
import { Providers } from './providers';
import { GoogleAnalytics } from '@/components/analytics/google-analytics';
import CommandPalette from '@/components/CommandPalette';
import ObsidianBackdrop from '@/components/ObsidianBackdrop';
import './globals.css';

const fraunces = Fraunces({
  subsets: ['latin'],
  variable: '--font-fraunces',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL('https://www.nutrikitchen.cv'),
  title: {
    default: 'NutriKitchen | School lunch planning, stock, and waste logs',
    template: '%s | NutriKitchen',
  },
  description:
    'Plan K-12 school lunches, check nutrition rules, track ingredient stock, and log daily food waste in one workspace.',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: 'https://www.nutrikitchen.cv',
    siteName: 'NutriKitchen',
    title: 'NutriKitchen | School lunch planning, stock, and waste logs',
    description:
      'Plan K-12 school lunches, check nutrition rules, track ingredient stock, and log daily food waste in one workspace.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'NutriKitchen | School lunch planning, stock, and waste logs',
    description:
      'Plan K-12 school lunches, check nutrition rules, track ingredient stock, and log daily food waste in one workspace.',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#070707',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const organizationJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'NutriKitchen',
    url: 'https://www.nutrikitchen.cv',
    logo: 'https://www.nutrikitchen.cv/opengraph-image',
    description:
      'Early-stage workspace for K-12 school meal planning, nutrition checks, kitchen inventory, and food waste tracking.',
  };

  return (
    <html lang="en-IN" className={`${fraunces.variable} antialiased`}>
      <head>
        <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4812463068278575" crossOrigin="anonymous"></script>
      </head>
      <body className="isolate flex min-h-[100dvh] w-full flex-col overflow-x-clip bg-[#070707] font-sans text-stone-100">
        <ObsidianBackdrop />
        <Providers>
          {children}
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