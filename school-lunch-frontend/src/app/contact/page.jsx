'use client';
import { useEffect, useState } from 'react';
import PublicShell from '@/components/PublicShell';
import { cmsGet, cmsPost } from '@/lib/cmsApi';

export default function ContactPage() {
  const [info, setInfo] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', phone: '', subject: '', message: '' });
  const [status, setStatus] = useState('');

  useEffect(() => {
    cmsGet('/pages/contact').then((data) => setInfo(data));
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setStatus('Sending...');
    try {
      await cmsPost('/contact', form);
      setStatus('Thank you! Your enquiry has been sent.');
      setForm({ name: '', email: '', phone: '', subject: '', message: '' });
    } catch (err) {
      setStatus(err.message);
    }
  }

  return (
    <PublicShell>
      <div className="max-w-5xl mx-auto px-4 py-14 grid gap-10 md:grid-cols-2">
        <div>
          <h1 className="text-3xl font-bold">{info?.heroHeading || 'Contact Us'}</h1>
          <p className="mt-2 text-slate-600">{info?.heroSubheading}</p>
          <div className="mt-6 space-y-2 text-sm text-slate-700">
            <p><strong>Email:</strong> {info?.meta?.email || 'support@nutrikitchen.cv'}</p>
            <p><strong>Phone:</strong> {info?.meta?.phone || '+91 90000 00000'}</p>
            <p><strong>Address:</strong> {info?.meta?.address || 'Amaravati, Andhra Pradesh, India'}</p>
            <p><strong>Hours:</strong> {info?.meta?.supportHours || 'Mon – Sat, 9 AM – 6 PM IST'}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="rounded-xl border border-slate-200 p-6 space-y-4">
          <input required placeholder="Your Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-lg border p-2.5" />
          <input required type="email" placeholder="Email Address" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-lg border p-2.5" />
          <input placeholder="Phone (optional)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-lg border p-2.5" />
          <input placeholder="Subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="w-full rounded-lg border p-2.5" />
          <textarea required rows={4} placeholder="How can we help?" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full rounded-lg border p-2.5" />
          <button type="submit" className="w-full rounded-lg bg-emerald-600 py-2.5 text-white font-medium hover:bg-emerald-700">
            Send Message
          </button>
          {status && <p className="text-sm text-slate-700">{status}</p>}
        </form>
      </div>
    </PublicShell>
  );
}
