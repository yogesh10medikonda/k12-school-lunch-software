'use client';

import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  X,
} from 'lucide-react';
import PublicShell from '@/components/PublicShell';
import PageHero from '@/components/PageHero';
import { cmsGet, cmsPost } from '@/lib/cmsApi';

const EMPTY_FORM = {
  applicantName: '',
  email: '',
  phone: '',
  resumeUrl: '',
  coverNote: '',
};

const INPUT_CLASS =
  'mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10';

export default function CareersPage() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedJob, setSelectedJob] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [status, setStatus] = useState('');
  const [statusType, setStatusType] = useState('idle');
  const [submitting, setSubmitting] = useState(false);
  const formRef = useRef(null);

  useEffect(() => {
    cmsGet('/careers')
      .then((data) => setJobs(data || []))
      .finally(() => setLoading(false));
  }, []);

  function openApplication(job) {
    setSelectedJob(job);
    setStatus('');
    setStatusType('idle');
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }

  async function handleApply(e) {
    e.preventDefault();
    if (!selectedJob) return;
    setSubmitting(true);
    setStatus('Submitting...');
    setStatusType('pending');
    try {
      await cmsPost(`/careers/${selectedJob._id}/apply`, form);
      setStatus('Application submitted successfully!');
      setStatusType('success');
      setForm(EMPTY_FORM);
    } catch (err) {
      setStatus(err.message || 'Could not submit application.');
      setStatusType('error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PublicShell>
      <PageHero
        badge="Join NutriKitchen"
        title={
          <>
            Careers &amp;{' '}
            <span className="bg-gradient-to-r from-emerald-700 via-teal-600 to-emerald-600 bg-clip-text text-transparent">
              Internships
            </span>
          </>
        }
        subtitle="Help build practical software that powers nutrition compliance, smarter kitchens and less food waste across schools."
      />

      <section className="w-full bg-gradient-to-b from-white to-slate-50/70 py-16 sm:py-20">
        <div className="mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8">
          {loading ? (
            <div className="space-y-4">
              {[1, 2].map((n) => (
                <div
                  key={n}
                  className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-slate-100/80"
                />
              ))}
            </div>
          ) : jobs.length === 0 ? (
            <div className="mx-auto max-w-lg rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-10 text-center">
              <Briefcase
                className="mx-auto h-10 w-10 text-slate-400"
                aria-hidden="true"
              />
              <h2 className="mt-4 text-lg font-bold text-slate-900">
                No open roles right now
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Check back soon or share your profile via{' '}
                <a
                  href="mailto:hr@nutrikitchen.cv"
                  className="font-semibold text-emerald-700 underline underline-offset-2 break-all"
                >
                  hr@nutrikitchen.cv
                </a>
                .
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {jobs.map((job) => {
                const isSelected = selectedJob?._id === job._id;
                return (
                  <article
                    key={job._id}
                    className={`rounded-2xl border bg-white p-6 sm:p-7 shadow-sm transition duration-200 ${
                      isSelected
                        ? 'border-emerald-400 ring-4 ring-emerald-500/10'
                        : 'border-slate-200/90 hover:border-emerald-300 hover:shadow-lg hover:shadow-emerald-900/5'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <h2 className="break-words text-xl font-bold text-slate-900">
                          {job.title}
                        </h2>
                        <div className="mt-2.5 flex flex-wrap gap-2 text-xs font-medium text-slate-600">
                          {job.department && (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1">
                              <Building2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                              {job.department}
                            </span>
                          )}
                          {job.location && (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1">
                              <MapPin className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                              {job.location}
                            </span>
                          )}
                          {job.employmentType && (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-emerald-800 ring-1 ring-emerald-200/80">
                              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                              {job.employmentType}
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => openApplication(job)}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:from-emerald-800 hover:to-teal-800"
                      >
                        Apply Now
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    <p className="mt-4 break-words whitespace-pre-line text-sm leading-relaxed text-slate-600">
                      {job.description}
                    </p>
                  </article>
                );
              })}
            </div>
          )}

          {selectedJob && (
            <form
              ref={formRef}
              onSubmit={handleApply}
              className="mt-10 scroll-mt-24 rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50/80 via-white to-teal-50/50 p-6 sm:p-8 shadow-lg shadow-emerald-900/5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-emerald-100 pb-4">
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">
                    Role Application
                  </p>
                  <h3 className="mt-1 break-words text-xl font-bold text-slate-900">
                    Apply for {selectedJob.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedJob(null);
                    setStatus('');
                    setStatusType('idle');
                  }}
                  aria-label="Close application form"
                  className="rounded-lg border border-slate-200 bg-white p-2 text-slate-500 transition hover:border-slate-300 hover:text-slate-900"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-slate-700">
                    Full Name *
                  </label>
                  <input
                    required
                    placeholder="Your full name"
                    value={form.applicantName}
                    onChange={(e) =>
                      setForm({ ...form, applicantName: e.target.value })
                    }
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700">
                    Email *
                  </label>
                  <input
                    required
                    type="email"
                    placeholder="you@example.com"
                    value={form.email}
                    onChange={(e) =>
                      setForm({ ...form, email: e.target.value })
                    }
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700">
                    Phone
                  </label>
                  <input
                    placeholder="Optional contact number"
                    value={form.phone}
                    onChange={(e) =>
                      setForm({ ...form, phone: e.target.value })
                    }
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700">
                    Resume Link
                  </label>
                  <input
                    placeholder="Google Drive / LinkedIn URL"
                    value={form.resumeUrl}
                    onChange={(e) =>
                      setForm({ ...form, resumeUrl: e.target.value })
                    }
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="mt-4">
                <label className="text-xs font-semibold text-slate-700">
                  Short Note
                </label>
                <textarea
                  rows={4}
                  placeholder="Tell us briefly about yourself and why you are interested."
                  value={form.coverNote}
                  onChange={(e) =>
                    setForm({ ...form, coverNote: e.target.value })
                  }
                  className={INPUT_CLASS}
                />
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-4">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 px-6 py-3 text-sm font-semibold text-white shadow-md shadow-emerald-700/15 transition hover:from-emerald-800 hover:to-teal-800 disabled:cursor-not-allowed disabled:opacity-65"
                >
                  {submitting && (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  )}
                  {submitting ? 'Submitting...' : 'Submit Application'}
                </button>

                {status && (
                  <p
                    role="status"
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium ${
                      statusType === 'success'
                        ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                        : statusType === 'error'
                        ? 'bg-red-50 text-red-700 ring-1 ring-red-200'
                        : 'text-slate-600'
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
              </div>
            </form>
          )}
        </div>
      </section>
    </PublicShell>
  );
}
