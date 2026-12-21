import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  HeartPulse,
  Package,
  ShieldCheck,
  Sparkles,
  Trash2,
  Truck,
  Users,
} from 'lucide-react';
import PublicShell from '@/components/PublicShell';

export const metadata = {
  title: 'NutriKitchen OS | K-12 School Lunch Nutrition & Inventory Management',
  description:
    'Plan menus, check nutrition, control inventory and track food waste in one place.',
};

const FEATURES = [
  {
    icon: Users,
    title: 'Students and dietary safeguards',
    text: 'Keep rosters with allergy and dietary information in one record.',
    tag: 'Safety',
  },
  {
    icon: CalendarDays,
    title: 'Menu planning',
    text: 'Plan daily or weekly menus and see the ingredients each one needs.',
    tag: 'Planning',
  },
  {
    icon: HeartPulse,
    title: 'Nutrition analysis',
    text: 'Compare planned meals against guidelines that your school configures.',
    tag: 'Compliance',
  },
  {
    icon: Package,
    title: 'Inventory control',
    text: 'Track stock movements, with low-stock and expiry alerts.',
    tag: 'Stock',
  },
  {
    icon: Truck,
    title: 'Vendors and purchase orders',
    text: 'Keep supplier prices together and order what is missing.',
    tag: 'Procurement',
  },
  {
    icon: Trash2,
    title: 'Food waste tracking',
    text: 'Record what was prepared, served and wasted, then spot patterns.',
    tag: 'Sustainability',
  },
];

const STEPS = [
  {
    num: '01',
    title: 'Set up your school and student groups',
    detail: 'Configure grade groups along with allergy and dietary records.',
  },
  {
    num: '02',
    title: 'Plan menus and check their nutrition',
    detail: 'Draft daily or weekly menus matched to your school’s guidelines.',
  },
  {
    num: '03',
    title: 'Compare ingredient needs with your stock',
    detail: 'Flag low inventory and upcoming expiry dates before service day.',
  },
  {
    num: '04',
    title: 'Order what is missing and track waste',
    detail: 'Create purchase orders and log prepared, served and wasted meals.',
  },
];

const FAQS = [
  {
    q: 'Who is it for?',
    a: 'School administrators, nutritionists, kitchen staff and inventory managers.',
  },
  {
    q: 'Can I set my own nutrition guidelines?',
    a: 'Yes. Guidelines are configurable by jurisdiction and grade group. No limits are fixed in advance.',
  },
  {
    q: 'Is student data protected?',
    a: 'Student information, including allergy and dietary data, should only be accessed by authorized staff. Use test data until your authentication and role permissions have been fully tested.',
  },
];

const WORKFLOW_STAGES = [
  { label: 'Step 1', value: 'Rosters & Allergies', icon: ShieldCheck },
  { label: 'Step 2', value: 'Menu & Nutrition', icon: CalendarDays },
  { label: 'Step 3', value: 'Stock & POs', icon: Package },
  { label: 'Step 4', value: 'Waste & Reports', icon: BarChart3 },
];

