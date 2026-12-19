// src/app/clients/page.jsx
import PublicShell from '@/components/PublicShell';
import { cmsGet } from '@/lib/cmsApi';
export const dynamic = 'force-dynamic';

export default async function ClientsPage() {
  const items = (await cmsGet('/clients')) || [];
  return (
    <PublicShell>
      <div className="max-w-5xl mx-auto px-4 py-14">
        <h1 className="text-3xl font-bold">Our Clients & Partners</h1>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {items.map((c) => (
            <div key={c._id} className="rounded-xl border border-slate-200 p-6">
              {c.logoUrl && <img src={c.logoUrl} alt={c.name} className="h-12 object-contain mb-3" />}
              <span className="text-xs uppercase font-medium text-emerald-700">{c.type}</span>
              <h2 className="mt-1 text-lg font-semibold">{c.name}</h2>
              <p className="mt-2 text-sm text-slate-600">{c.description}</p>
            </div>
          ))}
        </div>
      </div>
    </PublicShell>
  );
}
