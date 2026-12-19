import CmsPageView from '@/components/CmsPageView';
import { cmsGet } from '@/lib/cmsApi';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const page = await cmsGet('/pages/home');
  return <CmsPageView page={page} fallbackTitle="NutriKitchen — K-12 School Lunch Management" />;
}
