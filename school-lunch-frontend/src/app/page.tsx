import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  ChevronDown,
  Mail,
  Package,
  ShieldCheck,
  Trash2,
  Truck,
} from 'lucide-react';
import PublicShell from '@/components/PublicShell';

export const metadata = {
  title: 'NutriKitchen | School lunch planning, stock, and waste logs',
  description:
    'Plan K-12 school lunches, track allergen flags, watch stock and expiry dates, and record daily waste in one place.',
};

const PREVIEW_ROWS = [
  {
    item: 'Monday lunch plan',
    meta: 'Grades 1-5 · Veg & nut-free',
    status: 'On target',
    tone: 'text-emerald-900 bg-emerald-50 border-emerald-200',
  },
  {
    item: 'Student roster flags',
    meta: 'Dairy & peanut rules checked',
    status: 'Active',
    tone: 'text-stone-800 bg-stone-100 border-stone-200',
  },
  {
    item: 'Whole wheat flour',
    meta: 'Kitchen store · Expires in 5 days',
    status: 'Low stock',
    tone: 'text-amber-900 bg-amber-50 border-amber-200',
  },
  {
    item: 'Friday service waste',
    meta: 'Prepared vs. served logged',
    status: 'Recorded',
    tone: 'text-stone-700 bg-stone-100 border-stone-200',
  },
];

const UPDATES = [
  {
    tag: 'v0.2 · Dec 2026',
    text: 'Aligned navigation routes for students, menus, inventory, vendors, purchase orders, waste logs, and admin reports.',
  },
  {
    tag: 'v0.2 · Dec 2026',
    text: 'Updated AI Assistant and waste-prevention requests to carry school-scoped authentication headers.',
  },
  {
    tag: 'v0.2 · Dec 2026',
    text: 'Rewrote landing page copy and stripped template effects in favour of a plainer layout.',
  },
];

const FAQS = [
  {
    q: 'Who is NutriKitchen built for?',
    a: 'Four roles use the same workspace: school administrators, nutritionists, kitchen staff, and inventory managers. Each role sees only the modules assigned to it.',
  },
  {
    q: 'Can each school set its own nutrition guidelines?',
    a: 'Yes. Limits are configured per school, jurisdiction, and grade group rather than hard-coded to one board or country.',
  },
  {
    q: 'How is student allergy and dietary data handled?',
    a: 'In the demo, we use sample school data only. In the workspace, student records sit behind role-based, server-checked sign-in. We are still finishing security testing, so avoid entering real student data until that is signed off.',
  },
  {
    q: 'How do I test it without setting up an account?',
    a: 'Open the interactive demo straight from the top of this page. If you want a sandbox school set up for your team, send a note to care@nutrikitchen.cv or submit the onboarding form.',
  },
];

