export default function PageHero({
  badge,
  title,
  subtitle,
  align = 'left',
  children,
}) {
  const isCenter = align === 'center';

  return (
    <section className="w-full border-b border-stone-200 bg-stone-50">
      <div
        className={`mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 ${
          isCenter ? 'text-center' : 'text-left'
        }`}
      >
        {badge && (
          <p className="break-words text-xs font-semibold uppercase tracking-[0.14em] text-emerald-900">
            {badge}
          </p>
        )}

        <h1
          className={`mt-3 font-[family-name:var(--font-fraunces)] text-[clamp(1.9rem,4vw,3rem)] font-semibold leading-[1.1] tracking-tight text-stone-900 break-words ${
            isCenter ? 'mx-auto max-w-4xl' : 'max-w-4xl'
          }`}
        >
          {title}
        </h1>

        {subtitle && (
          <p
            className={`mt-4 text-base leading-relaxed text-stone-600 sm:text-lg break-words ${
              isCenter ? 'mx-auto max-w-2xl' : 'max-w-2xl'
            }`}
          >
            {subtitle}
          </p>
        )}

        {children && (
          <div
            className={`mt-7 flex flex-wrap gap-3 ${
              isCenter ? 'justify-center' : 'justify-start'
            }`}
          >
            {children}
          </div>
        )}
      </div>
    </section>
  );
}