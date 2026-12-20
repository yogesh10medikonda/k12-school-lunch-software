// src/app/reports/admin-analytics/page.tsx
'use client';

import * as React from 'react';
import {
  BarChart3,
  Users,
  Mail,
  Sparkles,
  UtensilsCrossed,
  MessageSquare,
  RefreshCw,
  Download,
  AlertCircle,
  CheckCircle2,
  Clock,
  Star,
  ShieldAlert,
  X,
  Loader2,
} from 'lucide-react';
import { apiClient } from '@/lib/api/client';
import { useRole } from '@/lib/auth/roles';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

type WindowDays = 7 | 30 | 90;
type FeedbackStatus = 'new' | 'reviewed' | 'resolved';
type FeedbackFilter = 'all' | FeedbackStatus;

interface EventCountRow {
  _id: string;
  count: number;
}

interface DailyAcquisitionApiRow {
  _id: {
    day: string;
    eventName: 'sign_up' | 'contact_submit';
  };
  count: number;
}

interface AdminSummaryResponse {
  windowDays: number;
  totalsByEvent: EventCountRow[];
  dailyAcquisition: DailyAcquisitionApiRow[];
  topSources: EventCountRow[];
  openFeedback: number;
}

interface FeedbackItem {
  _id: string;
  category: 'bug' | 'feature' | 'usability' | 'general';
  rating: number;
  message: string;
  pagePath?: string;
  role?: string;
  status: FeedbackStatus;
  createdAt: string;
}

interface DailyBucket {
  day: string;
  signUps: number;
  contacts: number;
}

const WINDOW_OPTIONS: WindowDays[] = [7, 30, 90];

const CATEGORY_LABELS: Record<FeedbackItem['category'], string> = {
  bug: 'Bug report',
  feature: 'Feature request',
  usability: 'Usability',
  general: 'General',
};

const CATEGORY_STYLES: Record<FeedbackItem['category'], string> = {
  bug: 'border-rose-200 bg-rose-50 text-rose-700',
  feature: 'border-sky-200 bg-sky-50 text-sky-700',
  usability: 'border-amber-200 bg-amber-50 text-amber-800',
  general: 'border-slate-200 bg-slate-100 text-slate-700',
};

const STATUS_STYLES: Record<FeedbackStatus, string> = {
  new: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  reviewed: 'border-sky-200 bg-sky-50 text-sky-800',
  resolved: 'border-slate-200 bg-slate-100 text-slate-700',
};

function getIstDateKey(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function formatDayKey(key: string, includeYear = false): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return key;
  const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    ...(includeYear ? { year: 'numeric' } : {}),
  });
}

function formatIstDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export default function AdminAnalyticsPage() {
  const { hasPermission, isReady } = useRole();
  const isAdmin = hasPermission('manage_settings');

  const [windowDays, setWindowDays] = React.useState<WindowDays>(30);
  const [summary, setSummary] = React.useState<AdminSummaryResponse | null>(null);
  const [feedback, setFeedback] = React.useState<FeedbackItem[]>([]);
  const [feedbackFilter, setFeedbackFilter] = React.useState<FeedbackFilter>('all');
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [busyFeedbackId, setBusyFeedbackId] = React.useState<string | null>(null);
  const [showZeroDays, setShowZeroDays] = React.useState(false);

  const requestSeqRef = React.useRef(0);

  const loadData = React.useCallback(
    async (silent = false) => {
      if (!isAdmin) return;
      const seq = ++requestSeqRef.current;
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError(null);

      try {
        const [summaryRes, feedbackRes] = await Promise.all([
          apiClient<AdminSummaryResponse>(
            `/analytics/admin-summary?days=${windowDays}`
          ),
          apiClient<FeedbackItem[]>('/feedback'),
        ]);

        if (seq !== requestSeqRef.current) return;

        setSummary(summaryRes.data ?? null);
        setFeedback(Array.isArray(feedbackRes.data) ? feedbackRes.data : []);
      } catch (err: unknown) {
        if (seq !== requestSeqRef.current) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Could not load admin analytics and feedback.'
        );
      } finally {
        if (seq === requestSeqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [isAdmin, windowDays]
  );

  React.useEffect(() => {
    if (!isReady || !isAdmin) return;
    loadData(false);
  }, [isReady, isAdmin, loadData]);

  const totalsMap = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const row of summary?.totalsByEvent ?? []) {
      map.set(row._id, row.count);
    }
    return map;
  }, [summary]);

  const dailyBuckets = React.useMemo<DailyBucket[]>(() => {
    const byDay = new Map<string, DailyBucket>();
    const now = Date.now();
    for (let i = windowDays - 1; i >= 0; i -= 1) {
      const key = getIstDateKey(new Date(now - i * 24 * 60 * 60 * 1000));
      byDay.set(key, { day: key, signUps: 0, contacts: 0 });
    }

    for (const row of summary?.dailyAcquisition ?? []) {
      const dayKey = row._id.day;
      if (!byDay.has(dayKey)) {
        byDay.set(dayKey, { day: dayKey, signUps: 0, contacts: 0 });
      }
      const bucket = byDay.get(dayKey)!;
      if (row._id.eventName === 'sign_up') bucket.signUps += row.count;
      else if (row._id.eventName === 'contact_submit') bucket.contacts += row.count;
    }

    return Array.from(byDay.values()).sort((a, b) => a.day.localeCompare(b.day));
  }, [summary, windowDays]);

  const maxDailyTotal = React.useMemo(
    () =>
      Math.max(
        1,
        ...dailyBuckets.map((row) => row.signUps + row.contacts)
      ),
    [dailyBuckets]
  );

  const visibleTableRows = React.useMemo(() => {
    const desc = [...dailyBuckets].reverse();
    return showZeroDays
      ? desc
      : desc.filter((row) => row.signUps > 0 || row.contacts > 0);
  }, [dailyBuckets, showZeroDays]);

  const topSources = summary?.topSources ?? [];
  const maxSourceCount = React.useMemo(
    () => Math.max(1, ...topSources.map((s) => s.count)),
    [topSources]
  );

  const filteredFeedback = React.useMemo(() => {
    if (feedbackFilter === 'all') return feedback;
    return feedback.filter((item) => item.status === feedbackFilter);
  }, [feedback, feedbackFilter]);

  const handleUpdateFeedbackStatus = async (
    item: FeedbackItem,
    nextStatus: FeedbackStatus
  ) => {
    if (item.status === nextStatus) return;
    setBusyFeedbackId(item._id);
    setError(null);

    try {
      const res = await apiClient<FeedbackItem>(
        `/feedback/${encodeURIComponent(item._id)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status: nextStatus }),
        }
      );

      const updated = res.data ?? { ...item, status: nextStatus };
      setFeedback((prev) =>
        prev.map((row) => (row._id === item._id ? updated : row))
      );

      const delta =
        (nextStatus === 'new' ? 1 : 0) - (item.status === 'new' ? 1 : 0);
      if (delta !== 0) {
        setSummary((prev) =>
          prev
            ? { ...prev, openFeedback: Math.max(0, prev.openFeedback + delta) }
            : prev
        );
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not update feedback status.'
      );
    } finally {
      setBusyFeedbackId(null);
    }
  };

  const handleExportCsv = () => {
    const header = ['Date (IST)', 'Sign-ups', 'Contact Submissions', 'Total'];
    const lines = [
      header.map(escapeCsvCell).join(','),
      ...dailyBuckets.map((row) =>
        [row.day, row.signUps, row.contacts, row.signUps + row.contacts]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nutrikitchen-acquisition-${windowDays}d.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  if (!isReady) {
    return (
      <div className="mx-auto w-full max-w-7xl p-6">
        <Card className="rounded-3xl border-slate-200/90 shadow-sm">
          <CardContent className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
            <Loader2
              className="h-5 w-5 animate-spin text-emerald-700 motion-reduce:animate-none"
              aria-hidden="true"
            />
            Checking access...
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto w-full max-w-3xl py-10">
        <Card className="rounded-3xl border-amber-200 bg-amber-50/70 shadow-sm">
          <CardContent className="flex flex-col items-center space-y-3 p-8 text-center">
            <div className="rounded-2xl bg-amber-100 p-3 text-amber-800">
              <ShieldAlert className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="text-lg font-bold text-slate-900">
              Administrator Access Required
            </h1>
            <p className="max-w-md text-sm text-slate-600">
              Daily user acquisition reports, conversion metrics, and customer
              feedback triage are restricted to Administrator accounts.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const signUpsTotal = totalsMap.get('sign_up') ?? 0;
  const contactsTotal = totalsMap.get('contact_submit') ?? 0;
  const firstMenusTotal = totalsMap.get('first_menu_created') ?? 0;
  const sampleSeedsTotal = totalsMap.get('sample_data_loaded') ?? 0;
  const openFeedbackCount = summary?.openFeedback ?? 0;

  return (
    <div className="mx-auto w-full min-w-0 max-w-7xl space-y-6">
      {/* Dark Emerald-Slate Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 p-6 text-white shadow-xl sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-emerald-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20 nk-dot-overlay"
        />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-200 backdrop-blur-sm">
              <BarChart3 className="h-3 w-3 shrink-0" aria-hidden="true" />
              Growth, Acquisition &amp; Feedback
            </span>
            <h1 className="break-words text-[clamp(1.4rem,3vw,2rem)] font-extrabold tracking-tight">
              Admin Analytics Reports
            </h1>
            <p className="max-w-2xl break-words text-xs text-slate-300 sm:text-sm">
              Track daily sign-ups, demo requests, product activation events, and
              customer feedback in IST.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="group"
              aria-label="Report date window"
              className="inline-flex rounded-xl border border-white/15 bg-white/10 p-1 backdrop-blur-sm"
            >
              {WINDOW_OPTIONS.map((days) => {
                const active = windowDays === days;
                return (
                  <button
                    key={days}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setWindowDays(days)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold tabular-nums transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 motion-reduce:transition-none ${
                      active
                        ? 'bg-emerald-500 text-slate-950 shadow-sm'
                        : 'text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    {days}d
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={loading || dailyBuckets.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 disabled:opacity-50 motion-reduce:transition-none sm:text-sm"
            >
              <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              onClick={() => loadData(true)}
              disabled={loading || refreshing}
              aria-label="Refresh analytics"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 disabled:opacity-50 motion-reduce:transition-none sm:text-sm"
            >
              <RefreshCw
                className={`h-4 w-4 shrink-0 ${
                  refreshing ? 'animate-spin motion-reduce:animate-none' : ''
                }`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </div>

      {/* Inline Error Banner */}
      {error && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          <div className="flex min-w-0 items-start gap-2">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
              aria-hidden="true"
            />
            <span className="break-words">{error}</span>
          </div>
          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => setError(null)}
            className="rounded-lg p-1 text-rose-500 hover:bg-rose-100 hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {loading ? (
        <Card className="rounded-3xl border-slate-200/90 shadow-sm">
          <CardContent
            aria-live="polite"
            className="flex flex-col items-center justify-center gap-2 py-16 text-slate-500"
          >
            <Loader2
              className="h-6 w-6 animate-spin text-emerald-700 motion-reduce:animate-none"
              aria-hidden="true"
            />
            <span className="text-sm">Loading acquisition &amp; feedback data...</span>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* KPI Summary Grid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <Card className="rounded-3xl border-slate-200/90 bg-white/95 shadow-sm">
              <CardContent className="space-y-2 p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-500">
                    Sign-ups ({windowDays}d)
                  </span>
                  <div className="rounded-xl bg-emerald-50 p-2 text-emerald-700">
                    <Users className="h-4 w-4" aria-hidden="true" />
                  </div>
                </div>
                <p className="font-mono text-2xl font-extrabold tabular-nums text-slate-900">
                  {signUpsTotal.toLocaleString('en-IN')}
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-3xl border-slate-200/90 bg-white/95 shadow-sm">
              <CardContent className="space-y-2 p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-500">
                    Contact / Demos
                  </span>
                  <div className="rounded-xl bg-sky-50 p-2 text-sky-700">
                    <Mail className="h-4 w-4" aria-hidden="true" />
                  </div>
                </div>
                <p className="font-mono text-2xl font-extrabold tabular-nums text-slate-900">
                  {contactsTotal.toLocaleString('en-IN')}
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-3xl border-slate-200/90 bg-white/95 shadow-sm">
              <CardContent className="space-y-2 p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-500">
                    First Menus Created
                  </span>
                  <div className="rounded-xl bg-teal-50 p-2 text-teal-700">
                    <UtensilsCrossed className="h-4 w-4" aria-hidden="true" />
                  </div>
                </div>
                <p className="font-mono text-2xl font-extrabold tabular-nums text-slate-900">
                  {firstMenusTotal.toLocaleString('en-IN')}
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-3xl border-slate-200/90 bg-white/95 shadow-sm">
              <CardContent className="space-y-2 p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-500">
                    Sample Datasets
                  </span>
                  <div className="rounded-xl bg-indigo-50 p-2 text-indigo-700">
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                  </div>
                </div>
                <p className="font-mono text-2xl font-extrabold tabular-nums text-slate-900">
                  {sampleSeedsTotal.toLocaleString('en-IN')}
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-3xl border-amber-200/90 bg-gradient-to-br from-amber-50/70 to-white shadow-sm">
              <CardContent className="space-y-2 p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-amber-900">
                    Open Feedback
                  </span>
                  <div className="rounded-xl bg-amber-100 p-2 text-amber-800">
                    <MessageSquare className="h-4 w-4" aria-hidden="true" />
                  </div>
                </div>
                <p className="font-mono text-2xl font-extrabold tabular-nums text-slate-900">
                  {openFeedbackCount.toLocaleString('en-IN')}
                </p>
              </CardContent>
            </Card>
          </div>

          <p className="px-1 text-xs text-slate-500">
            Internal event counts come directly from MongoDB (immune to ad blockers). For
            total website traffic and visitor-to-signup conversion rate, check Google
            Analytics 4.
          </p>

          {/* Daily User Acquisition + Sources */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card className="overflow-hidden rounded-3xl border-slate-200/90 bg-white/95 shadow-sm lg:col-span-2">
              <CardContent className="space-y-4 p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Daily User Acquisition (IST)
                    </h2>
                    <p className="text-xs text-slate-500">
                      Daily sign-ups and contact/demo requests over the last {windowDays}{' '}
                      days
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-xs font-medium text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 rounded-sm bg-emerald-600"
                        aria-hidden="true"
                      />
                      Sign-ups
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 rounded-sm bg-sky-500"
                        aria-hidden="true"
                      />
                      Contacts
                    </span>
                  </div>
                </div>

                {/* Lightweight Responsive Stacked Bar Chart */}
                <div className="nk-table-scroll rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                  <div
                    role="img"
                    aria-label={`Daily acquisition stacked bar chart for the last ${windowDays} days`}
                    className="flex h-44 items-end gap-1.5"
                    style={{ minWidth: windowDays > 30 ? '720px' : '100%' }}
                  >
                    {dailyBuckets.map((row) => {
                      const signUpHeight = Math.round(
                        (row.signUps / maxDailyTotal) * 100
                      );
                      const contactHeight = Math.round(
                        (row.contacts / maxDailyTotal) * 100
                      );
                      const total = row.signUps + row.contacts;

                      return (
                        <div
                          key={row.day}
                          title={`${formatDayKey(row.day, true)}: ${row.signUps} sign-up(s), ${row.contacts} contact(s)`}
                          className="group flex h-full flex-1 flex-col items-center justify-end gap-1"
                        >
                          <div className="flex h-full w-full max-w-[22px] flex-col justify-end overflow-hidden rounded-t-md bg-slate-200/40">
                            {row.contacts > 0 && (
                              <div
                                className="w-full bg-sky-500 transition-all group-hover:bg-sky-600 motion-reduce:transition-none"
                                style={{ height: `${Math.max(contactHeight, 4)}%` }}
                              />
                            )}
                            {row.signUps > 0 && (
                              <div
                                className="w-full bg-emerald-600 transition-all group-hover:bg-emerald-700 motion-reduce:transition-none"
                                style={{ height: `${Math.max(signUpHeight, 4)}%` }}
                              />
                            )}
                            {total === 0 && (
                              <div className="h-[2px] w-full bg-slate-300/70" />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[10px] font-medium tabular-nums text-slate-500">
                    <span>
                      {dailyBuckets[0] ? formatDayKey(dailyBuckets[0].day) : ''}
                    </span>
                    <span>
                      {dailyBuckets[dailyBuckets.length - 1]
                        ? formatDayKey(dailyBuckets[dailyBuckets.length - 1].day)
                        : ''}
                    </span>
                  </div>
                </div>

                {/* Daily Table */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-xs font-semibold text-slate-700">
                    Daily Breakdown
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowZeroDays((prev) => !prev)}
                    className="rounded-lg text-xs font-semibold text-emerald-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                  >
                    {showZeroDays ? 'Hide zero-activity days' : 'Show all days'}
                  </button>
                </div>

                {visibleTableRows.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500">
                    No sign-up or contact events logged in the last {windowDays} days.
                  </div>
                ) : (
                  <div className="nk-table-scroll max-h-64 overflow-y-auto rounded-2xl border border-slate-200/80">
                    <table className="w-full border-collapse divide-y divide-slate-100 text-left text-xs sm:text-sm">
                      <thead className="sticky top-0 bg-slate-50">
                        <tr className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                          <th className="whitespace-nowrap px-4 py-2.5">Date (IST)</th>
                          <th className="whitespace-nowrap px-4 py-2.5 text-right">
                            Sign-ups
                          </th>
                          <th className="whitespace-nowrap px-4 py-2.5 text-right">
                            Contacts
                          </th>
                          <th className="whitespace-nowrap px-4 py-2.5 text-right">
                            Total
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white tabular-nums text-slate-800">
                        {visibleTableRows.map((row) => (
                          <tr key={row.day} className="hover:bg-emerald-50/40">
                            <td className="whitespace-nowrap px-4 py-2 font-medium text-slate-900">
                              {formatDayKey(row.day, true)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2 text-right font-mono font-semibold text-emerald-700">
                              {row.signUps.toLocaleString('en-IN')}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2 text-right font-mono font-semibold text-sky-700">
                              {row.contacts.toLocaleString('en-IN')}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2 text-right font-mono font-bold text-slate-900">
                              {(row.signUps + row.contacts).toLocaleString('en-IN')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Top Sign-up Sources */}
            <Card className="rounded-3xl border-slate-200/90 bg-white/95 shadow-sm">
              <CardContent className="space-y-4 p-5 sm:p-6">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Top Acquisition Sources
                  </h2>
                  <p className="text-xs text-slate-500">
                    Sign-ups grouped by UTM source ({windowDays}d)
                  </p>
                </div>

                {topSources.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-500">
                    No source data yet. Add <code>?utm_source=...</code> to campaign
                    links to track channels.
                  </div>
                ) : (
                  <ul className="space-y-3">
                    {topSources.map((src) => {
                      const pct = Math.round((src.count / maxSourceCount) * 100);
                      return (
                        <li key={src._id || 'direct'} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="truncate font-semibold text-slate-800">
                              {src._id || 'direct'}
                            </span>
                            <span className="shrink-0 font-mono font-bold tabular-nums text-emerald-800">
                              {src.count.toLocaleString('en-IN')}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-teal-500"
                              style={{ width: `${Math.max(pct, 6)}%` }}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Customer Feedback Inbox */}
          <Card className="overflow-hidden rounded-3xl border-slate-200/90 bg-white/95 shadow-sm">
            <CardContent className="space-y-4 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <MessageSquare
                    className="h-5 w-5 shrink-0 text-emerald-700"
                    aria-hidden="true"
                  />
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Customer Feedback Inbox
                    </h2>
                    <p className="text-xs text-slate-500">
                      Recent ratings, bug reports, and feature requests from staff
                    </p>
                  </div>
                </div>

                <div
                  role="group"
                  aria-label="Filter feedback by status"
                  className="inline-flex flex-wrap gap-1.5"
                >
                  {(['all', 'new', 'reviewed', 'resolved'] as FeedbackFilter[]).map(
                    (tab) => {
                      const active = feedbackFilter === tab;
                      return (
                        <button
                          key={tab}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setFeedbackFilter(tab)}
                          className={`rounded-xl px-3 py-1.5 text-xs font-semibold capitalize transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 motion-reduce:transition-none ${
                            active
                              ? 'bg-emerald-700 text-white shadow-sm'
                              : 'bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-emerald-800'
                          }`}
                        >
                          {tab}
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              {filteredFeedback.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
                  No feedback items match this filter.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredFeedback.map((item) => {
                    const isBusy = busyFeedbackId === item._id;
                    return (
                      <div
                        key={item._id}
                        className="rounded-2xl border border-slate-200/90 bg-slate-50/50 p-4 transition hover:border-emerald-300 motion-reduce:transition-none"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex min-w-0 flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${CATEGORY_STYLES[item.category]}`}
                            >
                              {CATEGORY_LABELS[item.category]}
                            </span>
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${STATUS_STYLES[item.status]}`}
                            >
                              {item.status}
                            </span>
                            <span
                              className="inline-flex items-center gap-0.5 text-amber-500"
                              aria-label={`Rating ${item.rating} out of 5`}
                            >
                              {Array.from({ length: 5 }, (_, idx) => (
                                <Star
                                  key={idx}
                                  className="h-3.5 w-3.5"
                                  fill={idx < item.rating ? 'currentColor' : 'none'}
                                  aria-hidden="true"
                                />
                              ))}
                            </span>
                          </div>

                          <span className="whitespace-nowrap text-[11px] tabular-nums text-slate-500">
                            {formatIstDateTime(item.createdAt)}
                          </span>
                        </div>

                        <p className="mt-2.5 break-words text-sm leading-relaxed text-slate-800">
                          {item.message}
                        </p>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/70 pt-3">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span>
                              Role:{' '}
                              <strong className="font-semibold text-slate-700">
                                {item.role || 'Staff'}
                              </strong>
                            </span>
                            <span>•</span>
                            <span className="font-mono text-[11px] text-slate-600">
                              {item.pagePath || '/'}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {item.status !== 'reviewed' && item.status !== 'resolved' && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={isBusy}
                                leftIcon={<Clock className="h-3.5 w-3.5" aria-hidden="true" />}
                                onClick={() =>
                                  handleUpdateFeedbackStatus(item, 'reviewed')
                                }
                              >
                                Mark Reviewed
                              </Button>
                            )}
                            {item.status !== 'resolved' ? (
                              <Button
                                type="button"
                                size="sm"
                                disabled={isBusy}
                                leftIcon={
                                  <CheckCircle2
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                }
                                className="bg-emerald-700 text-white hover:bg-emerald-800"
                                onClick={() =>
                                  handleUpdateFeedbackStatus(item, 'resolved')
                                }
                              >
                                Resolve
                              </Button>
                            ) : (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={isBusy}
                                onClick={() => handleUpdateFeedbackStatus(item, 'new')}
                              >
                                Reopen
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
