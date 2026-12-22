import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Interactive Demo',
  description:
    'Explore the NutriKitchen sample school sandbox. Test menu planning, nutrition checks, batch-tracked inventory, purchase orders, and food waste logs with no sign-up.',
  alternates: {
    canonical: '/demo',
  },
  openGraph: {
    title: 'Interactive Demo | NutriKitchen',
    description:
      'Explore the NutriKitchen sample school sandbox for K-12 school lunch planning, nutrition checks, inventory, and procurement.',
    url: 'https://www.nutrikitchen.cv/demo',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Interactive Demo | NutriKitchen',
    description:
      'Explore the NutriKitchen sample school sandbox for K-12 school lunch planning, nutrition checks, inventory, and procurement.',
  },
};

export default function DemoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}