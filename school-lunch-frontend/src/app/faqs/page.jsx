import Link from 'next/link';
import { ArrowRight, ChevronDown, MessageSquare } from 'lucide-react';
import PublicShell from '@/components/PublicShell';
import PageHero from '@/components/PageHero';
import { cmsGet } from '@/lib/cmsApi';

export const dynamic = 'force-dynamic';

export default async function FaqsPage() {
  const items = (await cmsGet('/faqs')) || [];

  return (
    <PublicShell>
      <PageHero
        badge="Help Center"
        title={
          <>
            Frequently Asked{' '}
            <span className="bg-gradient-to-r from-emerald-700 via-teal-600 to-emerald-600 bg-clip-text text-transparent">
              Questions
            </span>
          </>
        }
        subtitle="Quick answers on onboarding, nutrition guidelines, inventory control and student data safeguards."
      />

      <section className="w-full bg-gradient-to-b from-white to-slate-50/70 py-16 sm:py-20">
        <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 lg:px-8">
          {items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-10 text-center">
              <MessageSquare
                className="mx-auto h-10 w-10 text-slate-400"
                aria-hidden="true"
              />
              <h2 className="mt-4 text-lg font-bold text-slate-900">
                No FAQs added yet
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Have a question right now? Send us a message on the contact
                page.
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {items.map((faq) => (
                <details
                  key={faq._id}
                  className="group rounded-2xl border border-slate-200 bg-white shadow-sm transition open:border-emerald-300 open:shadow-md open:shadow-emerald-900/5"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 sm:px-6 sm:py-5 text-left font-semibold text-slate-900">
                    <span className="min-w-0 break-words">{faq.question}</span>
                    <ChevronDown
                      className="h-5 w-5 shrink-0 text-slate-400 transition-transform duration-200 group-open:rotate-180 group-open:text-emerald-600"
                      aria-hidden="true"
                    />
                  </summary>
                  <div className="border-t border-slate-100 px-5 py-4 sm:px-6 text-sm leading-relaxed text-slate-600 whitespace-pre-line break-words">
                    {faq.answer}
                  </div>
                </details>
              ))}
            </div>
          )}

          {/* Support Card */}
          <div className="mt-14 rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/90 via-teal-50/50 to-white p-6 sm:p-8 text-center shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">
              Still have a question?
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Reach our team directly or send an enquiry through our contact
              form.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/contact"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800"
              >
                Contact Support
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a
                href="mailto:care@nutrikitchen.cv"
                className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm break-all transition hover:border-emerald-300 hover:text-emerald-800"
              >
                care@nutrikitchen.cv
              </a>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
