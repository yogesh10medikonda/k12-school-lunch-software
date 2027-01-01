import Link from 'next/link';
import { ArrowRight, Quote, Star } from 'lucide-react';
import PublicShell from '@/components/PublicShell';
import PageHero from '@/components/PageHero';
import { cmsGet } from '@/lib/cmsApi';

export const dynamic = 'force-dynamic';

export default async function TestimonialsPage() {
  const items = (await cmsGet('/testimonials')) || [];

  return (
    <PublicShell theme="dark">
      <PageHero
        badge="Voices from Kitchens"
        title={
          <>
            Testimonials &amp;{' '}
            <span className="text-[#5ce6a5]">
              Reviews
            </span>
          </>
        }
        subtitle="Feedback from administrators, nutritionists and food-service teams using NutriKitchen."
      />

      <section className="w-full bg-transparent py-16 sm:py-20">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
          {items.length === 0 ? (
            <div className="mx-auto max-w-lg rounded-xl border border-dashed border-white/15 bg-[#0d0d0e]/78 p-10 text-center backdrop-blur-sm">
              <Quote
                className="mx-auto h-10 w-10 text-[#5ce6a5]/60"
                aria-hidden="true"
              />
              <h2 className="mt-4 text-lg font-bold text-stone-100">
                No reviews published yet
              </h2>
              <p className="mt-1.5 text-sm text-stone-400">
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
                    className="relative flex min-w-0 flex-col rounded-xl border border-white/[0.09] bg-[#0d0d0e]/80 p-6 shadow-xl shadow-black/45 backdrop-blur-sm transition duration-200 hover:border-[#5ce6a5]/40 sm:p-7"
                  >
                    <Quote
                      className="pointer-events-none absolute right-6 top-6 h-8 w-8 text-[#5ce6a5]/15"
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
                              : 'fill-white/[0.06] text-white/15'
                          }`}
                          aria-hidden="true"
                        />
                      ))}
                    </div>

                    <blockquote className="relative mt-4 break-words text-base leading-relaxed text-stone-300">
                      &ldquo;{t.quote}&rdquo;
                    </blockquote>

                    <div className="mt-auto flex items-center gap-3 pt-6">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#5ce6a5]/40 bg-[#0d1411] text-sm font-bold text-[#5ce6a5] shadow-sm">
                        {initial}
                      </div>
                      <div className="min-w-0">
                        <p className="break-words text-sm font-bold text-stone-100">
                          {t.authorName}
                        </p>
                        <p className="break-words text-xs text-stone-400">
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
              className="group inline-flex items-center gap-2 rounded-xl bg-[#5ce6a5] px-6 py-3.5 text-sm font-semibold text-[#050806] shadow-sm transition hover:bg-[#7ef0b9]"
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