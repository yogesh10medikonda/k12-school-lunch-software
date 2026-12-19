'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Briefcase,
  Building2,
  CheckCircle2,
  ExternalLink,
  FileText,
  Globe,
  HelpCircle,
  Inbox,
  Layers,
  Loader2,
  Mail,
  Newspaper,
  Pencil,
  Plus,
  Quote,
  Save,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { cmsAdminApi } from '@/lib/cmsAdminApi';

const TABS = [
  { id: 'pages', label: 'Pages', hint: 'Home / About / Contact / Legal', icon: FileText },
  { id: 'services', label: 'Services', icon: Layers },
  { id: 'blogs', label: 'Blog', icon: Newspaper },
  { id: 'careers', label: 'Careers', icon: Briefcase },
  { id: 'applications', label: 'Applications', icon: Users },
  { id: 'clients', label: 'Clients & Partners', icon: Building2 },
  { id: 'testimonials', label: 'Testimonials', icon: Quote },
  { id: 'faqs', label: 'FAQs', icon: HelpCircle },
  { id: 'enquiries', label: 'Enquiries', icon: Mail },
];

const DEFAULT_PAGE_SLUGS = ['home', 'about', 'contact', 'privacy-terms'];

const LIVE_PAGE_PATHS = {
  home: '/',
  about: '/about',
  contact: '/contact',
  'privacy-terms': '/privacy-terms',
};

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

const FIELD_LABELS = {
  name: 'Name',
  summary: 'Short Summary',
  description: 'Description',
  features: 'Features (comma-separated)',
  pricingLabel: 'Pricing Label',
  imageUrl: 'Image URL',
  order: 'Display Order',
  isPublished: 'Published on live site',
  title: 'Title',
  slug: 'URL Slug (auto-generated if blank)',
  excerpt: 'Excerpt',
  content: 'Article Content',
  coverImageUrl: 'Cover Image URL',
  category: 'Category',
  author: 'Author',
  status: 'Status',
  department: 'Department',
  location: 'Location',
  employmentType: 'Employment Type',
  isActive: 'Active job listing',
  type: 'Entry Type',
  logoUrl: 'Logo URL',
  websiteUrl: 'Website URL',
  authorName: 'Author Name',
  role: 'Role / Designation',
  organization: 'Organisation / School',
  quote: 'Testimonial Quote',
  rating: 'Rating (1–5)',
  question: 'Question',
  answer: 'Answer',
};

const STATUS_STYLES = {
  new: 'border-sky-200 bg-sky-50 text-sky-800',
  reviewed: 'border-amber-200 bg-amber-50 text-amber-800',
  shortlisted: 'border-amber-200 bg-amber-50 text-amber-800',
  interview: 'border-teal-200 bg-teal-50 text-teal-800',
  resolved: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  hired: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  rejected: 'border-rose-200 bg-rose-50 text-rose-800',
  published: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  draft: 'border-amber-200 bg-amber-50 text-amber-800',
};

const INPUT_CLASS =
  'w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10';

function makeBlankPage(slug) {
  return {
    slug,
    title: slug,
    heroHeading: '',
    heroSubheading: '',
    heroMediaUrl: '',
    sections: [],
    meta: {},
  };
}

