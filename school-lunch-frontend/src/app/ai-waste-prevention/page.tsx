'use client';

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Sparkles,
  Clock,
  CheckCircle2,
  IndianRupee,
  AlertCircle,
  Loader2,
  Check,
  X,
  RefreshCw,
} from 'lucide-react';

interface Recommendation {
  _id: string;
  ingredientId: string;
  ingredientName: string;
  actionType:
    | 'EXTRA_DISH'
    | 'INGREDIENT_REPLACEMENT'
    | 'PAUSE_PURCHASE'
    | 'USE_IN_MENU';
  title: string;
  suggestedAction: string;
  reason: string;
  quantityAtRisk: number;
  unit: string;
  daysLeft: number;
  estimatedSavingsINR: number;
  status: 'Pending' | 'Approved' | 'Dismissed';
  createdAt: string;
}

interface ApiResponse<T> {
  success?: boolean;
  message?: string;
  data?: T;
}

const API_BASE = (

function getAiAuthHeaders(includeJson = true): Record<string, string> {
  const headers: Record<string, string> = {};
  if (includeJson) headers['Content-Type'] = 'application/json';
  if (typeof window !== 'undefined') {
    const token =
      localStorage.getItem('token') || localStorage.getItem('authToken') || '';
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const schoolId =
      localStorage.getItem('activeSchoolId') ||
      localStorage.getItem('nk_active_school_id') ||
      '';
    if (schoolId) headers['X-School-Id'] = schoolId;
  }
  return headers;
}
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'
)
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

const ACTION_LABELS: Record<Recommendation['actionType'], string> = {
  USE_IN_MENU: 'Use in Menu',
  EXTRA_DISH: 'Extra Dish',
  INGREDIENT_REPLACEMENT: 'Replace Ingredient',
  PAUSE_PURCHASE: 'Pause Purchase',
};

const FILTER_TABS = ['All', 'Pending', 'Approved', 'Dismissed'] as const;
type FilterTab = (typeof FILTER_TABS)[number];

async function parseJsonSafe<T>(res: Response): Promise<ApiResponse<T> | null> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as ApiResponse<T>;
  } catch {
    return null;
  }
}

function formatDateKey(value?: string | null): string | null {
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
}

function formatDaysLeftLabel(daysLeft: number): string {
  if (!Number.isFinite(daysLeft)) return 'Expiry N/A';
  if (daysLeft < 0) return `Expired ${Math.abs(daysLeft)}d ago`;
  if (daysLeft === 0) return 'Expires today';
  return `${daysLeft}d left`;
}

function getUrgencyBadge(daysLeft: number): string {
  if (!Number.isFinite(daysLeft)) {
    return 'border-slate-200 bg-slate-50 text-slate-600';
  }
  if (daysLeft <= 2) return 'border-rose-200 bg-rose-50 text-rose-700';
  if (daysLeft <= 5) return 'border-amber-200 bg-amber-50 text-amber-800';
  return 'border-emerald-200 bg-emerald-50 text-emerald-700';
}

