import type { CSSProperties } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  CalendarDays,
  ChartColumn,
  ChevronDown,
  Mail,
  Package,
  ShieldCheck,
  Trash,
  Truck,
} from 'lucide-react';
import PublicShell from '@/components/PublicShell';

export const metadata: Metadata = {
  title: {
    absolute: 'NutriKitchen | School lunch planning, stock, and waste logs',
  },
  description:
    'Plan K-12 school lunches, track allergen flags, watch stock and expiry dates, and record daily waste in one place.',
  alternates: {
    canonical: '/',
  },
};

// 5 sweeping light trails — Brisk (1.5x) timing
const TRAILS = [
  { top: '16%', width: 190, duration: '4.8s', delay: '-0.8s' },
  { top: '34%', width: 150, duration: '5.9s', delay: '-3.1s' },
  { top: '54%', width: 220, duration: '5.2s', delay: '-1.9s' },
  { top: '71%', width: 140, duration: '6.6s', delay: '-4.2s' },
  { top: '86%', width: 175, duration: '5.6s', delay: '-2.4s' },
] as const;

// 36 deterministic mint embers — zero hydration mismatch
const EMBERS = [
  { left: '4%', bottom: '4%', size: 2, duration: '6.8s', delay: '-0.6s', opacity: 0.55, drift: 14 },
  { left: '8%', bottom: '18%', size: 3, duration: '8.2s', delay: '-3.4s', opacity: 0.45, drift: -10 },
  { left: '12%', bottom: '8%', size: 2, duration: '7.4s', delay: '-5.1s', opacity: 0.6, drift: 18 },
  { left: '15%', bottom: '26%', size: 2, duration: '6.2s', delay: '-1.8s', opacity: 0.4, drift: -8 },
  { left: '19%', bottom: '6%', size: 3, duration: '9.1s', delay: '-4.5s', opacity: 0.5, drift: 12 },
  { left: '22%', bottom: '14%', size: 2, duration: '6.9s', delay: '-2.2s', opacity: 0.48, drift: -16 },
  { left: '26%', bottom: '10%', size: 2, duration: '7.8s', delay: '-6.0s', opacity: 0.55, drift: 10 },
  { left: '29%', bottom: '22%', size: 3, duration: '8.6s', delay: '-1.1s', opacity: 0.38, drift: 16 },
  { left: '33%', bottom: '3%', size: 2, duration: '6.5s', delay: '-3.8s', opacity: 0.52, drift: -12 },
  { left: '36%', bottom: '16%', size: 2, duration: '7.2s', delay: '-0.3s', opacity: 0.46, drift: 14 },
  { left: '39%', bottom: '9%', size: 2, duration: '9.4s', delay: '-5.6s', opacity: 0.42, drift: -14 },
  { left: '42%', bottom: '24%', size: 3, duration: '6.4s', delay: '-2.7s', opacity: 0.56, drift: 8 },
  { left: '46%', bottom: '7%', size: 2, duration: '7.9s', delay: '-4.9s', opacity: 0.5, drift: -10 },
  { left: '49%', bottom: '19%', size: 2, duration: '8.3s', delay: '-1.5s', opacity: 0.44, drift: 18 },
  { left: '52%', bottom: '5%', size: 3, duration: '7.1s', delay: '-3.2s', opacity: 0.58, drift: -16 },
  { left: '55%', bottom: '28%', size: 2, duration: '6.3s', delay: '-5.8s', opacity: 0.42, drift: 12 },
  { left: '58%', bottom: '12%', size: 2, duration: '8.8s', delay: '-0.9s', opacity: 0.5, drift: -8 },
  { left: '61%', bottom: '21%', size: 2, duration: '7.5s', delay: '-4.1s', opacity: 0.46, drift: 15 },
  { left: '64%', bottom: '6%', size: 3, duration: '9.2s', delay: '-2.0s', opacity: 0.54, drift: -14 },
  { left: '67%', bottom: '17%', size: 2, duration: '6.7s', delay: '-6.2s', opacity: 0.48, drift: 11 },
  { left: '70%', bottom: '8%', size: 2, duration: '8.0s', delay: '-1.3s', opacity: 0.55, drift: -12 },
  { left: '73%', bottom: '25%', size: 3, duration: '7.3s', delay: '-3.9s', opacity: 0.4, drift: 16 },
  { left: '76%', bottom: '11%', size: 2, duration: '6.1s', delay: '-5.3s', opacity: 0.52, drift: -10 },
  { left: '79%', bottom: '15%', size: 2, duration: '8.5s', delay: '-2.5s', opacity: 0.46, drift: 14 },
  { left: '82%', bottom: '4%', size: 3, duration: '7.6s', delay: '-0.7s', opacity: 0.6, drift: -16 },
  { left: '85%', bottom: '20%', size: 2, duration: '9.0s', delay: '-4.7s', opacity: 0.44, drift: 12 },
  { left: '88%', bottom: '9%', size: 2, duration: '6.6s', delay: '-1.6s', opacity: 0.5, drift: -9 },
  { left: '91%', bottom: '27%', size: 2, duration: '7.7s', delay: '-5.4s', opacity: 0.42, drift: 13 },
  { left: '94%', bottom: '7%', size: 3, duration: '8.1s', delay: '-3.0s', opacity: 0.56, drift: -14 },
  { left: '96%', bottom: '16%', size: 2, duration: '6.9s', delay: '-2.1s', opacity: 0.45, drift: 10 },
  { left: '10%', bottom: '32%', size: 2, duration: '8.7s', delay: '-4.3s', opacity: 0.36, drift: 14 },
  { left: '24%', bottom: '36%', size: 2, duration: '7.0s', delay: '-0.4s', opacity: 0.38, drift: -12 },
  { left: '44%', bottom: '34%', size: 2, duration: '9.5s', delay: '-2.9s', opacity: 0.4, drift: 10 },
  { left: '62%', bottom: '33%', size: 2, duration: '6.4s', delay: '-5.0s', opacity: 0.38, drift: -14 },
  { left: '78%', bottom: '38%', size: 2, duration: '8.4s', delay: '-1.9s', opacity: 0.35, drift: 12 },
  { left: '90%', bottom: '35%', size: 2, duration: '7.4s', delay: '-4.8s', opacity: 0.38, drift: -10 },
] as const;

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Set up school & roles',
    desc: 'Create grade groups, allergy notes, and staff logins for admins, nutritionists, and kitchen teams.',
  },
  {
    num: '02',
    title: 'Plan weekly menus',
    desc: 'Link meals to ingredient lists and check school nutrition targets before locking the week.',
  },
  {
    num: '03',
    title: 'Track stock & expiry',
    desc: 'Spot short ingredients and near-expiry batches ahead of morning prep.',
  },
  {
    num: '04',
    title: 'Order & log waste',
    desc: 'Raise vendor POs for shortages and record prepared, served, and wasted trays.',
  },
] as const;

