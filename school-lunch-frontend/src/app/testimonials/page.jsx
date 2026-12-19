// src/app/testimonials/page.jsx
import PublicShell from '@/components/PublicShell';
import { cmsGet } from '@/lib/cmsApi';
export const dynamic = 'force-dynamic';

export default async function TestimonialsPage() {
  const items = (await cmsGet('/testimonials')) || [];
  return (
    <PublicShell>
      <div className="max-w-5xl mx-auto px-4 py-14">
        <h1 className="text-3xl font-bold">Testimonials & Reviews</h1>
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {items.map((t) => (
            <div key={t._id} className="rounded-xl border border-slate-200 p-6">
              <p className="text-amber-500 text-sm">{'★'.repeat(t.rating || 5)}</p>
              <p className="mt-3 text-slate-700 italic">&ldquo;{t.quote}&rdquo;</p>
              <p className="mt-4 font-semibold text-sm">{t.authorName}</p>
              <p className="text-xs text-slate-500">{t.role}{t.organization ? `, ${t.organization}` : ''}</p>
            </div>
          ))}
        </div>
      </div>
    </PublicShell>
  );
}