export default function LandingPage() {
  return (
    <PublicShell>
      {/* Hero — left-aligned editorial intro + clean operational preview frame */}
      <section className="border-b border-stone-200 bg-stone-50">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-900">
              NutriKitchen &middot; Early Preview
            </p>

            <h1 className="mt-4 font-[family-name:var(--font-fraunces)] text-4xl font-semibold leading-[1.08] tracking-tight text-stone-900 sm:text-5xl lg:text-[3.4rem]">
              Plan K-12 school lunches, track stock, and keep compliance records in one place.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-stone-600 sm:text-lg">
              One workspace for menus, student allergy flags, vendor orders, and
              daily kitchen waste&mdash;so staff are not stitching together four
              separate spreadsheets before lunch service.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/demo"
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-950"
              >
                Try live demo
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>

              <Link
                href="/onboarding"
                className="inline-flex items-center rounded-lg border border-stone-300 bg-white px-5 py-3 text-sm font-semibold text-stone-800 transition hover:border-emerald-900 hover:text-emerald-900"
              >
                Set up your school
              </Link>

              <Link
                href="/login"
                className="px-3 py-3 text-sm font-semibold text-stone-700 underline decoration-stone-300 underline-offset-4 transition hover:text-emerald-900 hover:decoration-emerald-900"
              >
                Staff login
              </Link>
            </div>

            <p className="mt-6 text-xs text-stone-500">
              Sample data in the demo &middot; 4 role-based staff views &middot;
              No account needed to explore
            </p>
          </div>

          {/* Swap this flat card for <img src="/dashboard-preview.png" alt="NutriKitchen dashboard" className="w-full rounded-lg border border-stone-200" /> once saved in public/ */}
          <div className="lg:col-span-5">
            <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between border-b border-stone-200 pb-3">
                <div>
                  <p className="text-xs font-semibold text-stone-900">
                    Daily lunch desk
                  </p>
                  <p className="text-[11px] text-stone-500">
                    Example view from the sample school
                  </p>
                </div>
                <span className="rounded border border-stone-200 bg-stone-50 px-2 py-0.5 text-[11px] font-medium text-stone-600">
                  4 modules
                </span>
              </div>

              <ul className="divide-y divide-stone-100">
                {PREVIEW_ROWS.map((row) => (
                  <li
                    key={row.item}
                    className="flex items-center justify-between gap-3 py-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-stone-900">
                        {row.item}
                      </p>
                      <p className="truncate text-xs text-stone-500">
                        {row.meta}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded border px-2 py-0.5 text-[11px] font-medium ${row.tone}`}
                    >
                      {row.status}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-2 border-t border-stone-200 pt-3">
                <Link
                  href="/demo"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-900 underline decoration-emerald-900/30 underline-offset-4 hover:decoration-emerald-900"
                >
                  Open the interactive demo
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Modules — asymmetric grid with concrete details per card */}
      <section className="border-b border-stone-200 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-900">
              Modules
            </p>
            <h2 className="mt-3 font-[family-name:var(--font-fraunces)] text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">
              What the workspace actually tracks
            </h2>
            <p className="mt-3 text-base leading-relaxed text-stone-600">
              Built around the day-to-day checks kitchen teams and school
              administrators handle before and after service.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Lead wide card */}
            <article className="rounded-xl border border-stone-200 bg-stone-50 p-6 lg:col-span-7">
              <div className="flex items-center justify-between gap-2">
                <CalendarDays
                  className="h-5 w-5 text-emerald-900"
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
                <span className="text-xs font-medium text-stone-500">
                  Planning &amp; compliance
                </span>
              </div>
              <h3 className="mt-4 font-[family-name:var(--font-fraunces)] text-2xl font-semibold text-stone-900">
                Menu planning and nutrition checks
              </h3>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-stone-600">
                Draft daily or weekly menus tied directly to ingredient lists,
                then check each planned meal against the nutrition rules your
                school sets for every grade group.
              </p>
              <dl className="mt-5 grid grid-cols-1 gap-3 border-t border-stone-200 pt-4 text-xs sm:grid-cols-2">
                <div>
                  <dt className="font-semibold text-stone-900">Schedule view</dt>
                  <dd className="mt-0.5 text-stone-600">
                    Daily and weekly meal cycles with ingredient quantities
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-stone-900">Rule limits</dt>
                  <dd className="mt-0.5 text-stone-600">
                    Configurable per jurisdiction and grade group
                  </dd>
                </div>
              </dl>
            </article>

            {/* Right companion card */}
            <article className="flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-6 lg:col-span-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <ShieldCheck
                    className="h-5 w-5 text-emerald-900"
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-medium text-stone-500">
                    Safety
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-semibold text-stone-900">
                  Allergen flags per student group
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-600">
                  Keep rosters, allergy notes, and dietary restrictions in one
                  record instead of separate printed sheets by the kitchen pass.
                </p>
              </div>
              <p className="mt-6 border-t border-stone-100 pt-3 text-xs text-stone-500">
                Access checked per staff role on the server
              </p>
            </article>

            {/* Middle row — unequal widths (5 / 4 / 3) */}
            <article className="rounded-xl border border-stone-200 bg-white p-6 lg:col-span-5">
              <div className="flex items-center justify-between gap-2">
                <Package
                  className="h-5 w-5 text-emerald-900"
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
                <span className="text-xs font-medium text-stone-500">
                  Stock
                </span>
              </div>
              <h3 className="mt-4 text-base font-semibold text-stone-900">
                Low-stock and expiry alerts
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">
                Record stock movements and catch short ingredients or upcoming
                expiry dates before service morning.
              </p>
            </article>

            <article className="rounded-xl border border-stone-200 bg-white p-6 lg:col-span-4">
              <div className="flex items-center justify-between gap-2">
                <Truck
                  className="h-5 w-5 text-emerald-900"
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
                <span className="text-xs font-medium text-stone-500">
                  Procurement
                </span>
              </div>
              <h3 className="mt-4 text-base font-semibold text-stone-900">
                Vendors and purchase orders
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">
                Keep supplier pricing in one list and raise purchase orders for
                what is short.
              </p>
            </article>

            <article className="rounded-xl border border-stone-200 bg-white p-6 lg:col-span-3">
              <div className="flex items-center justify-between gap-2">
                <Trash2
                  className="h-5 w-5 text-emerald-900"
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
                <span className="text-xs font-medium text-stone-500">
                  Waste
                </span>
              </div>
              <h3 className="mt-4 text-base font-semibold text-stone-900">
                Food waste logs
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">
                Compare prepared, served, and wasted counts to spot repeat
                over-prep.
              </p>
            </article>

            {/* Full-width flat Reports strip */}
            <div className="flex flex-col justify-between gap-4 rounded-xl border border-stone-300 bg-stone-50 p-6 sm:flex-row sm:items-center lg:col-span-12">
              <div className="flex items-start gap-3.5">
                <BarChart3
                  className="mt-0.5 h-5 w-5 shrink-0 text-emerald-900"
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
                <div>
                  <h3 className="text-base font-semibold text-stone-900">
                    Combined reports for administrators
                  </h3>
                  <p className="mt-1 text-sm text-stone-600">
                    Menus, nutrition checks, stock movements, and waste entries
                    rolled into one summary view.
                  </p>
                </div>
              </div>

              <Link
                href="/services"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-800 transition hover:border-emerald-900 hover:text-emerald-900"
              >
                Explore modules
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Workflow — asymmetric 1 tall + 1 wide + 2 compact */}
      <section
        id="how-it-works"
        className="border-b border-stone-200 bg-stone-50 py-16 sm:py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-900">
              Workflow
            </p>
            <h2 className="mt-3 font-[family-name:var(--font-fraunces)] text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">
              How a school runs on it
            </h2>
            <p className="mt-3 text-base text-stone-600">
              Set up your school, add menu rules, track daily stock, and review
              service records.
            </p>
          </div>

          <ol className="mt-10 grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Large step 01 anchor */}
            <li className="flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-6 sm:p-8 lg:col-span-5">
              <div>
                <span className="font-[family-name:var(--font-fraunces)] text-3xl font-semibold text-emerald-900">
                  01
                </span>
                <h3 className="mt-4 text-xl font-semibold text-stone-900">
                  Set up your school and student groups
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-stone-600">
                  Start by creating grade groups, assigning allergy and dietary
                  notes, and adding staff accounts under the right role.
                </p>
              </div>
              <ul className="mt-6 space-y-1.5 border-t border-stone-100 pt-4 text-xs text-stone-600">
                <li>Administrator &middot; full school settings</li>
                <li>Nutritionist &middot; menus and guidelines</li>
                <li>Kitchen staff &amp; inventory manager &middot; daily ops</li>
              </ul>
            </li>

            {/* Right column: 02 wide + 03 & 04 side-by-side */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
              <li className="rounded-xl border border-stone-200 bg-white p-6 sm:col-span-2">
                <span className="font-[family-name:var(--font-fraunces)] text-2xl font-semibold text-emerald-900">
                  02
                </span>
                <h3 className="mt-3 text-lg font-semibold text-stone-900">
                  Plan menus and check them against your rules
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-stone-600">
                  Build daily or weekly menus linked to ingredient lists so you
                  can check nutritional targets before locking the week.
                </p>
              </li>

              <li className="rounded-xl border border-stone-200 bg-white p-6">
                <span className="font-[family-name:var(--font-fraunces)] text-2xl font-semibold text-emerald-900">
                  03
                </span>
                <h3 className="mt-3 text-base font-semibold text-stone-900">
                  Check stock against needs
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-stone-600">
                  Flag low inventory and upcoming expiry dates ahead of service
                  day.
                </p>
              </li>

              <li className="rounded-xl border border-stone-200 bg-white p-6">
                <span className="font-[family-name:var(--font-fraunces)] text-2xl font-semibold text-emerald-900">
                  04
                </span>
                <h3 className="mt-3 text-base font-semibold text-stone-900">
                  Order shortages and log waste
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-stone-600">
                  Raise purchase orders for missing items and record prepared,
                  served, and wasted meals.
                </p>
              </li>
            </div>
          </ol>
        </div>
      </section>

      {/* Builder note & changelog */}
      <section className="border-b border-stone-200 bg-white py-16 sm:py-20">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-900">
              About
            </p>
            <h2 className="mt-3 font-[family-name:var(--font-fraunces)] text-3xl font-semibold tracking-tight text-stone-900">
              Why I built NutriKitchen
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-stone-600 sm:text-base">
              School lunch teams often end up tracking student allergies, weekly
              menus, vendor prices, and kitchen leftovers in separate
              spreadsheets. I built NutriKitchen to put those four records into
              one straightforward workspace. This is an early working version
              and still actively changing&mdash;feedback or bug reports are
              welcome.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-4 text-sm">
              <a
                href="mailto:care@nutrikitchen.cv"
                className="inline-flex items-center gap-1.5 font-semibold text-emerald-900 underline decoration-emerald-900/30 underline-offset-4 hover:decoration-emerald-900"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                care@nutrikitchen.cv
              </a>
              <span className="text-stone-400">&middot;</span>
              <span className="text-stone-600">
                Built by Yogesh Medikonda &middot; Dec 2026
              </span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-xl border border-stone-200 bg-stone-50 p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-stone-700">
                Recent changes
              </p>
              <ul className="mt-4 divide-y divide-stone-200 text-sm">
                {UPDATES.map((entry) => (
                  <li key={entry.text} className="py-3 first:pt-0 last:pb-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-900">
                      {entry.tag}
                    </p>
                    <p className="mt-1 leading-relaxed text-stone-700">
                      {entry.text}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ — left heading + right accordion */}
      <section className="bg-stone-50 py-16 sm:py-20">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-900">
              FAQ
            </p>
            <h2 className="mt-3 font-[family-name:var(--font-fraunces)] text-3xl font-semibold tracking-tight text-stone-900">
              Plain answers
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-stone-600">
              Quick notes on who the app fits, how the demo behaves, and where
              testing stands right now.
            </p>
          </div>

          <div className="space-y-3 lg:col-span-8">
            {FAQS.map(({ q, a }) => (
              <details
                key={q}
                className="group rounded-xl border border-stone-200 bg-white open:border-emerald-900/40"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-stone-900 sm:text-base">
                  <span>{q}</span>
                  <ChevronDown
                    className="h-4 w-4 shrink-0 text-stone-400 transition-transform duration-200 group-open:rotate-180 group-open:text-emerald-900"
                    aria-hidden="true"
                  />
                </summary>
                <div className="border-t border-stone-100 px-5 py-4 text-sm leading-relaxed text-stone-600">
                  {a}
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Closing CTA — flat deep green, zero glow */}
      <section className="bg-emerald-950 text-stone-50">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-12 sm:flex-row sm:items-center sm:px-6">
          <div className="max-w-xl">
            <h2 className="font-[family-name:var(--font-fraunces)] text-2xl font-semibold tracking-tight sm:text-3xl">
              Try the sample school or request a sandbox.
            </h2>
            <p className="mt-2 text-sm text-emerald-100/80">
              Explore the modules directly in the browser, or drop your school
              details to set up a workspace.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-3">
            <Link
              href="/demo"
              className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-emerald-950 transition hover:bg-stone-100"
            >
              Try live demo
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/onboarding"
              className="inline-flex items-center rounded-lg border border-emerald-200/40 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-900"
            >
              Set up your school
            </Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}