import CmsPageView from '@/components/CmsPageView';
import { cmsGet } from '@/lib/cmsApi';

export const dynamic = 'force-dynamic';

export default async function AboutPage() {
  const page = await cmsGet('/pages/about');
  return <CmsPageView page={page} fallbackTitle="About Us" />;
}
