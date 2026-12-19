import CmsPageView from '@/components/CmsPageView';
import { cmsGet } from '@/lib/cmsApi';

export const dynamic = 'force-dynamic';

export default async function PrivacyTermsPage() {
  const page = await cmsGet('/pages/privacy-terms');
  return <CmsPageView page={page} fallbackTitle="Privacy Policy & Terms of Service" />;
}
