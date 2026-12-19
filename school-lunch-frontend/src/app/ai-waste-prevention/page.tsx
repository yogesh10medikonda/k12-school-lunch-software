'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Sparkles,
  Clock,
  CheckCircle2,
  IndianRupee,
  AlertCircle,
  Loader2,
  Check,
  X,
} from 'lucide-react';

interface Recommendation {
  _id: string;
  ingredientId: string;
  ingredientName: string;
  actionType: 'EXTRA_DISH' | 'INGREDIENT_REPLACEMENT' | 'PAUSE_PURCHASE' | 'USE_IN_MENU';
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

const API_BASE = (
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

export default function AIWastePreventionPage() {
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'All' | 'Pending' | 'Approved' | 'Dismissed'>('All');
  const [error, setError] = useState('');

  const fetchRecommendations = async () => {
    try {
      setError('');
      const res = await fetch(`${API_BASE}/api/ai/recommendations`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to load recommendations');
      setRecommendations(json.data || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not load AI recommendations');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecommendations();
  }, []);

  const handleGenerate = async () => {
    try {
      setGenerating(true);
      setError('');
      const res = await fetch(`${API_BASE}/api/ai/generate-waste-plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ days: 7 }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to generate AI plan');
      await fetchRecommendations();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error generating AI waste plan');
    } finally {
      setGenerating(false);
    }
  };

  const handleStatusUpdate = async (
    id: string,
    status: 'Approved' | 'Dismissed'
  ) => {
    try {
      setUpdatingId(id);
      setError('');
      const res = await fetch(`${API_BASE}/api/ai/recommendations/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to update status');
      setRecommendations((prev) =>
        prev.map((item) => (item._id === id ? { ...item, status } : item))
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not update recommendation');
    } finally {
      setUpdatingId(null);
    }
  };

  const stats = useMemo(() => {
    const pending = recommendations.filter((r) => r.status === 'Pending');
    const approved = recommendations.filter((r) => r.status === 'Approved');
    const totalSavings = recommendations
      .filter((r) => r.status !== 'Dismissed')
      .reduce((sum, r) => sum + (r.estimatedSavingsINR || 0), 0);

    return {
      pendingCount: pending.length,
      approvedCount: approved.length,
      totalSavings,
    };
  }, [recommendations]);

  const filteredList = useMemo(() => {
    const list =
      filter === 'All'
        ? recommendations
        : recommendations.filter((r) => r.status === filter);
    return [...list].sort((a, b) => a.daysLeft - b.daysLeft);
  }, [recommendations, filter]);

  const getUrgencyBadge = (daysLeft: number) => {
    if (daysLeft <= 2) return 'border-rose-200 bg-rose-50 text-rose-700';
    if (daysLeft <= 5) return 'border-amber-200 bg-amber-50 text-amber-800';
    return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  };

  const kpiCards = [
    {
      label: 'PENDING REVIEWS',
      value: stats.pendingCount,
      sub: 'Awaiting administrator approval',
      subClass: 'text-amber-700',
      icon: Clock,
      accent:
        'text-amber-700 bg-gradient-to-br from-amber-50 to-orange-100/70 ring-1 ring-amber-200/70',
    },
    {
      label: 'APPROVED PLANS',
      value: stats.approvedCount,
      sub: 'Scheduled for kitchen prep',
      subClass: 'text-emerald-700',
      icon: CheckCircle2,
      accent:
        'text-emerald-700 bg-gradient-to-br from-emerald-50 to-teal-100/80 ring-1 ring-emerald-200/70',
    },
    {
      label: 'ESTIMATED SAVINGS',
      value: `₹${stats.totalSavings.toLocaleString('en-IN')}`,
      sub: 'Potential waste value avoided',
      subClass: 'text-slate-500',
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
            backgroundImage: 'radial-gradient(rgba(167, 243, 208, 0.35) 1px, transparent 1px)',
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
              Review expiry-driven kitchen recommendations powered by Gemini &amp; MCP tools before applying any menu changes.
            </p>
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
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

      {error && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
          <span className="break-words">{error}</span>
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {kpiCards.map(({ label, value, sub, subClass, icon: Icon, accent }) => (
          <div
            key={label}
            className="flex min-w-0 items-start justify-between gap-3 rounded-3xl border border-slate-200/90 bg-white/90 p-5 shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md"
          >
            <div className="min-w-0 space-y-1">
              <p className="break-words text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {label}
              </p>
              <p className="break-words text-[clamp(1.4rem,2.5vw,1.9rem)] font-extrabold tracking-tight text-slate-900">
                {value}
              </p>
              <p className={`break-words text-xs font-medium ${subClass}`}>{sub}</p>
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
                  className={`rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                    isSelected
                      ? 'bg-gradient-to-r from-emerald-700 to-teal-700 text-white shadow-md shadow-emerald-700/20'
                      : 'bg-slate-100/80 text-slate-700 hover:bg-emerald-50 hover:text-emerald-800'
                  }`}
                >
                  {tab}
                </button>
              );
            })}
          </div>

          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50 px-3 py-1 text-xs font-medium whitespace-nowrap text-emerald-900">
            Showing <strong className="text-emerald-950">{filteredList.length}</strong> plan
            {filteredList.length === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {/* Recommendations List */}
      {loading ? (
        <div className="flex items-center justify-center rounded-3xl border border-slate-200/90 bg-white/95 p-12 text-sm text-slate-500 shadow-sm">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-700" aria-hidden="true" />
          Loading AI recommendations...
        </div>
      ) : filteredList.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white/90 p-12 text-center shadow-sm">
          <p className="text-sm font-semibold text-slate-800">
            No {filter === 'All' ? '' : filter.toLowerCase()} recommendations yet.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Click &ldquo;Generate AI Plan&rdquo; above to scan expiring ingredients.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredList.map((rec) => (
            <div
              key={rec._id}
              className="flex min-w-0 flex-col justify-between gap-4 rounded-3xl border border-slate-200/90 bg-white/95 p-5 shadow-sm transition-all duration-200 hover:border-emerald-400 hover:shadow-md"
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
                    className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getUrgencyBadge(
                      rec.daysLeft
                    )}`}
                  >
                    {rec.daysLeft}d left
                  </span>
                </div>

                <p className="break-words text-sm leading-relaxed text-slate-700">
                  {rec.suggestedAction}
                </p>

                <p className="break-words text-xs text-slate-500">{rec.reason}</p>

                <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                  <span className="rounded-xl border border-slate-200/80 bg-slate-100/90 px-2.5 py-1 font-medium text-slate-700">
                    {rec.ingredientName}:{' '}
                    <span className="font-mono font-semibold text-slate-900">
                      {rec.quantityAtRisk} {rec.unit}
                    </span>
                  </span>
                  <span className="rounded-xl border border-emerald-200/80 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800">
                    Est. Save:{' '}
                    <span className="font-mono">
                      ₹{rec.estimatedSavingsINR.toLocaleString('en-IN')}
                    </span>
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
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

                {rec.status === 'Pending' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleStatusUpdate(rec._id, 'Dismissed')}
                      disabled={updatingId === rec._id}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
                    >
                      <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      Dismiss
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStatusUpdate(rec._id, 'Approved')}
                      disabled={updatingId === rec._id}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-800 disabled:opacity-50"
                    >
                      {updatingId === rec._id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                      ) : (
                        <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      )}
                      Approve
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
