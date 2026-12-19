'use client';
import { useEffect, useState } from 'react';
import PublicShell from '@/components/PublicShell';
import { cmsGet, cmsPost } from '@/lib/cmsApi';

export default function CareersPage() {
  const [jobs, setJobs] = useState([]);
  const [selectedJob, setSelectedJob] = useState(null);
  const [form, setForm] = useState({ applicantName: '', email: '', phone: '', resumeUrl: '', coverNote: '' });
  const [status, setStatus] = useState('');

  useEffect(() => {
    cmsGet('/careers').then((data) => setJobs(data || []));
  }, []);

  async function handleApply(e) {
    e.preventDefault();
    setStatus('Submitting...');
    try {
      await cmsPost(`/careers/${selectedJob._id}/apply`, form);
      setStatus('Application submitted successfully!');
      setForm({ applicantName: '', email: '', phone: '', resumeUrl: '', coverNote: '' });
    } catch (err) {
      setStatus(err.message);
    }
  }

  return (
    <PublicShell>
      <div className="max-w-5xl mx-auto px-4 py-14">
        <h1 className="text-3xl font-bold">Careers & Internships</h1>
        <div className="mt-8 space-y-4">
          {jobs.map((job) => (
            <div key={job._id} className="rounded-xl border border-slate-200 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-semibold">{job.title}</h2>
                  <p className="text-sm text-slate-600">{job.department} · {job.location} · {job.employmentType}</p>
                </div>
                <button
                  onClick={() => { setSelectedJob(job); setStatus(''); }}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm text-white hover:bg-emerald-700"
                >
                  Apply Now
                </button>
              </div>
              <p className="mt-3 text-sm text-slate-700">{job.description}</p>
            </div>
          ))}
        </div>

        {selectedJob && (
          <form onSubmit={handleApply} className="mt-10 rounded-xl border border-emerald-200 bg-emerald-50 p-6 space-y-4">
            <h3 className="text-lg font-semibold">Apply for {selectedJob.title}</h3>
            <input required placeholder="Full Name" value={form.applicantName} onChange={(e) => setForm({ ...form, applicantName: e.target.value })} className="w-full rounded-lg border p-2.5 bg-white" />
            <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-lg border p-2.5 bg-white" />
            <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-lg border p-2.5 bg-white" />
            <input placeholder="Resume Link (Google Drive / LinkedIn)" value={form.resumeUrl} onChange={(e) => setForm({ ...form, resumeUrl: e.target.value })} className="w-full rounded-lg border p-2.5 bg-white" />
            <textarea rows={3} placeholder="Short note about yourself" value={form.coverNote} onChange={(e) => setForm({ ...form, coverNote: e.target.value })} className="w-full rounded-lg border p-2.5 bg-white" />
            <div className="flex items-center gap-4">
              <button type="submit" className="rounded-lg bg-emerald-600 px-5 py-2 text-white font-medium">Submit Application</button>
              {status && <p className="text-sm text-slate-700">{status}</p>}
            </div>
          </form>
        )}
      </div>
    </PublicShell>
  );
}