const RECENT_CHANGES = [
  'Aligned routes across menus, inventory, vendors, POs, waste logs, and admin reports.',
  'Added school-scoped auth headers to AI inventory and waste-prevention calls.',
  'Moved landing page to Jet Matte Obsidian theme with lighter copy.',
] as const;

const FAQS = [
  {
    q: 'Who is NutriKitchen built for?',
    a: 'School admins, nutritionists, kitchen staff, and inventory managers—each seeing only their role modules.',
  },
  {
    q: 'Can each school set its own nutrition rules?',
    a: 'Yes. Guidelines are configured per school and grade group, not hard-coded to one board.',
  },
  {
    q: 'How is student allergy data handled?',
    a: 'The demo uses sample data only. Avoid entering real student records until final security sign-off.',
  },
  {
    q: 'How can I test without an account?',
    a: 'Open the live demo from the top of this page, or email care@nutrikitchen.cv for a sandbox.',
  },
] as const;

export default function LandingPage() {
  return (
    <PublicShell theme="dark">
      <div className="nk-obs-root">
        {/* Hero — Jet Matte + Obsidian Mix (1 + 6) + Split preview */}
        <section className="relative overflow-hidden">
          <div aria-hidden="true" className="nk-obs-orb nk-obs-orb-a" />
          <div aria-hidden="true" className="nk-obs-orb nk-obs-orb-b" />
          <div aria-hidden="true" className="nk-obs-grid pointer-events-none absolute inset-0" />
          <div aria-hidden="true" className="nk-obs-grain pointer-events-none absolute inset-0" />
          <div aria-hidden="true" className="nk-obs-vignette pointer-events-none absolute inset-0" />

          {/* Sweeping light trails (Preset 1) */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            {TRAILS.map((trail) => (
              <span
                key={trail.top}
                className="nk-obs-trail"
                style={{
                  top: trail.top,
                  width: `${trail.width}px`,
                  animationDuration: trail.duration,
                  animationDelay: trail.delay,
                }}
              />
            ))}
          </div>

          {/* Rising mint embers (Preset 6) */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            {EMBERS.map((ember, idx) => (
              <span
                key={idx}
                className="nk-obs-ember"
                style={
                  {
                    left: ember.left,
                    bottom: ember.bottom,
                    width: `${ember.size}px`,
                    height: `${ember.size}px`,
                    animationDuration: ember.duration,
                    animationDelay: ember.delay,
                    '--nk-ember-alpha': ember.opacity,
                    '--nk-ember-drift': `${ember.drift}px`,
                  } as CSSProperties
                }
              />
            ))}
          </div>

          <div className="relative z-10 mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:gap-12">
            {/* Left column — tight copy + mint accent word */}
            <div className="lg:col-span-6">
              <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-300">
                <span className="h-1.5 w-1.5 rounded-full bg-[#5ce6a5]" aria-hidden="true" />
                NutriKitchen &middot; Early Preview
              </p>

              <h1 className="mt-5 font-[family-name:var(--font-fraunces)] text-4xl font-semibold leading-[1.06] tracking-tight text-stone-100 sm:text-5xl lg:text-[3.35rem]">
                School lunches, stock, and{' '}
                <span className="text-[#5ce6a5]">waste logs</span> in one place.
              </h1>

              <p className="mt-4 max-w-lg text-base leading-relaxed text-stone-400">
                Menus, allergy flags, vendor POs, and daily leftovers—without juggling four
                separate spreadsheets before service.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/demo"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#5ce6a5] px-5 py-2.5 text-sm font-semibold text-[#050806] transition hover:bg-[#7ef0b9]"
                >
                  Try live demo
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/onboarding"
                  className="inline-flex items-center rounded-lg border border-white/15 bg-white/[0.03] px-5 py-2.5 text-sm font-semibold text-stone-100 transition hover:border-[#5ce6a5]/50 hover:text-[#5ce6a5]"
                >
                  Set up school
                </Link>
                <Link
                  href="/login"
                  className="px-2 py-2.5 text-sm font-medium text-stone-400 underline decoration-white/20 underline-offset-4 transition hover:text-stone-100 hover:decoration-[#5ce6a5]"
                >
                  Staff login
                </Link>
              </div>

              <p className="mt-6 text-xs text-stone-500">
                Sample school data &middot; 4 role views &middot; No account needed
              </p>
            </div>

            {/* Right column — Split layout: live dashboard screenshot + prep snapshot slot */}
            <div className="space-y-3.5 lg:col-span-6">
              <div className="overflow-hidden rounded-xl border border-white/[0.12] bg-[#0d0d0e] shadow-2xl shadow-black/60">
                <img
                  src="/dashboard-preview.png"
                  alt="NutriKitchen daily lunch operations dashboard"
                  className="block h-auto w-full border-b border-white/[0.08] object-cover object-top"
                />
                <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <span className="text-[11px] font-medium text-stone-400">
                    Live sample workspace
                  </span>
                  <Link
                    href="/demo"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5ce6a5] underline decoration-[#5ce6a5]/30 underline-offset-4 hover:decoration-[#5ce6a5]"
                  >
                    Open demo
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              {/* Split companion row — drop real kitchen photo into public/kitchen-prep.webp when ready */}
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div className="rounded-xl border border-white/[0.1] bg-[#0d0d0e]/95 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-400">
                      Prep sheet
                    </span>
                    <span className="rounded border border-[#5ce6a5]/25 bg-[#5ce6a5]/10 px-2 py-0.5 text-[10px] font-semibold text-[#5ce6a5]">
                      Sample
                    </span>
                  </div>
                  <p className="mt-2.5 text-sm font-semibold text-stone-100">
                    420 lunches scheduled
                  </p>
                  <p className="mt-1 text-xs text-stone-400">
                    18 allergen-flagged plates &middot; Grades 1&ndash;10
                  </p>
                </div>

                <div className="rounded-xl border border-white/[0.1] bg-[#0d0d0e]/95 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-400">
                      Stock &amp; waste
                    </span>
                    <span className="text-[11px] font-medium text-amber-300">
                      2 alerts
                    </span>
                  </div>
                  <p className="mt-2.5 text-sm font-semibold text-stone-100">
                    14 kg rice &middot; 3.2 kg waste
                  </p>
                  <p className="mt-1 text-xs text-stone-400">
                    Low oil reorder &middot; Paneer batch due Fri
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Horizontal glowing line 1 */}
        <div className="nk-obs-hline" aria-hidden="true">
          <span className="nk-obs-hline-beam" />
        </div>

        {/* Modules */}
        <section className="relative bg-[#070707] py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-xl">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#5ce6a5]">
                Modules
              </p>
              <h2 className="mt-2.5 font-[family-name:var(--font-fraunces)] text-3xl font-semibold tracking-tight text-stone-100 sm:text-4xl">
                Built for daily service
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-stone-400 sm:text-base">
                Six core workflows kitchen staff and admins actually check every morning.
              </p>
            </div>

            <div className="mt-9 grid grid-cols-1 gap-4 lg:grid-cols-12">
              <article className="rounded-xl border border-white/[0.08] bg-[#0d0d0e] p-6 transition hover:border-[#5ce6a5]/30 lg:col-span-7">
                <div className="flex items-center justify-between gap-2">
                  <CalendarDays className="h-5 w-5 text-[#5ce6a5]" strokeWidth={1.6} aria-hidden="true" />
                  <span className="text-xs text-stone-500">Planning</span>
                </div>
                <h3 className="mt-4 font-[family-name:var(--font-fraunces)] text-2xl font-semibold text-stone-100">
                  Menus &amp; nutrition rules
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-400">
                  Daily and weekly meal cycles linked to ingredients, checked against per-grade
                  nutrition targets.
                </p>
              </article>

              <article className="rounded-xl border border-white/[0.08] bg-[#0d0d0e] p-6 transition hover:border-[#5ce6a5]/30 lg:col-span-5">
                <div className="flex items-center justify-between gap-2">
                  <ShieldCheck className="h-5 w-5 text-[#5ce6a5]" strokeWidth={1.6} aria-hidden="true" />
                  <span className="text-xs text-stone-500">Safety</span>
                </div>
                <h3 className="mt-4 text-lg font-semibold text-stone-100">Allergen flags</h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-400">
                  Dietary notes tied to student groups behind role-checked staff access.
                </p>
              </article>

              <article className="rounded-xl border border-white/[0.08] bg-[#0d0d0e] p-6 transition hover:border-[#5ce6a5]/30 lg:col-span-4">
                <div className="flex items-center justify-between gap-2">
                  <Package className="h-5 w-5 text-[#5ce6a5]" strokeWidth={1.6} aria-hidden="true" />
                  <span className="text-xs text-stone-500">Stock</span>
                </div>
                <h3 className="mt-4 text-base font-semibold text-stone-100">
                  Low-stock &amp; expiry
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-400">
                  Catch shortages and expiring batches before service.
                </p>
              </article>

              <article className="rounded-xl border border-white/[0.08] bg-[#0d0d0e] p-6 transition hover:border-[#5ce6a5]/30 lg:col-span-4">
                <div className="flex items-center justify-between gap-2">
                  <Truck className="h-5 w-5 text-[#5ce6a5]" strokeWidth={1.6} aria-hidden="true" />
                  <span className="text-xs text-stone-500">Procurement</span>
                </div>
                <h3 className="mt-4 text-base font-semibold text-stone-100">Vendors &amp; POs</h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-400">
                  Supplier pricing and purchase orders in one list.
                </p>
              </article>

              <article className="rounded-xl border border-white/[0.08] bg-[#0d0d0e] p-6 transition hover:border-[#5ce6a5]/30 lg:col-span-4">
                <div className="flex items-center justify-between gap-2">
                  <Trash className="h-5 w-5 text-[#5ce6a5]" strokeWidth={1.6} aria-hidden="true" />
                  <span className="text-xs text-stone-500">Waste</span>
                </div>
                <h3 className="mt-4 text-base font-semibold text-stone-100">Food waste logs</h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-400">
                  Compare prepared, served, and leftover counts daily.
                </p>
              </article>

              <div className="flex flex-col justify-between gap-4 rounded-xl border border-white/[0.1] bg-[#0f0f11] p-6 sm:flex-row sm:items-center lg:col-span-12">
                <div className="flex items-start gap-3">
                  <ChartColumn
                    className="mt-0.5 h-5 w-5 shrink-0 text-[#5ce6a5]"
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                  <div>
                    <h3 className="text-base font-semibold text-stone-100">Admin summary view</h3>
                    <p className="mt-1 text-sm text-stone-400">
                      Menus, stock, and waste logs rolled into one report.
                    </p>
                  </div>
                </div>
                <Link
                  href="/services"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.03] px-4 py-2 text-sm font-semibold text-stone-100 transition hover:border-[#5ce6a5]/50 hover:text-[#5ce6a5]"
                >
                  Explore modules
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Workflow */}
        <section
          id="how-it-works"
          className="border-t border-white/[0.07] bg-[#050506] py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-xl">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#5ce6a5]">
                Workflow
              </p>
              <h2 className="mt-2.5 font-[family-name:var(--font-fraunces)] text-3xl font-semibold tracking-tight text-stone-100 sm:text-4xl">
                Four steps from setup to service
              </h2>
            </div>

            <ol className="mt-9 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {WORKFLOW_STEPS.map((step) => (
                <li
                  key={step.num}
                  className="rounded-xl border border-white/[0.08] bg-[#0d0d0e] p-5"
                >
                  <span className="font-[family-name:var(--font-fraunces)] text-2xl font-semibold text-[#5ce6a5]">
                    {step.num}
                  </span>
                  <h3 className="mt-3 text-base font-semibold text-stone-100">{step.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-stone-400">{step.desc}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* About & Recent changes */}
        <section className="border-t border-white/[0.07] bg-[#070707] py-16 sm:py-20">
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#5ce6a5]">
                About
              </p>
              <h2 className="mt-2.5 font-[family-name:var(--font-fraunces)] text-3xl font-semibold tracking-tight text-stone-100">
                Why NutriKitchen
              </h2>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-stone-400 sm:text-base">
                Allergies, weekly menus, vendor prices, and leftovers belong in one workspace, not
                four disconnected sheets. This is an active early build—feedback is welcome.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-3 text-sm">
                <a
                  href="mailto:care@nutrikitchen.cv"
                  className="inline-flex items-center gap-1.5 font-semibold text-[#5ce6a5] underline decoration-[#5ce6a5]/30 underline-offset-4 hover:decoration-[#5ce6a5]"
                >
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  care@nutrikitchen.cv
                </a>
                <span className="text-stone-600">&middot;</span>
                <span className="text-stone-400">Yogesh Medikonda &middot; v0.2</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-xl border border-white/[0.08] bg-[#0d0d0e] p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-stone-400">
                  Recent updates
                </p>
                <ul className="mt-3 divide-y divide-white/[0.06] text-sm">
                  {RECENT_CHANGES.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 py-2.5 first:pt-0 last:pb-0">
                      <span
                        className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#5ce6a5]"
                        aria-hidden="true"
                      />
                      <span className="leading-relaxed text-stone-300">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="border-t border-white/[0.07] bg-[#050506] py-16 sm:py-20">
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 sm:px-6 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#5ce6a5]">
                FAQ
              </p>
              <h2 className="mt-2.5 font-[family-name:var(--font-fraunces)] text-3xl font-semibold tracking-tight text-stone-100">
                Plain answers
              </h2>
            </div>

            <div className="space-y-3 lg:col-span-8">
              {FAQS.map((faq) => (
                <details
                  key={faq.q}
                  className="group rounded-xl border border-white/[0.08] bg-[#0d0d0e] open:border-[#5ce6a5]/35"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-3.5 text-left text-sm font-semibold text-stone-100 sm:text-base">
                    <span>{faq.q}</span>
                    <ChevronDown
                      className="h-4 w-4 shrink-0 text-stone-500 transition-transform duration-200 group-open:rotate-180 group-open:text-[#5ce6a5]"
                      aria-hidden="true"
                    />
                  </summary>
                  <div className="border-t border-white/[0.06] px-5 py-3.5 text-sm leading-relaxed text-stone-400">
                    {faq.a}
                  </div>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Horizontal glowing line 2 */}
        <div className="nk-obs-hline" aria-hidden="true">
          <span className="nk-obs-hline-beam nk-obs-hline-beam--slow" />
        </div>

        {/* Bottom CTA */}
        <section className="relative overflow-hidden bg-[#070707]">
          <div aria-hidden="true" className="nk-obs-grain pointer-events-none absolute inset-0" />
          <div className="relative z-10 mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-14 sm:flex-row sm:items-center sm:px-6">
            <div className="max-w-lg">
              <h2 className="font-[family-name:var(--font-fraunces)] text-2xl font-semibold tracking-tight text-stone-100 sm:text-3xl">
                Try the live demo or request a sandbox.
              </h2>
              <p className="mt-2 text-sm text-stone-400">
                Test every module in the browser, or share your school details to get started.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              <Link
                href="/demo"
                className="inline-flex items-center gap-2 rounded-lg bg-[#5ce6a5] px-5 py-2.5 text-sm font-semibold text-[#050806] transition hover:bg-[#7ef0b9]"
              >
                Try live demo
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/onboarding"
                className="inline-flex items-center rounded-lg border border-white/15 bg-white/[0.03] px-5 py-2.5 text-sm font-semibold text-stone-100 transition hover:border-[#5ce6a5]/50 hover:text-[#5ce6a5]"
              >
                Set up school
              </Link>
            </div>
          </div>
        </section>
      </div>
    </PublicShell>
  );
}