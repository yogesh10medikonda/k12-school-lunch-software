import Link from 'next/link';
import { ArrowRight, CheckCircle2, Layers } from 'lucide-react';
import PublicShell from '@/components/PublicShell';
import PageHero from '@/components/PageHero';
import { cmsGet } from '@/lib/cmsApi';

export const dynamic = 'force-dynamic';

export default async function ServicesPage() {
  const services = (await cmsGet('/services')) || [];

  return (
    <PublicShell>
      <PageHero
        badge="Platform Modules"
        title={
          <>
            Services &amp;{' '}
            <span className="text-emerald-900">
              Products
            </span>
          </>
        }
        subtitle="Everything you need to run modern K-12 kitchen operations—connected in one dependable suite."
      >
        <Link
          href="/onboarding"
          className="group inline-flex items-center gap-2 rounded-xl bg-emerald-900 px-5 py-3 text-sm font-semibold text-white shadow-sm  transition  hover:bg-emerald-950"
        >
          Set up your school
          <ArrowRight
            className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </Link>
        <Link
          href="/contact"
          className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-800 shadow-sm  transition hover:border-emerald-300 hover:text-emerald-800"
        >
          Request a Demo
        </Link>
      </PageHero>

      <section className="w-full bg-white py-16 sm:py-20">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
          {services.length === 0 ? (
            <div className="mx-auto max-w-lg rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-10 text-center">
              <Layers
                className="mx-auto h-10 w-10 text-slate-400"
                aria-hidden="true"
              />
              <h2 className="mt-4 text-lg font-bold text-slate-900">
                No services published yet
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Add services from your CMS admin panel or reach out to our team
                for details.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {services.map((item) => (
                <article
                  key={item._id}
                  className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm transition duration-200  hover:border-emerald-300 hover:shadow-sm hover:shadow-emerald-900/5"
                >
                  {item.imageUrl ? (
                    <div className="aspect-[16/10] w-full overflow-hidden bg-slate-100">
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                      />
                    </div>
                  ) : (
                    <div className="h-1.5 w-full bg-emerald-900" />
                  )}

                  <div className="flex min-w-0 flex-1 flex-col p-6">
                    <h2 className="break-words text-xl font-bold text-slate-900">
                      {item.name}
                    </h2>
                    <p className="mt-2 break-words text-sm leading-relaxed text-slate-600">
                      {item.summary}
                    </p>

                    {(item.features || []).length > 0 && (
                      <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                        {item.features.map((f, i) => (
                          <li key={i} className="flex items-start gap-2.5">
                            <CheckCircle2
                              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                              aria-hidden="true"
                            />
                            <span className="min-w-0 break-words">{f}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {item.pricingLabel && (
                      <div className="mt-auto pt-6">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                          <span className="inline-flex rounded-lg bg-emerald-50 px-3 py-1.5 text-sm font-bold text-emerald-800 ring-1 ring-emerald-200/80 break-words">
                            {item.pricingLabel}
                          </span>
                          <Link
                            href="/contact"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 transition hover:text-emerald-900"
                          >
                            Enquire
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </div>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Bottom Contrast CTA */}
          <div className="relative mt-16 overflow-hidden rounded-3xl bg-emerald-950 px-6 py-12 text-center text-white shadow-sm sm:px-10">
            <div className="relative mx-auto max-w-2xl">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Need a tailored rollout for multiple campuses?
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-300">
                Tell us about your student count, grade groups and kitchen
                setup—we&apos;ll help configure NutriKitchen for your school.
              </p>
              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <Link
                  href="/onboarding"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-slate-950 shadow-sm  transition hover:bg-emerald-400"
                >
                  Start Onboarding
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/contact"
                  className="rounded-xl border border-white/20 bg-white/5 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  Talk to Us
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
