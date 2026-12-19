'use client';

import { useEffect, useState } from 'react';
import { cmsAdminApi } from '@/lib/cmsAdminApi';

const TABS = [
  { id: 'pages', label: 'Pages (Home / About / Contact / Legal)' },
  { id: 'services', label: 'Services' },
  { id: 'blogs', label: 'Blog' },
  { id: 'careers', label: 'Careers' },
  { id: 'applications', label: 'Applications' },
  { id: 'clients', label: 'Clients & Partners' },
  { id: 'testimonials', label: 'Testimonials' },
  { id: 'faqs', label: 'FAQs' },
  { id: 'enquiries', label: 'Enquiries' },
];

const EMPTY_TEMPLATES = {
  services: {
    name: '',
    summary: '',
    description: '',
    features: '',
    pricingLabel: '',
    imageUrl: '',
    order: 0,
    isPublished: true,
  },
  blogs: {
    title: '',
    slug: '',
    excerpt: '',
    content: '',
    coverImageUrl: '',
    category: 'Insights',
    author: 'Ricoz Private Limited',
    status: 'published',
  },
  careers: {
    title: '',
    department: 'Engineering',
    location: 'Remote / Hybrid',
    employmentType: 'Full-time',
    description: '',
    isActive: true,
  },
  clients: {
    name: '',
    type: 'client',
    logoUrl: '',
    websiteUrl: '',
    description: '',
    order: 0,
    isPublished: true,
  },
  testimonials: {
    authorName: '',
    role: '',
    organization: '',
    quote: '',
    rating: 5,
    isPublished: true,
  },
  faqs: {
    question: '',
    answer: '',
    category: 'General',
    order: 0,
    isPublished: true,
  },
};

