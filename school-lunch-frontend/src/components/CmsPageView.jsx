import PublicShell from './PublicShell';

export default function CmsPageView({ page, fallbackTitle }) {
  const sections = [...(page?.sections || [])].sort((a, b) => (a.order || 0) - (b.order || 0));

  return (
    <PublicShell>
      <section className="bg-emerald-50 border-b border-emerald-100 py-16 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-3xl md:text-5xl font-bold text-slate-900">
            {page?.heroHeading || fallbackTitle}
          </h1>
          {page?.heroSubheading && (
            <p className="mt-4 text-lg text-slate-600 max-w-2xl mx-auto">{page.heroSubheading}</p>
          )}
          {page?.heroMediaUrl && (
            <img
              src={page.heroMediaUrl}
              alt={page.title || fallbackTitle}
              className="mt-8 rounded-2xl shadow-sm mx-auto max-h-96 object-cover w-full"
            />
          )}
        </div>
      </section>

      <section className="max-w-4xl mx-auto px-4 py-14 space-y-10">
        {sections.map((sec, idx) => (
          <div key={sec._id || idx} className="space-y-3 border-b border-slate-100 pb-8 last:border-0">
            <h2 className="text-2xl font-semibold text-slate-900">{sec.heading}</h2>
            <p className="text-slate-700 leading-relaxed whitespace-pre-line">{sec.body}</p>
            {sec.imageUrl && (
              <img src={sec.imageUrl} alt={sec.heading} className="rounded-xl mt-4 max-h-80 object-cover" />
            )}
          </div>
        ))}
      </section>
    </PublicShell>
  );
}
