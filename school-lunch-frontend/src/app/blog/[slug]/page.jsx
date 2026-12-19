// src/app/blog/[slug]/page.jsx
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Clock,
  FileQuestion,
  Leaf,
  User,
} from 'lucide-react';
import PublicShell from '@/components/PublicShell';
import { cmsGet } from '@/lib/cmsApi';

export const dynamic = 'force-dynamic';

function formatDate(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function estimateReadTime(content) {
  if (!content || typeof content !== 'string') return null;
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  if (!words) return null;
  return `${Math.max(1, Math.round(words / 200))} min read`;
}

export default async function BlogDetailPage({ params }) {
  const { slug } = await params;
  const post = await cmsGet(`/blogs/${slug}`);

  if (!post) {
    return (
      <PublicShell>
        <section className="relative w-full overflow-x-clip bg-gradient-to-b from-emerald-50/80 via-[#f4f8f6] to-white px-4 py-20 sm:px-6 sm:py-28">
          <div className="mx-auto max-w-lg rounded-3xl border border-slate-200/90 bg-white/95 p-8 text-center shadow-xl shadow-slate-900/5 backdrop-blur-sm sm:p-10">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80">
              <FileQuestion className="h-7 w-7" aria-hidden="true" />
            </div>
            <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-slate-900">
              Article not found
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              This blog post may have been moved, unpublished, or the link might
              be incorrect.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link
                href="/blog"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-emerald-700/15 transition hover:from-emerald-800 hover:to-teal-800"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to Blog
              </Link>
              <Link
                href="/"
                className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-emerald-300 hover:text-emerald-800"
              >
                Go Home
              </Link>
            </div>
          </div>
        </section>
      </PublicShell>
    );
  }

  const publishedDate = formatDate(post.publishedAt || post.createdAt);
  const readTime = estimateReadTime(post.content);

  return (
    <PublicShell>
      {/* Ambient Editorial Header */}
      <section className="relative w-full overflow-x-clip border-b border-slate-200/70 bg-gradient-to-b from-emerald-50/90 via-[#f4f8f6] to-white pb-12 pt-10 sm:pb-16 sm:pt-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
        >
          <div className="absolute -top-28 left-1/2 h-[360px] w-[min(92vw,760px)] -translate-x-1/2 rounded-full bg-gradient-to-r from-emerald-300/35 via-teal-200/30 to-emerald-200/25 blur-3xl" />
          <div
            className="absolute inset-0"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(15, 23, 42, 0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(15, 23, 42, 0.04) 1px, transparent 1px)',
              backgroundSize: '36px 36px',
              maskImage:
                'radial-gradient(ellipse 85% 75% at 50% 30%, #000 35%, transparent 100%)',
              WebkitMaskImage:
                'radial-gradient(ellipse 85% 75% at 50% 30%, #000 35%, transparent 100%)',
            }}
          />
          <div className="absolute -bottom-16 -right-12 rotate-[-18deg] text-emerald-900/[0.04]">
            <Leaf className="h-80 w-80" strokeWidth={1.1} />
          </div>
        </div>

        <div className="relative z-10 mx-auto w-full max-w-4xl px-4 sm:px-6 lg:px-8">
          <Link
            href="/blog"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white/85 px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm backdrop-blur-sm transition hover:border-emerald-300 hover:text-emerald-800"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Back to Blog</span>
          </Link>

          <div className="mt-7 flex flex-wrap items-center gap-2.5">
            {post.category && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/90 bg-emerald-50/90 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                <BookOpen className="h-3 w-3 shrink-0" aria-hidden="true" />
                {post.category}
              </span>
            )}
            {readTime && (
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white/90 px-3 py-1 text-[11px] font-medium text-slate-600">
                <Clock className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
                {readTime}
              </span>
            )}
          </div>

          <h1 className="mt-4 min-w-0 break-words text-[clamp(1.75rem,4vw,2.75rem)] font-extrabold leading-tight tracking-tight text-slate-950">
            {post.title}
          </h1>

          {post.excerpt && (
            <p className="mt-4 max-w-3xl break-words text-base leading-relaxed text-slate-600 sm:text-lg">
              {post.excerpt}
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-200/70 pt-5 text-xs font-medium text-slate-600 sm:text-sm">
            <span className="inline-flex items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-600 to-teal-600 text-white shadow-sm">
                <User className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span className="break-words text-slate-800">
                {post.author || 'NutriKitchen Team'}
              </span>
            </span>

            {publishedDate && (
              <span className="inline-flex items-center gap-1.5 text-slate-500">
                <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <time dateTime={post.publishedAt || post.createdAt}>
                  {publishedDate}
                </time>
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Article Body */}
      <section className="w-full bg-gradient-to-b from-white to-slate-50/70 py-10 sm:py-14">
        <article className="mx-auto w-full max-w-4xl px-4 sm:px-6 lg:px-8">
          {post.coverImageUrl && (
            <div className="mb-10 overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-2 shadow-xl shadow-slate-900/10">
              <img
                src={post.coverImageUrl}
                alt={post.title}
                className="max-h-[480px] w-full rounded-2xl object-cover"
              />
            </div>
          )}

          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-10">
            <div className="mx-auto max-w-3xl break-words whitespace-pre-line text-[15px] leading-[1.8] text-slate-700 sm:text-base">
              {post.content}
            </div>
          </div>

          {/* Closing Dark Contrast Strip */}
          <div className="relative mt-14 overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 px-6 py-11 text-center text-white shadow-xl sm:px-10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-20 right-0 h-60 w-60 rounded-full bg-emerald-500/15 blur-3xl"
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
              <h2 className="text-[clamp(1.35rem,3vw,1.9rem)] font-bold tracking-tight">
                Ready to modernise your school lunch programme?
              </h2>
              <p className="mt-2 text-sm text-slate-300 sm:text-base">
                Explore more insights from NutriKitchen or register your campus
                in minutes.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link
                  href="/onboarding"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
                >
                  Start Onboarding
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/blog"
                  className="rounded-xl border border-white/20 bg-white/5 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  More Articles
                </Link>
              </div>
            </div>
          </div>
        </article>
      </section>
    </PublicShell>
  );
}