export default function AdminCmsPage() {
  const [activeTab, setActiveTab] = useState('pages');
  const [pages, setPages] = useState([]);
  const [selectedSlug, setSelectedSlug] = useState('home');
  const [pageDraft, setPageDraft] = useState(null);

  const [items, setItems] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({});
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function loadTab(tab) {
    setError('');
    setMessage('');
    setEditingId(null);
    try {
      if (tab === 'pages') {
        const data = (await cmsAdminApi.getPages()) || [];
        setPages(data);
        const match = data.find((p) => p.slug === selectedSlug) || data[0];
        if (match) {
          setSelectedSlug(match.slug);
          setPageDraft({ ...match });
        }
      } else {
        const data = (await cmsAdminApi.list(tab)) || [];
        setItems(data);
        setForm(EMPTY_TEMPLATES[tab] ? { ...EMPTY_TEMPLATES[tab] } : {});
      }
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadTab(activeTab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  async function handleSavePage(e) {
    e.preventDefault();
    setError('');
    setMessage('Saving...');
    try {
      const updated = await cmsAdminApi.savePage(selectedSlug, pageDraft);
      setPageDraft(updated);
      setPages((prev) => prev.map((p) => (p.slug === selectedSlug ? updated : p)));
      setMessage('Page updated live on website.');
    } catch (err) {
      setError(err.message);
      setMessage('');
    }
  }

  function updateSection(idx, field, value) {
    const sections = [...(pageDraft.sections || [])];
    sections[idx] = { ...sections[idx], [field]: value };
    setPageDraft({ ...pageDraft, sections });
  }

  function addSection() {
    const sections = [
      ...(pageDraft.sections || []),
      { heading: 'New Section', body: '', imageUrl: '', order: (pageDraft.sections?.length || 0) + 1 },
    ];
    setPageDraft({ ...pageDraft, sections });
  }

  function removeSection(idx) {
    const sections = (pageDraft.sections || []).filter((_, i) => i !== idx);
    setPageDraft({ ...pageDraft, sections });
  }

  async function handleSaveItem(e) {
    e.preventDefault();
    setError('');
    setMessage('Saving...');
    try {
      const payload = { ...form };
      if (activeTab === 'services' && typeof payload.features === 'string') {
        payload.features = payload.features
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
      }
      if (activeTab === 'blogs') {
        if (!payload.slug && payload.title) {
          payload.slug = payload.title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/(^-|-$)/g, '');
        }
        if (payload.status === 'published' && !payload.publishedAt) {
          payload.publishedAt = new Date().toISOString();
        }
      }

      if (editingId) {
        await cmsAdminApi.update(activeTab, editingId, payload);
        setMessage('Item updated.');
      } else {
        await cmsAdminApi.create(activeTab, payload);
        setMessage('Item created.');
      }
      setEditingId(null);
      setForm({ ...EMPTY_TEMPLATES[activeTab] });
      const refreshed = await cmsAdminApi.list(activeTab);
      setItems(refreshed || []);
    } catch (err) {
      setError(err.message);
      setMessage('');
    }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this item?')) return;
    try {
      await cmsAdminApi.remove(activeTab, id);
      setItems((prev) => prev.filter((item) => item._id !== id));
      setMessage('Deleted.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleStatusChange(resource, id, status) {
    try {
      await cmsAdminApi.update(resource, id, { status });
      setItems((prev) => prev.map((it) => (it._id === id ? { ...it, status } : it)));
      setMessage('Status updated.');
    } catch (err) {
      setError(err.message);
    }
  }

  function startEdit(item) {
    setEditingId(item._id);
    const next = { ...item };
    if (activeTab === 'services' && Array.isArray(next.features)) {
      next.features = next.features.join(', ');
    }
    setForm(next);
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Website CMS Admin Panel</h1>
        <p className="text-sm text-slate-600">
          Updates saved here reflect immediately on the live NutriKitchen website.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
              activeTab === tab.id
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700">{error}</div>}
      {message && <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-700">{message}</div>}

      {/* PAGES EDITOR */}
      {activeTab === 'pages' && (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2">
            {['home', 'about', 'contact', 'privacy-terms'].map((slug) => (
              <button
                key={slug}
                onClick={() => {
                  setSelectedSlug(slug);
                  const found = pages.find((p) => p.slug === slug);
                  setPageDraft(
                    found
                      ? { ...found }
                      : { slug, title: slug, heroHeading: '', heroSubheading: '', heroMediaUrl: '', sections: [], meta: {} }
                  );
                }}
                className={`px-3 py-1.5 rounded border text-sm ${
                  selectedSlug === slug
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800 font-medium'
                    : 'border-slate-200 text-slate-700'
                }`}
              >
                {slug}
              </button>
            ))}
          </div>

          {pageDraft && (
            <form onSubmit={handleSavePage} className="space-y-4 rounded-xl border border-slate-200 p-6 bg-white">
              <div className="grid gap-4 md:grid-cols-2">
                <input
                  placeholder="Page Title"
                  value={pageDraft.title || ''}
                  onChange={(e) => setPageDraft({ ...pageDraft, title: e.target.value })}
                  className="rounded-lg border p-2.5 text-sm"
                />
                <input
                  placeholder="Hero Media / Banner URL"
                  value={pageDraft.heroMediaUrl || ''}
                  onChange={(e) => setPageDraft({ ...pageDraft, heroMediaUrl: e.target.value })}
                  className="rounded-lg border p-2.5 text-sm"
                />
              </div>

              <input
                placeholder="Hero Heading"
                value={pageDraft.heroHeading || ''}
                onChange={(e) => setPageDraft({ ...pageDraft, heroHeading: e.target.value })}
                className="w-full rounded-lg border p-2.5 text-sm"
              />
              <textarea
                rows={2}
                placeholder="Hero Subheading"
                value={pageDraft.heroSubheading || ''}
                onChange={(e) => setPageDraft({ ...pageDraft, heroSubheading: e.target.value })}
                className="w-full rounded-lg border p-2.5 text-sm"
              />

              {selectedSlug === 'contact' && (
                <div className="grid gap-3 md:grid-cols-2 rounded-lg bg-slate-50 p-4">
                  <input
                    placeholder="Support Email (e.g. support@nutrikitchen.cv)"
                    value={pageDraft.meta?.email || ''}
                    onChange={(e) => setPageDraft({ ...pageDraft, meta: { ...pageDraft.meta, email: e.target.value } })}
                    className="rounded-lg border p-2 text-sm bg-white"
                  />
                  <input
                    placeholder="Business Address"
                    value={pageDraft.meta?.address || ''}
                    onChange={(e) => setPageDraft({ ...pageDraft, meta: { ...pageDraft.meta, address: e.target.value } })}
                    className="rounded-lg border p-2 text-sm bg-white"
                  />
                  <input
                    placeholder="Support Hours"
                    value={pageDraft.meta?.supportHours || ''}
                    onChange={(e) => setPageDraft({ ...pageDraft, meta: { ...pageDraft.meta, supportHours: e.target.value } })}
                    className="rounded-lg border p-2 text-sm bg-white"
                  />
                </div>
              )}

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm">Content Sections</h3>
                  <button type="button" onClick={addSection} className="text-xs px-3 py-1 rounded bg-slate-800 text-white">
                    + Add Section
                  </button>
                </div>

                {(pageDraft.sections || []).map((sec, idx) => (
                  <div key={idx} className="rounded-lg border border-slate-200 p-4 space-y-2">
                    <div className="flex gap-2">
                      <input
                        placeholder="Section Heading"
                        value={sec.heading || ''}
                        onChange={(e) => updateSection(idx, 'heading', e.target.value)}
                        className="flex-1 rounded border p-2 text-sm"
                      />
                      <button type="button" onClick={() => removeSection(idx)} className="text-xs text-red-600 px-2">
                        Remove
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      placeholder="Section Content"
                      value={sec.body || ''}
                      onChange={(e) => updateSection(idx, 'body', e.target.value)}
                      className="w-full rounded border p-2 text-sm"
                    />
                    <input
                      placeholder="Section Image URL (optional)"
                      value={sec.imageUrl || ''}
                      onChange={(e) => updateSection(idx, 'imageUrl', e.target.value)}
                      className="w-full rounded border p-2 text-sm"
                    />
                  </div>
                ))}
              </div>

              <button type="submit" className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-700">
                Save Page Changes
              </button>
            </form>
          )}
        </div>
      )}

      {/* INBOXES (ENQUIRIES & JOB APPLICATIONS) */}
      {(activeTab === 'enquiries' || activeTab === 'applications') && (
        <div className="space-y-3">
          {items.length === 0 && <p className="text-sm text-slate-500">No submissions yet.</p>}
          {items.map((item) => (
            <div key={item._id} className="rounded-xl border border-slate-200 p-4 bg-white flex flex-wrap justify-between gap-4">
              <div className="space-y-1 text-sm">
                <p className="font-semibold text-slate-900">
                  {activeTab === 'enquiries' ? item.name : item.applicantName}{' '}
                  <span className="font-normal text-slate-500">({item.email})</span>
                </p>
                {activeTab === 'enquiries' ? (
                  <>
                    <p className="text-slate-700 font-medium">{item.subject}</p>
                    <p className="text-slate-600">{item.message}</p>
                  </>
                ) : (
                  <>
                    <p className="text-slate-700">Role: {item.jobId?.title || 'Job Opening'}</p>
                    {item.resumeUrl && (
                      <a href={item.resumeUrl} target="_blank" rel="noreferrer" className="text-emerald-700 underline">
                        View Resume
                      </a>
                    )}
                    <p className="text-slate-600">{item.coverNote}</p>
                  </>
                )}
              </div>

              <select
                value={item.status || 'new'}
                onChange={(e) => handleStatusChange(activeTab, item._id, e.target.value)}
                className="h-9 rounded-lg border px-2 text-sm"
              >
                {activeTab === 'enquiries' ? (
                  <>
                    <option value="new">new</option>
                    <option value="reviewed">reviewed</option>
                    <option value="resolved">resolved</option>
                  </>
                ) : (
                  <>
                    <option value="new">new</option>
                    <option value="shortlisted">shortlisted</option>
                    <option value="interview">interview</option>
                    <option value="hired">hired</option>
                    <option value="rejected">rejected</option>
                  </>
                )}
              </select>
            </div>
          ))}
        </div>
      )}

      {/* GENERIC CRUD COLLECTIONS */}
      {EMPTY_TEMPLATES[activeTab] && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form onSubmit={handleSaveItem} className="rounded-xl border border-slate-200 p-5 bg-white space-y-3 h-fit">
            <h2 className="font-semibold text-base">
              {editingId ? `Edit ${activeTab}` : `Add New (${activeTab})`}
            </h2>

            {Object.keys(EMPTY_TEMPLATES[activeTab]).map((key) => {
              const val = form[key] ?? '';
              if (typeof EMPTY_TEMPLATES[activeTab][key] === 'boolean') {
                return (
                  <label key={key} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={Boolean(val)}
                      onChange={(e) => setForm({ ...form, [key]: e.target.checked })}
                    />
                    {key}
                  </label>
                );
              }
              if (['description', 'content', 'quote', 'answer'].includes(key)) {
                return (
                  <textarea
                    key={key}
                    rows={3}
                    placeholder={key}
                    value={val}
                    onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                    className="w-full rounded-lg border p-2 text-sm"
                  />
                );
              }
              return (
                <input
                  key={key}
                  placeholder={key === 'features' ? 'features (comma separated)' : key}
                  value={val}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                  className="w-full rounded-lg border p-2 text-sm"
                />
              );
            })}

            <div className="flex gap-2">
              <button type="submit" className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white">
                {editingId ? 'Update' : 'Create'}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setForm({ ...EMPTY_TEMPLATES[activeTab] });
                  }}
                  className="rounded-lg border px-4 py-2 text-sm"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="space-y-3">
            {items.map((item) => (
              <div key={item._id} className="rounded-xl border border-slate-200 p-4 bg-white flex justify-between items-start gap-3">
                <div className="text-sm">
                  <p className="font-semibold text-slate-900">
                    {item.name || item.title || item.authorName || item.question}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                    {item.summary || item.excerpt || item.department || item.quote || item.answer || item.type}
                  </p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button onClick={() => startEdit(item)} className="text-xs text-emerald-700 font-medium">
                    Edit
                  </button>
                  <button onClick={() => handleDelete(item._id)} className="text-xs text-red-600 font-medium">
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
