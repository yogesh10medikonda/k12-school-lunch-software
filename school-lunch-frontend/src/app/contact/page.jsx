'use client';

import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Send,
} from 'lucide-react';
import PublicShell from '@/components/PublicShell';
import PageHero from '@/components/PageHero';
import { cmsGet, cmsPost } from '@/lib/cmsApi';
import { logProductEvent } from '@/lib/analytics';

const EMPTY_FORM = {
  name: '',
  email: '',
  phone: '',
  subject: '',
  message: '',
};

const INPUT_CLASS =
  'mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10';

export default function ContactPage() {
  const [info, setInfo] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [status, setStatus] = useState('');
  const [statusType, setStatusType] = useState('idle');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    cmsGet('/pages/contact').then((data) => setInfo(data));
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setStatus('Sending...');
    setStatusType('pending');
    try {
      await cmsPost('/contact', form);
      void logProductEvent('contact_submit', {
        path: '/contact',
        meta: {
          has_phone: Boolean(form.phone?.trim()),
          has_subject: Boolean(form.subject?.trim()),
        },
      });
      setStatus('Thank you! Your enquiry has been sent.');
      setStatusType('success');
      setForm(EMPTY_FORM);
    } catch (err) {
      setStatus(err.message || 'Could not send message. Please try again.');
      setStatusType('error');
    } finally {
      setSubmitting(false);
    }
  }

  const contactEmail = info?.meta?.email || 'care@nutrikitchen.cv';
  const contactPhone = info?.meta?.phone || '+91 90000 00000';
  const contactAddress =
    info?.meta?.address || 'Amaravati, Andhra Pradesh, India';
  const supportHours = info?.meta?.supportHours || 'Mon – Sat, 9 AM – 6 PM IST';

  const details = [
    {
      icon: Mail,
      label: 'Email',
      value: contactEmail,
      href: `mailto:${contactEmail}`,
      breakAll: true,
    },
    {
      icon: Phone,
      label: 'Phone',
      value: contactPhone,
      href: `tel:${contactPhone.replace(/[^\d+]/g, '')}`,
    },
    {
      icon: MapPin,
      label: 'Address',
      value: contactAddress,
    },
    {
      icon: Clock,
      label: 'Support Hours',
      value: supportHours,
    },
  ];

  return (
    <PublicShell>
      <PageHero
        badge="Get in Touch"
        title={info?.heroHeading || 'Contact Us'}
        subtitle={
          info?.heroSubheading ||
          'Questions about onboarding, nutrition configuration or multi-campus rollouts? Send our team a message.'
        }
      />

      <section className="w-full bg-gradient-to-b from-white to-slate-50/70 py-16 sm:py-20">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8">
          {/* Contact Details Column */}
          <div className="space-y-4 lg:col-span-5">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-1">
              {details.map(({ icon: Icon, label, value, href, breakAll }) => (
                <div
                  key={label}
                  className="flex min-w-0 items-start gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm transition hover:border-emerald-300"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-50 to-teal-100 text-emerald-700 ring-1 ring-emerald-200/80">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      {label}
                    </p>
                    {href ? (
                      <a
                        href={href}
                        className={`mt-1 block text-sm font-semibold text-slate-900 transition hover:text-emerald-700 ${
                          breakAll ? 'break-all' : 'break-words'
                        }`}
                      >
                        {value}
                      </a>
                    ) : (
                      <p className="mt-1 break-words text-sm font-semibold text-slate-900">
                        {value}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 p-6 text-white shadow-lg">
              <p className="text-xs font-bold uppercase tracking-widest text-emerald-300">
                NutriKitchen · Ricoz Private Limited
              </p>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Enquiries submitted here are routed directly to our support team
                for onboarding, partnerships and product assistance.
              </p>
            </div>
          </div>

          {/* Enquiry Form Column */}
          <form
            onSubmit={handleSubmit}
            className="min-w-0 rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-xl shadow-slate-900/5 lg:col-span-7"
          >
            <h2 className="text-xl font-bold text-slate-900">
              Send us a message
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Fill out the form below and we&apos;ll get back to you promptly.
            </p>

            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-slate-700">
                  Your Name *
                </label>
                <input
                  required
                  placeholder="Full name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">
                  Email Address *
                </label>
                <input
                  required
                  type="email"
                  placeholder="you@school.edu"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">
                  Phone (optional)
                </label>
                <input
                  placeholder="+91 90000 00000"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">
                  Subject
                </label>
                <input
                  placeholder="How is this related?"
                  value={form.subject}
                  onChange={(e) =>
                    setForm({ ...form, subject: e.target.value })
                  }
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="mt-4">
              <label className="text-xs font-semibold text-slate-700">
                Message *
              </label>
              <textarea
                required
                rows={5}
                placeholder="How can we help?"
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 py-3.5 text-sm font-semibold text-white shadow-lg shadow-emerald-700/20 transition hover:from-emerald-800 hover:to-teal-800 disabled:cursor-not-allowed disabled:opacity-65"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-4 w-4" aria-hidden="true" />
              )}
              {submitting ? 'Sending...' : 'Send Message'}
            </button>

            {status && (
              <p
                role="status"
                className={`mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium ${
                  statusType === 'success'
                    ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                    : statusType === 'error'
                    ? 'bg-red-50 text-red-700 ring-1 ring-red-200'
                    : 'bg-slate-50 text-slate-600'
                }`}
              >
                {statusType === 'success' && (
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                {statusType === 'error' && (
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>{status}</span>
              </p>
            )}
          </form>
        </div>
      </section>
    </PublicShell>
  );
}
