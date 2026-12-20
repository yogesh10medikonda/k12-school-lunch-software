import Link from 'next/link';
import { ArrowRight, Layers } from 'lucide-react';
import PublicShell from './PublicShell';
import PageHero from './PageHero';

export default function CmsPageView({ page, fallbackTitle }) {
  const sections = [...(page?.sections || [])].sort(
    (a, b) => (a.order || 0) - (b.order || 0)
  );
  const title = page?.heroHeading || fallbackTitle;
  const isOddCount = sections.length % 2 === 1;

  return (
    <PublicShell>
      {/* Unified Ambient Light Hero */}
      <PageHero
        badge="NutriKitchen · K-12 School Lunch Platform"
        title={title}
        subtitle={page?.heroSubheading}
      >
        <Link
          href="/onboarding"
          className="group inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-700/20 transition duration-200 hover:-translate-y-0.5 hover:from-emerald-800 hover:to-teal-800"
        >
          Start Onboarding
          <ArrowRight
            className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </Link>
        <Link
          href="/services"
          className="rounded-xl border border-slate-200 bg-white/90 px-6 py-3 text-sm font-semibold text-slate-800 shadow-sm backdrop-blur-sm transition duration-200 hover:-translate-y-0.5 hover:border-emerald-300 hover:text-emerald-800"
        >
          Explore Services
        </Link>
      </PageHero>

      {/* Optional Hero Media Frame */}
      {page?.heroMediaUrl && (
        <section className="w-full bg-white pt-10 sm:pt-14">
          <div className="mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8">
            <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white/90 p-2 shadow-2xl shadow-slate-900/10">
              <img
                src={page.heroMediaUrl}
                alt={page.title || fallbackTitle}
                className="max-h-[460px] w-full rounded-2xl object-cover"
              />
            </div>
          </div>
        </section>
      )}

      {/* CMS Content Sections */}
      <section className="w-full bg-gradient-to-b from-white to-slate-50/70 py-14 sm:py-20">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
          {sections.length === 0 ? (
            <div className="mx-auto max-w-lg rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-10 text-center">
              <Layers
                className="mx-auto h-10 w-10 text-slate-400"
                aria-hidden="true"
              />
              <h2 className="mt-4 text-lg font-bold text-slate-900">
                Content coming soon
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Add sections for this page in the Admin CMS panel to display
                them here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {sections.map((sec, idx) => {
                const isTrailingOdd = isOddCount && idx === sections.length - 1;
                const badgeNum = String(idx + 1).padStart(2, '0');

                return (
                  <article
                    key={sec._id || idx}
                    className={`group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-xl hover:shadow-emerald-900/5 ${
                      isTrailingOdd ? 'md:col-span-2' : ''
                    }`}
                  >
                    <div className="h-1 w-full bg-gradient-to-r from-emerald-500/80 via-teal-500/70 to-emerald-400/50 transition group-hover:from-emerald-600 group-hover:to-teal-600" />

                    <div className="flex min-w-0 flex-1 flex-col p-6 sm:p-8">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-50 to-teal-100 text-xs font-extrabold text-emerald-800 ring-1 ring-emerald-200/80 transition group-hover:from-emerald-600 group-hover:to-teal-600 group-hover:text-white group-hover:ring-transparent">
                          {badgeNum}
                        </span>
                        <h2 className="min-w-0 break-words text-xl font-bold leading-snug text-slate-900">
                          {sec.heading}
                        </h2>
                      </div>

                      <p className="mt-4 break-words whitespace-pre-line text-sm sm:text-[15px] leading-relaxed text-slate-600">
                        {sec.body}
                      </p>

                      {sec.imageUrl && (
                        <div className="mt-6 overflow-hidden rounded-xl border border-slate-100 bg-slate-50">
                          <img
                            src={sec.imageUrl}
                            alt={sec.heading}
                            className="h-auto max-h-80 w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                          />
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Closing Dark Contrast Strip */}
          <div className="relative mt-16 overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 px-6 py-12 text-center text-white shadow-xl sm:px-10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-20 right-0 h-64 w-64 rounded-full bg-emerald-500/15 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  'radial-gradient(rgba(167, 243, 208, 0.35) 1px, transparent 1px)',
                backgroundSize: '28px 28px',
              }}
            />
            <div className="relative mx-auto max-w-2xl">
              <h2 className="text-[clamp(1.4rem,3vw,2rem)] font-bold tracking-tight">
                Have questions for our team?
              </h2>
              <p className="mt-2.5 text-sm sm:text-base text-slate-300">
                Reach out to NutriKitchen &middot; Ricoz Innovation (FIRSTRICOZ PRIVATE LIMITED) for onboarding
                guidance, compliance setup or partnership enquiries.
              </p>
              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
                >
                  Contact Us
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/login"
                  className="rounded-xl border border-white/20 bg-white/5 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  Staff Login
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
