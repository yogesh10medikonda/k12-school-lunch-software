import Link from 'next/link';
import { ArrowRight, BookOpen } from 'lucide-react';
import PublicShell from '@/components/PublicShell';
import PageHero from '@/components/PageHero';
import { cmsGet } from '@/lib/cmsApi';

export const dynamic = 'force-dynamic';

export default async function BlogPage() {
  const posts = (await cmsGet('/blogs')) || [];

  return (
    <PublicShell>
      <PageHero
        badge="Knowledge Hub"
        title={
          <>
            Blog &amp;{' '}
            <span className="bg-gradient-to-r from-emerald-700 via-teal-600 to-emerald-600 bg-clip-text text-transparent">
              Insights
            </span>
          </>
        }
        subtitle="Practical notes on school nutrition compliance, waste reduction, menu planning and kitchen inventory."
      />

      <section className="w-full bg-white py-16 sm:py-20">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
          {posts.length === 0 ? (
            <div className="mx-auto max-w-lg rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-10 text-center">
              <BookOpen
                className="mx-auto h-10 w-10 text-slate-400"
                aria-hidden="true"
              />
              <h2 className="mt-4 text-lg font-bold text-slate-900">
                No articles published yet
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                New guides and product updates from our team will appear here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {posts.map((post) => (
                <Link
                  key={post._id}
                  href={`/blog/${post.slug}`}
                  className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-xl hover:shadow-emerald-900/5"
                >
                  <div className="h-1.5 w-full bg-gradient-to-r from-emerald-500/80 via-teal-500/80 to-emerald-400/60 transition group-hover:from-emerald-600 group-hover:to-teal-600" />
                  <div className="flex min-w-0 flex-1 flex-col p-6 sm:p-7">
                    {post.category && (
                      <span className="inline-flex w-fit rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-700 ring-1 ring-emerald-200/80">
                        {post.category}
                      </span>
                    )}
                    <h2 className="mt-4 break-words text-xl font-bold leading-snug text-slate-900 transition group-hover:text-emerald-800">
                      {post.title}
                    </h2>
                    <p className="mt-2.5 break-words text-sm leading-relaxed text-slate-600">
                      {post.excerpt}
                    </p>
                    <div className="mt-auto pt-6">
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
                        Read article
                        <ArrowRight
                          className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                          aria-hidden="true"
                        />
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </PublicShell>
  );
}
