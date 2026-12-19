// src/app/blog/page.jsx
import Link from 'next/link';
import PublicShell from '@/components/PublicShell';
import { cmsGet } from '@/lib/cmsApi';

export const dynamic = 'force-dynamic';

export default async function BlogPage() {
  const posts = (await cmsGet('/blogs')) || [];

  return (
    <PublicShell>
      <div className="max-w-5xl mx-auto px-4 py-14">
        <h1 className="text-3xl font-bold">Blog & Insights</h1>
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {posts.map((post) => (
            <Link
              key={post._id}
              href={`/blog/${post.slug}`}
              className="rounded-xl border border-slate-200 p-6 hover:border-emerald-500 transition block"
            >
              <p className="text-xs font-medium uppercase text-emerald-700">{post.category}</p>
              <h2 className="mt-1 text-xl font-semibold">{post.title}</h2>
              <p className="mt-2 text-sm text-slate-600">{post.excerpt}</p>
            </Link>
          ))}
        </div>
      </div>
    </PublicShell>
  );
}
