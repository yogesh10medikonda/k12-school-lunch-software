// src/app/faqs/page.jsx
import PublicShell from '@/components/PublicShell';
import { cmsGet } from '@/lib/cmsApi';
export const dynamic = 'force-dynamic';

export default async function FaqsPage() {
  const items = (await cmsGet('/faqs')) || [];
  return (
    <PublicShell>
      <div className="max-w-3xl mx-auto px-4 py-14">
        <h1 className="text-3xl font-bold">Frequently Asked Questions</h1>
        <div className="mt-8 space-y-4">
          {items.map((faq) => (
            <details key={faq._id} className="rounded-xl border border-slate-200 p-5 group">
              <summary className="cursor-pointer font-semibold text-slate-900">{faq.question}</summary>
              <p className="mt-3 text-sm text-slate-600 leading-relaxed">{faq.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </PublicShell>
  );
}
