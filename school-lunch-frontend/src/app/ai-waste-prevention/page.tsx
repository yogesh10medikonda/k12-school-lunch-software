'use client';

import React, { useEffect, useMemo, useState } from 'react';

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
    } catch (err: any) {
      setError(err.message || 'Could not load AI recommendations');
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
    } catch (err: any) {
      setError(err.message || 'Error generating AI waste plan');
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
    } catch (err: any) {
      setError(err.message || 'Could not update recommendation');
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
    if (daysLeft <= 2) return 'bg-red-50 text-red-700 border-red-200';
    if (daysLeft <= 5) return 'bg-amber-50 text-amber-700 border-amber-200';
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      {/* Emerald Botanical Hero Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#064e3b] via-[#065f46] to-[#047857] p-6 text-white shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-emerald-50">
            NutriKitchen AI • Smart Food Waste Prevention
          </span>
          <h1 className="mt-3 text-2xl font-bold tracking-tight">
            AI Food Waste Prevention
          </h1>
          <p className="mt-1 text-sm text-emerald-100/90">
            Review expiry-driven kitchen recommendations powered by Gemini &amp; MCP tools before applying any menu changes.
          </p>
        </div>

        <button
          onClick={handleGenerate}
          disabled={generating}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-60 disabled:cursor-not-allowed px-5 py-2.5 text-sm font-semibold text-emerald-950 transition shadow-sm shrink-0"
        >
          {generating ? (
            <>
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-950 border-t-transparent" />
              Analyzing Inventory...
            </>
          ) : (
            'Generate AI Plan'
          )}
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Pending Reviews
          </p>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {stats.pendingCount}
          </p>
          <p className="mt-1 text-xs text-amber-600">
            Awaiting administrator approval
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Approved Plans
          </p>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {stats.approvedCount}
          </p>
          <p className="mt-1 text-xs text-emerald-600">
            Scheduled for kitchen prep
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Estimated Savings
          </p>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            ₹{stats.totalSavings.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Potential waste value avoided
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(['All', 'Pending', 'Approved', 'Dismissed'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className={`rounded-lg px-4 py-1.5 text-sm font-medium transition border ${
              filter === tab
                ? 'bg-emerald-700 text-white border-emerald-700'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Recommendations List */}
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading AI recommendations...
        </div>
      ) : filteredList.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm font-medium text-slate-700">
            No {filter === 'All' ? '' : filter.toLowerCase()} recommendations yet.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Click &ldquo;Generate AI Plan&rdquo; above to scan expiring ingredients.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredList.map((rec) => (
            <div
              key={rec._id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                      {ACTION_LABELS[rec.actionType] || rec.actionType}
                    </span>
                    <h3 className="text-base font-bold text-slate-900 mt-0.5">
                      {rec.title}
                    </h3>
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getUrgencyBadge(
                      rec.daysLeft
                    )}`}
                  >
                    {rec.daysLeft}d left
                  </span>
                </div>

                <p className="text-sm text-slate-700 leading-relaxed">
                  {rec.suggestedAction}
                </p>

                <p className="text-xs text-slate-500">{rec.reason}</p>

                <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-600">
                  <span className="rounded-md bg-slate-100 px-2.5 py-1 font-medium">
                    {rec.ingredientName}: {rec.quantityAtRisk} {rec.unit}
                  </span>
                  <span className="rounded-md bg-emerald-50 text-emerald-700 px-2.5 py-1 font-semibold">
                    Est. Save: ₹{rec.estimatedSavingsINR.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <span
                  className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                    rec.status === 'Approved'
                      ? 'bg-emerald-100 text-emerald-800'
                      : rec.status === 'Dismissed'
                      ? 'bg-slate-100 text-slate-500'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {rec.status}
                </span>

                {rec.status === 'Pending' && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleStatusUpdate(rec._id, 'Dismissed')}
                      disabled={updatingId === rec._id}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                    >
                      Dismiss
                    </button>
                    <button
                      onClick={() => handleStatusUpdate(rec._id, 'Approved')}
                      disabled={updatingId === rec._id}
                      className="rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                    >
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