export default function LandingPage() {
  return (
    <PublicShell>
      {/* Hero Section with layered ambient mesh & subtle grid */}
      <section className="relative overflow-hidden bg-gradient-to-b from-emerald-50/90 via-white to-slate-50/60 border-b border-slate-200/70">
        {/* Decorative ambient glow blobs */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 h-[420px] w-[780px] rounded-full bg-gradient-to-r from-emerald-300/35 via-teal-200/35 to-emerald-200/30 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-teal-300/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-24 -left-24 h-64 w-64 rounded-full bg-emerald-300/20 blur-3xl"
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
              'radial-gradient(ellipse 80% 70% at 50% 35%, #000 45%, transparent 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 80% 70% at 50% 35%, #000 45%, transparent 100%)',
          }}
        />

        <div className="relative mx-auto max-w-6xl px-4 sm:px-6 pt-20 pb-16 sm:pt-28 sm:pb-24 text-center">
          {/* Eyebrow Badge */}
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200/90 bg-white/80 px-4 py-1.5 text-xs font-semibold text-emerald-800 shadow-sm backdrop-blur-sm">
            <Sparkles className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            <span>NutriKitchen OS · K-12 Lunch Suite</span>
          </div>

          <h1 className="mx-auto mt-6 max-w-4xl text-4xl font-extrabold tracking-tight text-slate-900 sm:text-6xl sm:leading-[1.1]">
            One place to run your{' '}
            <span className="bg-gradient-to-r from-emerald-700 via-teal-600 to-emerald-600 bg-clip-text text-transparent">
              school lunch program
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base sm:text-lg text-slate-600 leading-relaxed">
            Plan menus, check nutrition, control inventory and track food waste,
            all connected in one system.
          </p>

          {/* Main Hero Buttons */}
          <div className="mt-9 flex flex-wrap justify-center gap-3.5">
            <Link
              href="/onboarding"
              className="group inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-emerald-700/20 hover:from-emerald-800 hover:to-teal-800 hover:-translate-y-0.5 transition duration-200"
            >
              Set up your school
              <ArrowRight
                className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>

            <Link
              href="/demo"
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50/90 px-6 py-3.5 text-sm font-semibold text-emerald-900 shadow-sm backdrop-blur-sm hover:border-emerald-400 hover:bg-emerald-100 hover:-translate-y-0.5 transition duration-200"
            >
              <Sparkles className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              Try Live Demo
            </Link>

            <Link
              href="/login"
              className="rounded-xl border border-slate-200 bg-white/90 px-6 py-3.5 text-sm font-semibold text-slate-800 shadow-sm backdrop-blur-sm hover:border-emerald-300 hover:text-emerald-800 hover:-translate-y-0.5 transition duration-200"
            >
              Staff Login
            </Link>

            <a
              href="#how-it-works"
              className="rounded-xl px-5 py-3.5 text-sm font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-900/5 transition duration-200"
            >
              See how it works
            </a>
          </div>

          {/* Highlight Pills */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5 text-xs sm:text-sm font-medium text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              Configurable guidelines
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              Allergy &amp; dietary records
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              Low-stock &amp; waste alerts
            </span>
          </div>

          {/* Frosted Workflow Preview Bar */}
          <div className="mx-auto mt-14 max-w-4xl rounded-2xl border border-slate-200/80 bg-white/75 p-3 shadow-xl shadow-slate-900/5 backdrop-blur-md">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {WORKFLOW_STAGES.map(({ label, value, icon: Icon }) => (
                <div
                  key={label}
                  className="flex items-center gap-3 rounded-xl border border-slate-100 bg-white px-4 py-3.5 text-left shadow-sm"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-50 to-teal-100 text-emerald-700 ring-1 ring-emerald-200/70">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                      {label}
                    </p>
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {value}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="relative bg-white py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">
              Platform Modules
            </p>
            <h2 className="mt-2.5 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Everything your lunch program needs
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Built for school administrators, nutritionists, kitchen teams and
              inventory managers working from a single system.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text, tag }) => (
              <div
                key={title}
                className="group relative rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-lg hover:shadow-emerald-900/5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-50 to-teal-100/80 text-emerald-700 ring-1 ring-emerald-200/80 transition duration-200 group-hover:scale-105 group-hover:from-emerald-600 group-hover:to-teal-600 group-hover:text-white group-hover:ring-transparent">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 group-hover:bg-emerald-50 group-hover:text-emerald-700 transition">
                    {tag}
                  </span>
                </div>

                <h3 className="mt-5 text-base font-bold text-slate-900">
                  {title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {text}
                </p>
              </div>
            ))}

            {/* Full-width featured banner for Reports so the grid stays balanced */}
            <div className="sm:col-span-2 lg:col-span-3 rounded-2xl border border-emerald-200/80 bg-gradient-to-r from-emerald-50/90 via-teal-50/60 to-white p-6 sm:p-8 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-md shadow-emerald-700/20">
                  <BarChart3 className="h-6 w-6" aria-hidden="true" />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                    Unified Insights
                  </span>
                  <h3 className="mt-0.5 text-lg font-bold text-slate-900">
                    Reports
                  </h3>
                  <p className="mt-1 text-sm text-slate-600 max-w-2xl">
                    See a summary of operations across the whole lunch program—menus,
                    nutrition checks, stock movements and food waste logs in one view.
                  </p>
                </div>
              </div>

              <Link
                href="/services"
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-5 py-2.5 text-sm font-semibold text-emerald-800 shadow-sm hover:bg-emerald-700 hover:border-emerald-700 hover:text-white transition"
              >
                Explore Services
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Section — Rich Dark Emerald/Slate Contrast Band */}
      <section
        id="how-it-works"
        className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 py-20 sm:py-24 text-white"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-0 h-80 w-80 rounded-full bg-emerald-500/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 -left-20 h-72 w-72 rounded-full bg-teal-500/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'radial-gradient(rgba(167, 243, 208, 0.35) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />

        <div className="relative mx-auto max-w-5xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-emerald-300">
              Workflow
            </p>
            <h2 className="mt-2.5 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              How it works
            </h2>
            <p className="mt-3 text-base text-slate-300">
              Four straightforward steps from initial school setup to daily service.
            </p>
          </div>

          <ol className="mt-12 grid gap-5 md:grid-cols-2">
            {STEPS.map(({ num, title, detail }) => (
              <li
                key={num}
                className="group rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur-sm transition duration-200 hover:border-emerald-400/40 hover:bg-white/[0.08]"
              >
                <div className="flex items-start gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 text-sm font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20">
                    {num}
                  </span>
                  <div>
                    <h3 className="text-base font-semibold text-white">
                      {title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                      {detail}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* FAQ + Bottom CTA Section */}
      <section className="relative bg-gradient-to-b from-slate-50/70 to-white py-20 sm:py-24">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">
              FAQs
            </p>
            <h2 className="mt-2.5 text-3xl font-bold tracking-tight text-slate-900">
              Questions
            </h2>
          </div>

          <div className="mt-10 space-y-3.5">
            {FAQS.map(({ q, a }) => (
              <details
                key={q}
                className="group rounded-2xl border border-slate-200 bg-white shadow-sm transition open:border-emerald-300 open:shadow-md open:shadow-emerald-900/5"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-left font-semibold text-slate-900">
                  <span>{q}</span>
                  <ChevronDown
                    className="h-5 w-5 shrink-0 text-slate-400 transition-transform duration-200 group-open:rotate-180 group-open:text-emerald-600"
                    aria-hidden="true"
                  />
                </summary>
                <div className="border-t border-slate-100 px-5 py-4 text-sm leading-relaxed text-slate-600">
                  {a}
                </div>
              </details>
            ))}
          </div>
        </div>

        {/* Closing Gradient CTA Card */}
        <div className="mx-auto mt-20 max-w-5xl px-4 sm:px-6">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-800 via-emerald-700 to-teal-700 px-6 py-14 text-center text-white shadow-xl shadow-emerald-900/15 sm:px-12">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-20 -right-20 h-64 w-64 rounded-full bg-white/10 blur-2xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-teal-300/20 blur-3xl"
            />

            <div className="relative mx-auto max-w-2xl">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Ready to simplify your school lunch operations?
              </h2>
              <p className="mt-3 text-sm sm:text-base text-emerald-50/90">
                Start onboarding your school today or sign in to manage menus,
                nutrition, inventory and waste tracking.
              </p>

              <div className="mt-8 flex flex-wrap justify-center gap-3.5">
                <Link
                  href="/onboarding"
                  className="group inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3.5 text-sm font-bold text-emerald-900 shadow-lg hover:bg-emerald-50 hover:-translate-y-0.5 transition duration-200"
                >
                  Set up your school
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
                <Link
                  href="/demo"
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-300/60 bg-emerald-500/20 px-6 py-3.5 text-sm font-semibold text-emerald-100 backdrop-blur-sm hover:bg-emerald-500/30 hover:-translate-y-0.5 transition duration-200"
                >
                  <Sparkles className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                  Try Live Demo
                </Link>

                <Link
                  href="/login"
                  className="rounded-xl border border-white/30 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur-sm hover:bg-white/20 transition duration-200"
                >
                  Staff Login
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
