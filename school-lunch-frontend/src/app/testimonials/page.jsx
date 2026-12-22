import Link from 'next/link';
import { ArrowRight, Quote, Star } from 'lucide-react';
import PublicShell from '@/components/PublicShell';
import PageHero from '@/components/PageHero';
import { cmsGet } from '@/lib/cmsApi';

export const dynamic = 'force-dynamic';

export default async function TestimonialsPage() {
  const items = (await cmsGet('/testimonials')) || [];

  return (
    <PublicShell>
      <PageHero
        badge="Voices from Kitchens"
        title={
          <>
            Testimonials &amp;{' '}
            <span className="text-emerald-900">
              Reviews
            </span>
          </>
        }
        subtitle="Feedback from administrators, nutritionists and food-service teams using NutriKitchen."
      />

      <section className="w-full bg-stone-50 py-16 sm:py-20">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
          {items.length === 0 ? (
            <div className="mx-auto max-w-lg rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-10 text-center">
              <Quote
                className="mx-auto h-10 w-10 text-slate-400"
                aria-hidden="true"
              />
              <h2 className="mt-4 text-lg font-bold text-slate-900">
                No reviews published yet
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Testimonials added in the admin CMS panel will display here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {items.map((t) => {
                const rating = Math.min(5, Math.max(0, Math.round(t.rating || 5)));
                const initial = (t.authorName || 'N').trim().charAt(0).toUpperCase();

                return (
                  <article
                    key={t._id}
                    className="relative flex min-w-0 flex-col rounded-2xl border border-slate-200/90 bg-white p-6 sm:p-7 shadow-sm transition duration-200  hover:border-emerald-300 hover:shadow-sm hover:shadow-emerald-900/5"
                  >
                    <Quote
                      className="pointer-events-none absolute right-6 top-6 h-8 w-8 text-emerald-100"
                      aria-hidden="true"
                    />

                    <div
                      className="flex items-center gap-1"
                      aria-label={`Rated ${rating} out of 5 stars`}
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`h-4 w-4 ${
                            n <= rating
                              ? 'fill-amber-400 text-amber-400'
                              : 'fill-slate-100 text-slate-200'
                          }`}
                          aria-hidden="true"
                        />
                      ))}
                    </div>

                    <blockquote className="relative mt-4 break-words text-base leading-relaxed text-slate-700">
                      &ldquo;{t.quote}&rdquo;
                    </blockquote>

                    <div className="mt-auto flex items-center gap-3 pt-6">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-900 text-sm font-bold text-white shadow-sm">
                        {initial}
                      </div>
                      <div className="min-w-0">
                        <p className="break-words text-sm font-bold text-slate-900">
                          {t.authorName}
                        </p>
                        <p className="break-words text-xs text-slate-500">
                          {t.role}
                          {t.organization ? `, ${t.organization}` : ''}
                        </p>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <div className="mt-16 text-center">
            <Link
              href="/onboarding"
              className="group inline-flex items-center gap-2 rounded-xl bg-emerald-900 px-6 py-3.5 text-sm font-semibold text-white shadow-sm  transition  hover:bg-emerald-950"
            >
              Set up your school
              <ArrowRight
                className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
