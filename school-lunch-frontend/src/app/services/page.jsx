import PublicShell from '@/components/PublicShell';
import { cmsGet } from '@/lib/cmsApi';

export const dynamic = 'force-dynamic';

export default async function ServicesPage() {
  const services = (await cmsGet('/services')) || [];

  return (
    <PublicShell>
      <div className="max-w-6xl mx-auto px-4 py-14">
        <h1 className="text-3xl font-bold text-slate-900">Services & Products</h1>
        <p className="mt-2 text-slate-600">Everything you need to run modern K-12 kitchen operations.</p>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {services.map((item) => (
            <div key={item._id} className="rounded-xl border border-slate-200 p-6 flex flex-col">
              {item.imageUrl && (
                <img src={item.imageUrl} alt={item.name} className="h-40 w-full object-cover rounded-lg mb-4" />
              )}
              <h2 className="text-xl font-semibold">{item.name}</h2>
              <p className="mt-2 text-sm text-slate-600">{item.summary}</p>
              <ul className="mt-4 space-y-1 text-sm text-slate-700 list-disc list-inside">
                {(item.features || []).map((f, i) => <li key={i}>{f}</li>)}
              </ul>
              {item.pricingLabel && (
                <p className="mt-auto pt-4 text-sm font-semibold text-emerald-700">{item.pricingLabel}</p>
              )}
            </div>
          ))}
        </div>
      </div>
    </PublicShell>
  );
}