export default function AIWastePreventionPage() {
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [updatingState, setUpdatingState] = useState<{
    id: string;
    status: 'Approved' | 'Dismissed';
  } | null>(null);
  const [filter, setFilter] = useState<FilterTab>('All');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const requestIdRef = useRef(0);
  const hasLoadedRef = useRef(false);

  const fetchRecommendations = useCallback(async (isRefresh = false) => {
    const requestId = ++requestIdRef.current;
    if (isRefresh || hasLoadedRef.current) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setLoadError(null);

    try {
      const res = await fetch(`${API_BASE}/api/ai/recommendations`, { headers: getAiAuthHeaders(false) });
      const json = await parseJsonSafe<Recommendation[]>(res);

      if (requestId !== requestIdRef.current) return;

      if (!res.ok || json?.success === false) {
        throw new Error(
          json?.message || `Failed to load recommendations (${res.status})`
        );
      }

      hasLoadedRef.current = true;
      setRecommendations(Array.isArray(json?.data) ? json.data : []);
    } catch (err: unknown) {
      if (requestId !== requestIdRef.current) return;
      setLoadError(
        err instanceof Error ? err.message : 'Could not load AI recommendations'
      );
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchRecommendations(false);
  }, [fetchRecommendations]);

  const handleGenerate = async () => {
    if (generating) return;
    try {
      setGenerating(true);
      setActionError(null);
      setStatusMessage(null);

      const res = await fetch(`${API_BASE}/api/ai/generate-waste-plan`, {
        method: 'POST',
        headers: getAiAuthHeaders(true),
        body: JSON.stringify({ days: 7 }),
      });
      const json = await parseJsonSafe<{
        generatedCount?: number;
        message?: string;
        recommendations?: Recommendation[];
      }>(res);

      if (!res.ok || json?.success === false) {
        throw new Error(
          json?.message || `Failed to generate AI plan (${res.status})`
        );
      }

      const payload = json?.data;
      const generated = Array.isArray(payload?.recommendations)
        ? payload.recommendations
        : [];

      if (generated.length > 0) {
        setRecommendations((prev) => {
          const seen = new Set(prev.map((item) => item._id));
          return [...generated.filter((item) => !seen.has(item._id)), ...prev];
        });
      }

      setFilter('All');
      setStatusMessage(
        payload?.message ||
          json?.message ||
          (generated.length > 0
            ? `Generated ${generated.length} new AI recommendation(s).`
            : 'No new recommendations needed right now.')
      );
      await fetchRecommendations(true);
    } catch (err: unknown) {
      setActionError(
        err instanceof Error ? err.message : 'Error generating AI waste plan'
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleStatusUpdate = async (
    rec: Recommendation,
    status: 'Approved' | 'Dismissed'
  ) => {
    if (updatingState?.id === rec._id) return;
    try {
      setUpdatingState({ id: rec._id, status });
      setActionError(null);
      setStatusMessage(null);

      const res = await fetch(`${API_BASE}/api/ai/recommendations/${rec._id}`, {
        method: 'PATCH',
        headers: getAiAuthHeaders(true),
        body: JSON.stringify({ status }),
      });
      const json = await parseJsonSafe<unknown>(res);

      if (!res.ok || json?.success === false) {
        throw new Error(
          json?.message || `Failed to update status (${res.status})`
        );
      }

      setRecommendations((prev) =>
        prev.map((item) => (item._id === rec._id ? { ...item, status } : item))
      );
      setStatusMessage(
        status === 'Approved'
          ? `Approved plan for ${rec.ingredientName}.`
          : `Dismissed plan for ${rec.ingredientName}.`
      );
    } catch (err: unknown) {
      setActionError(
        err instanceof Error ? err.message : 'Could not update recommendation'
      );
    } finally {
      setUpdatingState(null);
    }
  };

  const tabCounts = useMemo(() => {
    const counts: Record<FilterTab, number> = {
      All: recommendations.length,
      Pending: 0,
      Approved: 0,
      Dismissed: 0,
    };
    for (const r of recommendations) {
      if (r.status === 'Pending' || r.status === 'Approved' || r.status === 'Dismissed') {
        counts[r.status] += 1;
      }
    }
    return counts;
  }, [recommendations]);

  const stats = useMemo(() => {
    let pendingCount = 0;
    let approvedCount = 0;
    let totalSavings = 0;
    let approvedSavings = 0;

    for (const r of recommendations) {
      const savings = Number(r.estimatedSavingsINR) || 0;
      if (r.status === 'Pending') pendingCount += 1;
      if (r.status === 'Approved') {
        approvedCount += 1;
        approvedSavings += savings;
      }
      if (r.status !== 'Dismissed') {
        totalSavings += savings;
      }
    }

    return {
      pendingCount,
      approvedCount,
      totalSavings,
      approvedSavings,
    };
  }, [recommendations]);

  const filteredList = useMemo(() => {
    const list =
      filter === 'All'
        ? recommendations
        : recommendations.filter((r) => r.status === filter);
    return [...list].sort(
      (a, b) =>
        (Number.isFinite(a.daysLeft) ? a.daysLeft : Number.POSITIVE_INFINITY) -
        (Number.isFinite(b.daysLeft) ? b.daysLeft : Number.POSITIVE_INFINITY)
    );
  }, [recommendations, filter]);

  const kpiCards = [
    {
      label: 'PENDING REVIEWS',
      value: stats.pendingCount.toLocaleString('en-IN'),
      sub: 'Awaiting administrator approval',
      subClass: 'text-amber-700',
      icon: Clock,
      accent:
        'text-amber-700 bg-gradient-to-br from-amber-50 to-orange-100/70 ring-1 ring-amber-200/70',
    },
    {
      label: 'APPROVED PLANS',
      value: stats.approvedCount.toLocaleString('en-IN'),
      sub: 'Scheduled for kitchen prep',
      subClass: 'text-emerald-700',
      icon: CheckCircle2,
      accent:
        'text-emerald-700 bg-gradient-to-br from-emerald-50 to-teal-100/80 ring-1 ring-emerald-200/70',
    },
    {
      label: 'ESTIMATED SAVINGS',
      value: `₹${stats.totalSavings.toLocaleString('en-IN')}`,
      sub:
        stats.approvedSavings > 0
          ? `₹${stats.approvedSavings.toLocaleString('en-IN')} already approved`
          : 'Potential waste value avoided',
      subClass: stats.approvedSavings > 0 ? 'text-emerald-700' : 'text-slate-500',
      icon: IndianRupee,
      accent:
        'text-teal-700 bg-gradient-to-br from-teal-50 to-emerald-100/80 ring-1 ring-teal-200/70',
    },
  ];

  return (
    <div className="mx-auto w-full min-w-0 max-w-7xl space-y-6">
      {/* Unified Dark Emerald-Slate Hero Banner */}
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
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-200 backdrop-blur-sm">
              <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
              NutriKitchen AI • Smart Food Waste Prevention
            </span>
            <h1 className="break-words text-[clamp(1.4rem,3vw,2rem)] font-extrabold tracking-tight">
              AI Food Waste Prevention
            </h1>
            <p className="max-w-2xl break-words text-xs text-slate-300 sm:text-sm">
              Review expiry-driven kitchen recommendations powered by Gemini &amp;
              MCP tools before applying any menu changes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => fetchRecommendations(true)}
              disabled={loading || refreshing || generating}
              aria-label="Refresh AI recommendations"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-xs font-medium text-white backdrop-blur-sm transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 shrink-0 ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{refreshing ? 'Refreshing…' : 'Refresh'}</span>
            </button>

            <button
              type="button"
              onClick={handleGenerate}
              disabled={generating}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Analyzing Inventory...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Generate AI Plan</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Load Error Banner */}
      {loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <div className="flex min-w-0 items-center gap-2">
            <AlertCircle
              className="h-4 w-4 shrink-0 text-rose-600"
              aria-hidden="true"
            />
            <span className="break-words">{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => fetchRecommendations(recommendations.length > 0)}
            disabled={loading || refreshing}
            className="shrink-0 rounded-xl border border-rose-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-rose-800 transition hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 disabled:opacity-60"
          >
            Retry
          </button>
        </div>
      )}

      {/* Action Error Banner */}
      {actionError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 sm:text-sm"
        >
          <div className="flex min-w-0 items-start gap-2">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
              aria-hidden="true"
            />
            <span className="break-words">{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Dismiss error message"
            className="shrink-0 rounded-lg p-1 text-rose-600 transition hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Status Confirmation Banner */}
      {statusMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900 sm:text-sm"
        >
          <div className="flex min-w-0 items-center gap-2">
            <CheckCircle2
              className="h-4 w-4 shrink-0 text-emerald-700"
              aria-hidden="true"
            />
            <span className="break-words">{statusMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            aria-label="Dismiss status message"
            className="shrink-0 rounded-lg p-1 text-emerald-700 transition hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {kpiCards.map(({ label, value, sub, subClass, icon: Icon, accent }) => (
          <div
            key={label}
            className="flex min-w-0 items-start justify-between gap-3 rounded-3xl border border-slate-200/90 bg-white/90 p-5 shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0"
          >
            <div className="min-w-0 space-y-1">
              <p className="break-words text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {label}
              </p>
              <p className="break-words text-[clamp(1.4rem,2.5vw,1.9rem)] font-extrabold tracking-tight tabular-nums text-slate-900">
                {value}
              </p>
              <p className={`break-words text-xs font-medium tabular-nums ${subClass}`}>
                {sub}
              </p>
            </div>
            <div className={`shrink-0 rounded-2xl p-2.5 ${accent}`}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
          </div>
        ))}
      </div>

      {/* Filter Pill Bar */}
      <div className="rounded-2xl border border-slate-200/90 bg-white/90 p-3 shadow-sm backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Filter recommendations by status"
            className="inline-flex flex-wrap gap-1.5"
          >
            {FILTER_TABS.map((tab) => {
              const isSelected = filter === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setFilter(tab)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 sm:text-sm ${
                    isSelected
                      ? 'bg-gradient-to-r from-emerald-700 to-teal-700 text-white shadow-md shadow-emerald-700/20'
                      : 'bg-slate-100/80 text-slate-700 hover:bg-emerald-50 hover:text-emerald-800'
                  }`}
                >
                  <span>{tab}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : 'bg-white text-slate-600'
                    }`}
                  >
                    {tabCounts[tab]}
                  </span>
                </button>
              );
            })}
          </div>

          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50 px-3 py-1 text-xs font-medium whitespace-nowrap text-emerald-900">
            Showing{' '}
            <strong className="tabular-nums text-emerald-950">
              {filteredList.length.toLocaleString('en-IN')}
            </strong>{' '}
            plan{filteredList.length === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {/* Recommendations List */}
      {loading ? (
        <div className="flex items-center justify-center rounded-3xl border border-slate-200/90 bg-white/95 p-12 text-sm text-slate-500 shadow-sm">
          <Loader2
            className="mr-2 h-5 w-5 animate-spin text-emerald-700"
            aria-hidden="true"
          />
          Loading AI recommendations...
        </div>
      ) : loadError && recommendations.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white/90 p-12 text-center text-sm text-slate-500 shadow-sm">
          Could not load recommendations right now. Use{' '}
          <strong className="text-slate-800">Retry</strong> above to reconnect.
        </div>
      ) : filteredList.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white/90 p-12 text-center shadow-sm">
          <p className="text-sm font-semibold text-slate-800">
            No {filter === 'All' ? '' : `${filter.toLowerCase()} `}
            recommendations found.
          </p>
          {filter !== 'All' && recommendations.length > 0 ? (
            <p className="mt-2 text-xs text-slate-500">
              <button
                type="button"
                onClick={() => setFilter('All')}
                className="rounded font-semibold text-emerald-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
              >
                Show all recommendations
              </button>
            </p>
          ) : (
            <p className="mt-1 text-xs text-slate-500">
              Click &ldquo;Generate AI Plan&rdquo; above to scan expiring
              ingredients.
            </p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredList.map((rec) => {
            const isCardBusy = updatingState?.id === rec._id;
            const isApproving =
              isCardBusy && updatingState?.status === 'Approved';
            const isDismissing =
              isCardBusy && updatingState?.status === 'Dismissed';
            const createdDate = formatDateKey(rec.createdAt);
            const qtyAtRisk = Number(rec.quantityAtRisk) || 0;
            const savingsINR = Number(rec.estimatedSavingsINR) || 0;

            return (
              <article
                key={rec._id}
                className="flex min-w-0 flex-col justify-between gap-4 rounded-3xl border border-slate-200/90 bg-white/95 p-5 shadow-sm transition-all duration-200 hover:border-emerald-400 hover:shadow-md motion-reduce:transition-none"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <span className="inline-block rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
                        {ACTION_LABELS[rec.actionType] || rec.actionType}
                      </span>
                      <h3 className="mt-2 break-words text-base font-bold text-slate-900">
                        {rec.title}
                      </h3>
                    </div>
                    <span
                      className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${getUrgencyBadge(
                        rec.daysLeft
                      )}`}
                    >
                      {formatDaysLeftLabel(rec.daysLeft)}
                    </span>
                  </div>

                  <p className="break-words text-sm leading-relaxed text-slate-700">
                    {rec.suggestedAction}
                  </p>

                  <p className="break-words text-xs text-slate-500">
                    {rec.reason}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                    <span className="rounded-xl border border-slate-200/80 bg-slate-100/90 px-2.5 py-1 font-medium text-slate-700">
                      {rec.ingredientName}:{' '}
                      <span className="font-mono font-semibold tabular-nums text-slate-900">
                        {qtyAtRisk.toLocaleString('en-IN')} {rec.unit}
                      </span>
                    </span>
                    <span className="rounded-xl border border-emerald-200/80 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800">
                      Est. Save:{' '}
                      <span className="font-mono tabular-nums">
                        ₹{savingsINR.toLocaleString('en-IN')}
                      </span>
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
                        rec.status === 'Approved'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : rec.status === 'Dismissed'
                            ? 'border-slate-200 bg-slate-100 text-slate-500'
                            : 'border-amber-200 bg-amber-50 text-amber-800'
                      }`}
                    >
                      {rec.status}
                    </span>
                    {createdDate && (
                      <span className="font-mono text-[11px] tabular-nums text-slate-400">
                        {createdDate}
                      </span>
                    )}
                  </div>

                  {rec.status === 'Pending' && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleStatusUpdate(rec, 'Dismissed')}
                        disabled={isCardBusy}
                        aria-label={`Dismiss plan: ${rec.title}`}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {isDismissing ? (
                          <Loader2
                            className="h-3.5 w-3.5 shrink-0 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span>Dismiss</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatusUpdate(rec, 'Approved')}
                        disabled={isCardBusy}
                        aria-label={`Approve plan: ${rec.title}`}
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {isApproving ? (
                          <Loader2
                            className="h-3.5 w-3.5 shrink-0 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <Check
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span>Approve</span>
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
