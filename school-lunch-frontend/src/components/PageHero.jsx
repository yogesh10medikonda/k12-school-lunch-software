import { Sparkles } from 'lucide-react';

export default function PageHero({
  badge,
  title,
  subtitle,
  align = 'center',
  children,
}) {
  const isCenter = align === 'center';

  return (
    <section className="relative w-full overflow-hidden border-b border-slate-200/70 bg-gradient-to-b from-emerald-50/90 via-white to-slate-50/60">
      {/* Ambient emerald & teal glow orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-1/2 h-[340px] w-[min(92vw,740px)] -translate-x-1/2 rounded-full bg-gradient-to-r from-emerald-300/35 via-teal-200/35 to-emerald-200/30 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-20 -right-20 h-60 w-60 rounded-full bg-teal-300/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-12 -left-20 h-56 w-56 rounded-full bg-emerald-300/20 blur-3xl"
      />

      {/* Subtle architectural grid overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(15, 23, 42, 0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(15, 23, 42, 0.045) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
          maskImage:
            'radial-gradient(ellipse 80% 75% at 50% 35%, #000 45%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 80% 75% at 50% 35%, #000 45%, transparent 100%)',
        }}
      />

      <div
        className={`relative mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 ${
          isCenter ? 'text-center' : 'text-left'
        }`}
      >
        {badge && (
          <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-emerald-200/90 bg-white/85 px-3.5 py-1.5 text-xs font-semibold text-emerald-800 shadow-sm backdrop-blur-sm">
            <Sparkles
              className="h-3.5 w-3.5 shrink-0 text-emerald-600"
              aria-hidden="true"
            />
            <span className="break-words">{badge}</span>
          </div>
        )}

        <h1
          className={`mt-4 text-[clamp(1.85rem,4.4vw,3.25rem)] font-extrabold leading-[1.12] tracking-tight text-slate-900 break-words ${
            isCenter ? 'mx-auto max-w-4xl' : 'max-w-4xl'
          }`}
        >
          {title}
        </h1>

        {subtitle && (
          <p
            className={`mt-4 text-base sm:text-lg leading-relaxed text-slate-600 break-words ${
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
