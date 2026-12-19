// src/app/blog/[slug]/page.jsx
import Link from 'next/link';
import PublicShell from '@/components/PublicShell';
import { cmsGet } from '@/lib/cmsApi';

export const dynamic = 'force-dynamic';

export default async function BlogDetailPage({ params }) {
  const { slug } = await params;
  const post = await cmsGet(`/blogs/${slug}`);

  return (
    <PublicShell>
      <article className="max-w-3xl mx-auto px-4 py-14">
        <Link href="/blog" className="text-sm text-emerald-700 hover:underline">← Back to Blog</Link>
        {!post ? (
          <p className="mt-8 text-slate-600">Article not found.</p>
        ) : (
          <>
            <p className="mt-6 text-xs font-medium uppercase text-emerald-700">{post.category}</p>
            <h1 className="mt-2 text-3xl font-bold">{post.title}</h1>
            <p className="mt-2 text-sm text-slate-500">By {post.author || 'NutriKitchen Team'}</p>
            {post.coverImageUrl && (
              <img src={post.coverImageUrl} alt={post.title} className="mt-6 rounded-xl w-full max-h-96 object-cover" />
            )}
            <div className="mt-8 text-slate-700 leading-relaxed whitespace-pre-line">{post.content}</div>
          </>
        )}
      </article>
    </PublicShell>
  );
}
