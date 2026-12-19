import Link from 'next/link';
import PublicShell from './PublicShell';

export default function CmsPageView({ page, fallbackTitle }) {
  const sections = [...(page?.sections || [])].sort(
    (a, b) => (a.order || 0) - (b.order || 0)
  );

  return (
    <PublicShell>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 text-white py-20 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto text-center relative z-10">
          <span className="inline-flex items-center rounded-full bg-emerald-500/15 border border-emerald-400/30 px-3.5 py-1 text-xs font-medium text-emerald-300 mb-5">
            NutriKitchen · K-12 School Lunch Platform
          </span>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-tight">
            {page?.heroHeading || fallbackTitle}
          </h1>
          {page?.heroSubheading && (
            <p className="mt-5 text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed">
              {page.heroSubheading}
            </p>
          )}
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href="/onboarding"
              className="rounded-xl bg-emerald-500 px-6 py-3 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition shadow-lg shadow-emerald-500/20"
            >
              Start Onboarding
            </Link>
            <Link
              href="/services"
              className="rounded-xl border border-white/20 bg-white/5 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10 transition"
            >
              Explore Services
            </Link>
          </div>
          {page?.heroMediaUrl && (
            <img
              src={page.heroMediaUrl}
              alt={page.title || fallbackTitle}
              className="mt-12 rounded-2xl border border-white/10 shadow-2xl mx-auto max-h-[420px] object-cover w-full"
            />
          )}
        </div>
      </section>

      {/* Sections */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-16 grid gap-6 md:grid-cols-2">
        {sections.map((sec, idx) => (
          <div
            key={sec._id || idx}
            className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm hover:shadow-md hover:border-emerald-200 transition"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold mb-4">
              0{idx + 1}
            </span>
            <h2 className="text-xl font-bold text-slate-900">{sec.heading}</h2>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed whitespace-pre-line">
              {sec.body}
            </p>
            {sec.imageUrl && (
              <img
                src={sec.imageUrl}
                alt={sec.heading}
                className="rounded-xl mt-5 max-h-64 w-full object-cover"
              />
            )}
          </div>
        ))}
      </section>
    </PublicShell>
  );
}
