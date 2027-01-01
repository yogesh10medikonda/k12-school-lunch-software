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
  'Unified Jet Matte Obsidian background with stars and 2 animated horizontal lines across all pages.',
  'Aligned routes across menus, inventory, vendors, POs, waste logs, and admin reports.',
  'Added school-scoped auth headers to AI inventory and waste-prevention calls.',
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
      <div className="nk-obs-root bg-transparent">
        {/* Hero — bold recolored-N NutriKitchen + dark-framed preview card */}
        <section className="relative bg-transparent">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-6">
              <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-300">
                <span className="h-1.5 w-1.5 rounded-full bg-[#5ce6a5]" aria-hidden="true" />
                Early Preview
              </p>

              <h1 className="mt-5 font-[family-name:var(--font-fraunces)] text-5xl font-semibold leading-[1.02] tracking-tight text-stone-100 sm:text-6xl lg:text-[4.6rem]">
                <span className="text-[#5ce6a5]">N</span>utriKitchen
              </h1>

              <p className="mt-4 max-w-md text-base leading-relaxed text-stone-400">
                K-12 meal planning, stock alerts, and daily waste logs.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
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

            {/* Dark-framed dashboard preview modified to sit smoothly on Jet Matte */}
            <div className="lg:col-span-6">
              <div className="group overflow-hidden rounded-xl border border-white/[0.12] bg-[#0d0d0e]/90 shadow-2xl shadow-black/75 backdrop-blur-sm transition duration-300 hover:border-[#5ce6a5]/40">
                <div
                  aria-hidden="true"
                  className="h-px w-full bg-gradient-to-r from-transparent via-[#5ce6a5]/60 to-transparent"
                />
                <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#101012]/90 px-3.5 py-2">
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                    <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#5ce6a5]/65" />
                  </div>
                  <span className="rounded bg-black/45 px-2.5 py-0.5 font-mono text-[10px] text-stone-400">
                    nutrikitchen.cv/demo
                  </span>
                  <span className="w-8" aria-hidden="true" />
                </div>

                <div className="relative bg-[#09090b]">
                  <img
                    src="/dashboard-preview.png"
                    alt="NutriKitchen daily lunch operations dashboard"
                    className="block h-auto w-full brightness-[0.84] contrast-[1.06] saturate-[0.92] transition duration-300 group-hover:brightness-100 group-hover:contrast-100 group-hover:saturate-100"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#0d0d0e]/85 to-transparent"
                  />
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-white/[0.08] px-4 py-2.5">
                  <span className="text-[11px] font-medium text-stone-400">
                    Sample school workspace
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
            </div>
          </div>
        </section>

        {/* Modules — translucent over global stars + 2 horizontal lines */}
        <section className="border-t border-white/[0.07] bg-black/20 py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-xl">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#5ce6a5]">
                Modules
              </p>
              <h2 className="mt-2.5 font-[family-name:var(--font-fraunces)] text-3xl font-semibold tracking-tight text-stone-100 sm:text-4xl">
                Built for daily service
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-stone-400 sm:text-base">
                Six core workflows kitchen staff and admins check every morning.
              </p>
            </div>

            <div className="mt-9 grid grid-cols-1 gap-4 lg:grid-cols-12">
              <article className="rounded-xl border border-white/[0.09] bg-[#0d0d0e]/78 p-6 backdrop-blur-sm transition hover:border-[#5ce6a5]/35 lg:col-span-7">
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

              <article className="rounded-xl border border-white/[0.09] bg-[#0d0d0e]/78 p-6 backdrop-blur-sm transition hover:border-[#5ce6a5]/35 lg:col-span-5">
                <div className="flex items-center justify-between gap-2">
                  <ShieldCheck className="h-5 w-5 text-[#5ce6a5]" strokeWidth={1.6} aria-hidden="true" />
                  <span className="text-xs text-stone-500">Safety</span>
                </div>
                <h3 className="mt-4 text-lg font-semibold text-stone-100">Allergen flags</h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-400">
                  Dietary notes tied to student groups behind role-checked staff access.
                </p>
              </article>

              <article className="rounded-xl border border-white/[0.09] bg-[#0d0d0e]/78 p-6 backdrop-blur-sm transition hover:border-[#5ce6a5]/35 lg:col-span-4">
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

              <article className="rounded-xl border border-white/[0.09] bg-[#0d0d0e]/78 p-6 backdrop-blur-sm transition hover:border-[#5ce6a5]/35 lg:col-span-4">
                <div className="flex items-center justify-between gap-2">
                  <Truck className="h-5 w-5 text-[#5ce6a5]" strokeWidth={1.6} aria-hidden="true" />
                  <span className="text-xs text-stone-500">Procurement</span>
                </div>
                <h3 className="mt-4 text-base font-semibold text-stone-100">Vendors &amp; POs</h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-400">
                  Supplier pricing and purchase orders in one list.
                </p>
              </article>

              <article className="rounded-xl border border-white/[0.09] bg-[#0d0d0e]/78 p-6 backdrop-blur-sm transition hover:border-[#5ce6a5]/35 lg:col-span-4">
                <div className="flex items-center justify-between gap-2">
                  <Trash className="h-5 w-5 text-[#5ce6a5]" strokeWidth={1.6} aria-hidden="true" />
                  <span className="text-xs text-stone-500">Waste</span>
                </div>
                <h3 className="mt-4 text-base font-semibold text-stone-100">Food waste logs</h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-400">
                  Compare prepared, served, and leftover counts daily.
                </p>
              </article>

              <div className="flex flex-col justify-between gap-4 rounded-xl border border-white/[0.1] bg-[#0d0d0e]/82 p-6 backdrop-blur-sm sm:flex-row sm:items-center lg:col-span-12">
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
          className="border-t border-white/[0.07] bg-transparent py-16 sm:py-20"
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
                  className="rounded-xl border border-white/[0.09] bg-[#0d0d0e]/78 p-5 backdrop-blur-sm"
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

        {/* About & Recent updates */}
        <section className="border-t border-white/[0.07] bg-black/20 py-16 sm:py-20">
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#5ce6a5]">
                About
              </p>
              <h2 className="mt-2.5 font-[family-name:var(--font-fraunces)] text-3xl font-semibold tracking-tight text-stone-100">
                Why <span className="text-[#5ce6a5]">N</span>utriKitchen
              </h2>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-stone-400 sm:text-base">
                Allergies, weekly menus, vendor prices, and leftovers belong in one workspace, not
                four disconnected sheets. Active early build—feedback is welcome.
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
              <div className="rounded-xl border border-white/[0.09] bg-[#0d0d0e]/78 p-5 backdrop-blur-sm">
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
        <section className="border-t border-white/[0.07] bg-transparent py-16 sm:py-20">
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
                  className="group rounded-xl border border-white/[0.09] bg-[#0d0d0e]/78 backdrop-blur-sm open:border-[#5ce6a5]/35"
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

        {/* Bottom CTA */}
        <section className="border-t border-white/[0.08] bg-black/25">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-14 sm:flex-row sm:items-center sm:px-6">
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