export default function AdminCmsPage() {
  const [activeTab, setActiveTab] = useState('pages');
  const [pages, setPages] = useState([]);
  const [selectedSlug, setSelectedSlug] = useState('home');
  const [pageDraft, setPageDraft] = useState(null);

  const [items, setItems] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({});
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const requestSeq = useRef(0);
  const formRef = useRef(null);

  const loadTab = useCallback(async (tab, preferredSlug = 'home') => {
    const seq = ++requestSeq.current;
    setError('');
    setMessage('');
    setEditingId(null);
    setSearchQuery('');
    setIsLoading(true);

    if (tab !== 'pages') {
      setItems([]);
      setForm(EMPTY_TEMPLATES[tab] ? { ...EMPTY_TEMPLATES[tab] } : {});
    }

    try {
      if (tab === 'pages') {
        const data = (await cmsAdminApi.getPages()) || [];
        if (seq !== requestSeq.current) return;
        setPages(data);
        const match = data.find((p) => p.slug === preferredSlug) || data[0];
        if (match) {
          setSelectedSlug(match.slug);
          setPageDraft({ ...match });
        } else {
          setSelectedSlug(preferredSlug);
          setPageDraft(makeBlankPage(preferredSlug));
        }
      } else {
        const data = (await cmsAdminApi.list(tab)) || [];
        if (seq !== requestSeq.current) return;
        setItems(data);
        setForm(EMPTY_TEMPLATES[tab] ? { ...EMPTY_TEMPLATES[tab] } : {});
      }
    } catch (err) {
      if (seq !== requestSeq.current) return;
      setError(err.message || 'Failed to load CMS data.');
    } finally {
      if (seq === requestSeq.current) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadTab(activeTab, selectedSlug);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const availableSlugs = useMemo(
    () =>
      Array.from(
        new Set([...DEFAULT_PAGE_SLUGS, ...pages.map((p) => p.slug).filter(Boolean)])
      ),
    [pages]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => {
      const haystack = [
        item.name,
        item.title,
        item.authorName,
        item.question,
        item.summary,
        item.excerpt,
        item.department,
        item.organization,
        item.applicantName,
        item.email,
        item.subject,
        item.message,
        item.category,
        item.status,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [items, searchQuery]);

  async function handleSavePage(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setIsSaving(true);
    try {
      const updated = await cmsAdminApi.savePage(selectedSlug, pageDraft);
      setPageDraft(updated);
      setPages((prev) => {
        const exists = prev.some((p) => p.slug === selectedSlug);
        return exists
          ? prev.map((p) => (p.slug === selectedSlug ? updated : p))
          : [...prev, updated];
      });
      setMessage('Page updated live on website.');
    } catch (err) {
      setError(err.message || 'Could not save page changes.');
    } finally {
      setIsSaving(false);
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
      {
        heading: 'New Section',
        body: '',
        imageUrl: '',
        order: (pageDraft.sections?.length || 0) + 1,
      },
    ];
    setPageDraft({ ...pageDraft, sections });
  }

  function moveSection(idx, direction) {
    const sections = [...(pageDraft.sections || [])];
    const target = idx + direction;
    if (target < 0 || target >= sections.length) return;
    [sections[idx], sections[target]] = [sections[target], sections[idx]];
    setPageDraft({
      ...pageDraft,
      sections: sections.map((sec, i) => ({ ...sec, order: i + 1 })),
    });
  }

  function removeSection(idx) {
    const sections = (pageDraft.sections || [])
      .filter((_, i) => i !== idx)
      .map((sec, i) => ({ ...sec, order: i + 1 }));
    setPageDraft({ ...pageDraft, sections });
  }

  async function handleSaveItem(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setIsSaving(true);
    try {
      const payload = { ...form };
      if (activeTab === 'services' && typeof payload.features === 'string') {
        payload.features = payload.features
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
      }
      if ('order' in payload && payload.order !== '') {
        payload.order = Number(payload.order) || 0;
      }
      if ('rating' in payload && payload.rating !== '') {
        payload.rating = Math.min(5, Math.max(1, Number(payload.rating) || 5));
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
        setMessage('Item updated successfully.');
      } else {
        await cmsAdminApi.create(activeTab, payload);
        setMessage('Item created successfully.');
      }
      setEditingId(null);
      setForm({ ...EMPTY_TEMPLATES[activeTab] });
      const refreshed = await cmsAdminApi.list(activeTab);
      setItems(refreshed || []);
    } catch (err) {
      setError(err.message || 'Could not save item.');
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this item?')) return;
    setError('');
    try {
      await cmsAdminApi.remove(activeTab, id);
      setItems((prev) => prev.filter((item) => item._id !== id));
      if (editingId === id) {
        setEditingId(null);
        setForm(EMPTY_TEMPLATES[activeTab] ? { ...EMPTY_TEMPLATES[activeTab] } : {});
      }
      setMessage('Item deleted.');
    } catch (err) {
      setError(err.message || 'Could not delete item.');
    }
  }

  async function handleStatusChange(resource, id, status) {
    setError('');
    try {
      await cmsAdminApi.update(resource, id, { status });
      setItems((prev) => prev.map((it) => (it._id === id ? { ...it, status } : it)));
      setMessage('Status updated.');
    } catch (err) {
      setError(err.message || 'Could not update status.');
    }
  }

  function startEdit(item) {
    setEditingId(item._id);
    const next = { ...item };
    if (activeTab === 'services' && Array.isArray(next.features)) {
      next.features = next.features.join(', ');
    }
    setForm(next);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const activeTabMeta = TABS.find((t) => t.id === activeTab);

  return (
    <div className="mx-auto w-full min-w-0 max-w-7xl space-y-6">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 p-6 text-white shadow-xl sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-emerald-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(rgba(167, 243, 208, 0.35) 1px, transparent 1px)',
            backgroundSize: '26px 26px',
          }}
        />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-200">
              <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
              Live Website Manager
            </span>
            <h1 className="break-words text-[clamp(1.4rem,3vw,2rem)] font-extrabold tracking-tight">
              Website CMS Admin Panel
            </h1>
            <p className="max-w-2xl break-words text-xs text-slate-300 sm:text-sm">
              Updates saved here reflect immediately on the live NutriKitchen
              website.
            </p>
          </div>

          <Link
            href="/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-white/15"
          >
            <Globe className="h-4 w-4 text-emerald-300" aria-hidden="true" />
            <span>Open Live Website</span>
            <ExternalLink className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="rounded-2xl border border-slate-200/90 bg-white/90 p-2.5 shadow-sm backdrop-blur-md">
        <div
          role="tablist"
          aria-label="CMS Sections"
          className="flex flex-wrap gap-2"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  isSelected
                    ? 'bg-gradient-to-r from-emerald-700 to-teal-700 text-white shadow-md shadow-emerald-700/20'
                    : 'bg-slate-100/80 text-slate-700 hover:bg-emerald-50 hover:text-emerald-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Alerts */}
      {error && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 shadow-sm"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="break-words">{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError('')}
            aria-label="Dismiss error"
            className="rounded-lg p-1 text-rose-500 hover:bg-rose-100 hover:text-rose-700"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {message && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 shadow-sm"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span className="break-words">{message}</span>
          </div>
          <button
            type="button"
            onClick={() => setMessage('')}
            aria-label="Dismiss notice"
            className="rounded-lg p-1 text-emerald-600 hover:bg-emerald-100 hover:text-emerald-800"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Loading Indicator */}
      {isLoading && (
        <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-slate-200/80 bg-white/90 py-12 text-sm font-medium text-slate-600 shadow-sm">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-600" aria-hidden="true" />
          <span>Loading {activeTabMeta?.label || activeTab}...</span>
        </div>
      )}

      {/* PAGES EDITOR */}
      {!isLoading && activeTab === 'pages' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {availableSlugs.map((slug) => (
                <button
                  key={slug}
                  type="button"
                  onClick={() => {
                    setSelectedSlug(slug);
                    const found = pages.find((p) => p.slug === slug);
                    setPageDraft(found ? { ...found } : makeBlankPage(slug));
                  }}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-semibold capitalize transition ${
                    selectedSlug === slug
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-900 shadow-sm ring-2 ring-emerald-500/15'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:text-emerald-800'
                  }`}
                >
                  {slug.replace('-', ' & ')}
                </button>
              ))}
            </div>

            {LIVE_PAGE_PATHS[selectedSlug] && (
              <Link
                href={LIVE_PAGE_PATHS[selectedSlug]}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-700 shadow-sm transition hover:border-emerald-300 hover:bg-emerald-50"
              >
                <span>View live /{selectedSlug === 'home' ? '' : selectedSlug}</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            )}
          </div>

          {pageDraft && (
            <form
              onSubmit={handleSavePage}
              className="space-y-6 rounded-3xl border border-slate-200/90 bg-white/95 p-5 shadow-sm backdrop-blur-md sm:p-7"
            >
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="min-w-0 space-y-1.5">
                  <label htmlFor="page-title" className="block text-xs font-semibold text-slate-700">
                    Page Title
                  </label>
                  <input
                    id="page-title"
                    placeholder="Page Title"
                    value={pageDraft.title || ''}
                    onChange={(e) => setPageDraft({ ...pageDraft, title: e.target.value })}
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="min-w-0 space-y-1.5">
                  <label htmlFor="page-hero-media" className="block text-xs font-semibold text-slate-700">
                    Hero Media / Banner URL
                  </label>
                  <input
                    id="page-hero-media"
                    placeholder="https://..."
                    value={pageDraft.heroMediaUrl || ''}
                    onChange={(e) =>
                      setPageDraft({ ...pageDraft, heroMediaUrl: e.target.value })
                    }
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              {pageDraft.heroMediaUrl && (
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-2">
                  <img
                    src={pageDraft.heroMediaUrl}
                    alt={pageDraft.title || selectedSlug}
                    className="max-h-52 w-full rounded-xl object-cover"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="page-hero-heading" className="block text-xs font-semibold text-slate-700">
                  Hero Heading
                </label>
                <input
                  id="page-hero-heading"
                  placeholder="Hero Heading"
                  value={pageDraft.heroHeading || ''}
                  onChange={(e) =>
                    setPageDraft({ ...pageDraft, heroHeading: e.target.value })
                  }
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="page-hero-subheading" className="block text-xs font-semibold text-slate-700">
                  Hero Subheading
                </label>
                <textarea
                  id="page-hero-subheading"
                  rows={2}
                  placeholder="Hero Subheading"
                  value={pageDraft.heroSubheading || ''}
                  onChange={(e) =>
                    setPageDraft({ ...pageDraft, heroSubheading: e.target.value })
                  }
                  className={INPUT_CLASS}
                />
              </div>

              {selectedSlug === 'contact' && (
                <div className="space-y-3 rounded-2xl border border-emerald-200/70 bg-emerald-50/40 p-4 sm:p-5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                    Contact Metadata
                  </h3>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div className="min-w-0 space-y-1">
                      <label htmlFor="meta-email" className="block text-xs font-semibold text-slate-700">
                        Support Email
                      </label>
                      <input
                        id="meta-email"
                        placeholder="support@nutrikitchen.cv"
                        value={pageDraft.meta?.email || ''}
                        onChange={(e) =>
                          setPageDraft({
                            ...pageDraft,
                            meta: { ...(pageDraft.meta || {}), email: e.target.value },
                          })
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <label htmlFor="meta-address" className="block text-xs font-semibold text-slate-700">
                        Business Address
                      </label>
                      <input
                        id="meta-address"
                        placeholder="Business Address"
                        value={pageDraft.meta?.address || ''}
                        onChange={(e) =>
                          setPageDraft({
                            ...pageDraft,
                            meta: { ...(pageDraft.meta || {}), address: e.target.value },
                          })
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div className="min-w-0 space-y-1 md:col-span-2">
                      <label htmlFor="meta-hours" className="block text-xs font-semibold text-slate-700">
                        Support Hours
                      </label>
                      <input
                        id="meta-hours"
                        placeholder="Mon–Fri, 9:00 AM – 6:00 PM IST"
                        value={pageDraft.meta?.supportHours || ''}
                        onChange={(e) =>
                          setPageDraft({
                            ...pageDraft,
                            meta: {
                              ...(pageDraft.meta || {}),
                              supportHours: e.target.value,
                            },
                          })
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Content Sections */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Content Sections ({(pageDraft.sections || []).length})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Ordered top to bottom on the live page.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addSection}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add Section
                  </button>
                </div>

                {(pageDraft.sections || []).length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center text-xs text-slate-500">
                    No sections yet. Click &ldquo;Add Section&rdquo; to add content
                    blocks to this page.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {(pageDraft.sections || []).map((sec, idx) => (
                      <div
                        key={sec._id || idx}
                        className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-[11px] font-bold text-emerald-800">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <input
                            placeholder="Section Heading"
                            value={sec.heading || ''}
                            onChange={(e) =>
                              updateSection(idx, 'heading', e.target.value)
                            }
                            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
                          />
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => moveSection(idx, -1)}
                              disabled={idx === 0}
                              aria-label="Move section up"
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:bg-slate-100 disabled:opacity-40"
                            >
                              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveSection(idx, 1)}
                              disabled={idx === pageDraft.sections.length - 1}
                              aria-label="Move section down"
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:bg-slate-100 disabled:opacity-40"
                            >
                              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeSection(idx)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span className="hidden sm:inline">Remove</span>
                            </button>
                          </div>
                        </div>

                        <textarea
                          rows={3}
                          placeholder="Section Content"
                          value={sec.body || ''}
                          onChange={(e) => updateSection(idx, 'body', e.target.value)}
                          className={INPUT_CLASS}
                        />

                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                          <input
                            placeholder="Section Image URL (optional)"
                            value={sec.imageUrl || ''}
                            onChange={(e) =>
                              updateSection(idx, 'imageUrl', e.target.value)
                            }
                            className={INPUT_CLASS}
                          />
                          {sec.imageUrl && (
                            <img
                              src={sec.imageUrl}
                              alt={sec.heading || 'Section preview'}
                              className="h-12 w-20 shrink-0 rounded-lg border border-slate-200 object-cover"
                            />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 px-6 py-2.5 text-sm font-semibold text-white shadow-md shadow-emerald-700/20 transition hover:from-emerald-800 hover:to-teal-800 disabled:opacity-60"
                >
                  {isSaving ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Save className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>{isSaving ? 'Saving...' : 'Save Page Changes'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* INBOXES (ENQUIRIES & JOB APPLICATIONS) */}
      {!isLoading && (activeTab === 'enquiries' || activeTab === 'applications') && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-semibold text-slate-600">
              Showing {filteredItems.length} of {items.length} submissions
            </p>
            <div className="relative w-full sm:w-72">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                placeholder="Filter submissions..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-800 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
              />
            </div>
          </div>

          {filteredItems.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white/80 p-10 text-center">
              <Inbox className="mx-auto h-9 w-9 text-slate-400" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-slate-700">
                No submissions found
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {searchQuery
                  ? 'Try clearing the filter text.'
                  : 'New website submissions will appear here.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredItems.map((item) => {
                const status = item.status || 'new';
                return (
                  <div
                    key={item._id}
                    className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white/95 p-5 shadow-sm transition hover:border-emerald-200"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="break-words font-bold text-slate-900">
                          {activeTab === 'enquiries'
                            ? item.name
                            : item.applicantName}
                        </p>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                            STATUS_STYLES[status] ||
                            'border-slate-200 bg-slate-100 text-slate-700'
                          }`}
                        >
                          {status}
                        </span>
                      </div>

                      <a
                        href={`mailto:${item.email}`}
                        className="inline-block break-all text-xs font-medium text-emerald-700 hover:underline"
                      >
                        {item.email}
                      </a>

                      {activeTab === 'enquiries' ? (
                        <>
                          {item.subject && (
                            <p className="break-words pt-1 font-semibold text-slate-800">
                              {item.subject}
                            </p>
                          )}
                          <p className="break-words whitespace-pre-line text-slate-600 leading-relaxed">
                            {item.message}
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="break-words pt-1 text-slate-800">
                            <span className="font-semibold">Role:</span>{' '}
                            {item.jobId?.title || 'Job Opening'}
                          </p>
                          {item.resumeUrl && (
                            <a
                              href={item.resumeUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
                            >
                              <span>View Resume</span>
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                          )}
                          {item.coverNote && (
                            <p className="break-words whitespace-pre-line text-slate-600 leading-relaxed">
                              {item.coverNote}
                            </p>
                          )}
                        </>
                      )}
                    </div>

                    <select
                      aria-label="Update submission status"
                      value={status}
                      onChange={(e) =>
                        handleStatusChange(activeTab, item._id, e.target.value)
                      }
                      className="h-10 shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/15"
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
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* GENERIC CRUD COLLECTIONS */}
      {!isLoading && EMPTY_TEMPLATES[activeTab] && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Form Column */}
          <form
            ref={formRef}
            onSubmit={handleSaveItem}
            className="h-fit space-y-4 rounded-3xl border border-slate-200/90 bg-white/95 p-5 shadow-sm backdrop-blur-md sm:p-6 xl:col-span-5"
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">
                {editingId
                  ? `Edit ${activeTabMeta?.label || activeTab}`
                  : `Add New (${activeTabMeta?.label || activeTab})`}
              </h2>
              {editingId && (
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-amber-200">
                  Editing
                </span>
              )}
            </div>

            {Object.keys(EMPTY_TEMPLATES[activeTab]).map((key) => {
              const val = form[key] ?? '';
              const label = FIELD_LABELS[key] || key;
              const fieldId = `${activeTab}-${key}`;

              if (typeof EMPTY_TEMPLATES[activeTab][key] === 'boolean') {
                return (
                  <label
                    key={key}
                    htmlFor={fieldId}
                    className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-slate-800 transition hover:border-emerald-300"
                  >
                    <input
                      id={fieldId}
                      type="checkbox"
                      checked={Boolean(val)}
                      onChange={(e) =>
                        setForm({ ...form, [key]: e.target.checked })
                      }
                      className="h-4 w-4 shrink-0 accent-emerald-700"
                    />
                    <span>{label}</span>
                  </label>
                );
              }

              if (activeTab === 'blogs' && key === 'status') {
                return (
                  <div key={key} className="space-y-1.5">
                    <label
                      htmlFor={fieldId}
                      className="block text-xs font-semibold text-slate-700"
                    >
                      {label}
                    </label>
                    <select
                      id={fieldId}
                      value={val || 'published'}
                      onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                      className={INPUT_CLASS}
                    >
                      <option value="published">published</option>
                      <option value="draft">draft</option>
                    </select>
                  </div>
                );
              }

              if (activeTab === 'clients' && key === 'type') {
                return (
                  <div key={key} className="space-y-1.5">
                    <label
                      htmlFor={fieldId}
                      className="block text-xs font-semibold text-slate-700"
                    >
                      {label}
                    </label>
                    <select
                      id={fieldId}
                      value={val || 'client'}
                      onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                      className={INPUT_CLASS}
                    >
                      <option value="client">client</option>
                      <option value="partner">partner</option>
                    </select>
                  </div>
                );
              }

              if (['description', 'content', 'quote', 'answer'].includes(key)) {
                return (
                  <div key={key} className="space-y-1.5">
                    <label
                      htmlFor={fieldId}
                      className="block text-xs font-semibold text-slate-700"
                    >
                      {label}
                    </label>
                    <textarea
                      id={fieldId}
                      rows={key === 'content' ? 6 : 3}
                      placeholder={label}
                      value={val}
                      onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                      className={INPUT_CLASS}
                    />
                  </div>
                );
              }

              const isNumeric = key === 'order' || key === 'rating';
              const isImageField = ['imageUrl', 'coverImageUrl', 'logoUrl'].includes(key);

              return (
                <div key={key} className="space-y-1.5">
                  <label
                    htmlFor={fieldId}
                    className="block text-xs font-semibold text-slate-700"
                  >
                    {label}
                  </label>
                  <input
                    id={fieldId}
                    type={isNumeric ? 'number' : 'text'}
                    min={key === 'rating' ? 1 : undefined}
                    max={key === 'rating' ? 5 : undefined}
                    placeholder={
                      key === 'features' ? 'e.g. Menu Planning, Allergy Tracking' : label
                    }
                    value={val}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        [key]: isNumeric ? e.target.value : e.target.value,
                      })
                    }
                    className={INPUT_CLASS}
                  />
                  {isImageField && val && (
                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-1.5">
                      <img
                        src={val}
                        alt={label}
                        className="h-24 w-full rounded-lg object-contain"
                      />
                    </div>
                  )}
                </div>
              );
            })}

            <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-emerald-700/20 transition hover:from-emerald-800 hover:to-teal-800 disabled:opacity-60"
              >
                {isSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : editingId ? (
                  <Save className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Plus className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{isSaving ? 'Saving...' : editingId ? 'Update' : 'Create'}</span>
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setForm({ ...EMPTY_TEMPLATES[activeTab] });
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          {/* Items List Column */}
          <div className="min-w-0 space-y-4 xl:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-semibold text-slate-600">
                {filteredItems.length} of {items.length} items
              </p>
              <div className="relative w-full sm:w-64">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  placeholder={`Search ${activeTabMeta?.label || activeTab}...`}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-800 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                />
              </div>
            </div>

            {filteredItems.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-white/80 p-10 text-center">
                <Layers className="mx-auto h-9 w-9 text-slate-400" aria-hidden="true" />
                <p className="mt-3 text-sm font-semibold text-slate-700">
                  No entries yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Use the form to add your first {activeTabMeta?.label || activeTab} entry.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredItems.map((item) => {
                  const thumb = item.coverImageUrl || item.imageUrl || item.logoUrl;
                  const title =
                    item.name || item.title || item.authorName || item.question;
                  const subtitle =
                    item.summary ||
                    item.excerpt ||
                    item.department ||
                    item.quote ||
                    item.answer ||
                    item.type;
                  const isSelected = editingId === item._id;

                  return (
                    <div
                      key={item._id}
                      className={`flex flex-wrap items-start justify-between gap-4 rounded-2xl border bg-white/95 p-4 shadow-sm transition ${
                        isSelected
                          ? 'border-emerald-500 ring-2 ring-emerald-500/15'
                          : 'border-slate-200/90 hover:border-emerald-200'
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        {thumb && (
                          <img
                            src={thumb}
                            alt={title || 'Thumbnail'}
                            className="h-12 w-12 shrink-0 rounded-xl border border-slate-200 bg-slate-50 object-cover"
                          />
                        )}
                        <div className="min-w-0 space-y-1 text-sm">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="break-words font-bold text-slate-900">
                              {title}
                            </p>
                            {item.status && (
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  STATUS_STYLES[item.status] ||
                                  'border-slate-200 bg-slate-100 text-slate-600'
                                }`}
                              >
                                {item.status}
                              </span>
                            )}
                            {typeof item.isPublished === 'boolean' && (
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  item.isPublished
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                    : 'border-slate-200 bg-slate-100 text-slate-600'
                                }`}
                              >
                                {item.isPublished ? 'Live' : 'Hidden'}
                              </span>
                            )}
                            {typeof item.isActive === 'boolean' && (
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  item.isActive
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                    : 'border-slate-200 bg-slate-100 text-slate-600'
                                }`}
                              >
                                {item.isActive ? 'Active' : 'Closed'}
                              </span>
                            )}
                          </div>
                          {subtitle && (
                            <p className="line-clamp-2 break-words text-xs text-slate-500">
                              {subtitle}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {activeTab === 'blogs' &&
                          item.slug &&
                          item.status === 'published' && (
                            <Link
                              href={`/blog/${item.slug}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-emerald-300 hover:text-emerald-800"
                            >
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                              <span>View</span>
                            </Link>
                          )}
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
                        >
                          <Pencil className="h-3 w-3" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item._id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
