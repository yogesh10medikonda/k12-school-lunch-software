import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Interactive Demo',
  description:
    'Explore the live NutriKitchen OS sandbox—test menu planning, nutrition compliance, batch-tracked inventory, purchase orders, and food waste analytics with zero sign-up.',
  alternates: {
    canonical: '/demo',
  },
  openGraph: {
    title: 'Interactive Demo | NutriKitchen OS',
    description:
      'Explore the live NutriKitchen OS sandbox for K-12 school lunch nutrition, inventory, and procurement management.',
    url: 'https://www.nutrikitchen.cv/demo',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Interactive Demo | NutriKitchen OS',
    description:
      'Explore the live NutriKitchen OS sandbox for K-12 school lunch nutrition, inventory, and procurement management.',
  },
};

export default function DemoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}