import Link from 'next/link';
import { ArrowRight, Building2 } from 'lucide-react';
import PublicShell from '@/components/PublicShell';
import PageHero from '@/components/PageHero';
import { cmsGet } from '@/lib/cmsApi';

export const dynamic = 'force-dynamic';

export default async function ClientsPage() {
  const items = (await cmsGet('/clients')) || [];

  return (
    <PublicShell>
      <PageHero
        badge="Trusted Network"
        title={
          <>
            Our Clients &amp;{' '}
            <span className="bg-gradient-to-r from-emerald-700 via-teal-600 to-emerald-600 bg-clip-text text-transparent">
              Partners
            </span>
          </>
        }
        subtitle="Schools, nutrition programs and supply partners building healthier, lower-waste lunch operations."
      />

      <section className="w-full bg-white py-16 sm:py-20">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
          {items.length === 0 ? (
            <div className="mx-auto max-w-lg rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-10 text-center">
              <Building2
                className="mx-auto h-10 w-10 text-slate-400"
                aria-hidden="true"
              />
              <h2 className="mt-4 text-lg font-bold text-slate-900">
                Partner showcase coming soon
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Add client schools and partner organizations via the CMS admin
                panel.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((c) => (
                <article
                  key={c._id}
                  className="group flex min-w-0 flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-xl hover:shadow-emerald-900/5"
                >
                  <div className="flex min-h-16 items-center justify-between gap-3">
                    {c.logoUrl ? (
                      <div className="flex h-14 max-w-[160px] items-center rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2">
                        <img
                          src={c.logoUrl}
                          alt={c.name}
                          className="max-h-10 w-auto object-contain"
                        />
                      </div>
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-50 to-teal-100 text-emerald-700 ring-1 ring-emerald-200/80">
                        <Building2 className="h-5 w-5" aria-hidden="true" />
                      </div>
                    )}

                    {c.type && (
                      <span className="inline-flex shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-700 ring-1 ring-emerald-200/80">
                        {c.type}
                      </span>
                    )}
                  </div>

                  <h2 className="mt-5 break-words text-lg font-bold text-slate-900">
                    {c.name}
                  </h2>
                  <p className="mt-2 break-words text-sm leading-relaxed text-slate-600">
                    {c.description}
                  </p>
                </article>
              ))}
            </div>
          )}

          <div className="mt-16 rounded-2xl border border-emerald-200/80 bg-gradient-to-r from-emerald-50/90 via-teal-50/60 to-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5 shadow-sm">
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-slate-900">
                Interested in partnering with NutriKitchen?
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Connect with our team for institutional rollouts or vendor
                integrations.
              </p>
            </div>
            <Link
              href="/contact"
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800"
            >
              Get in Touch
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
