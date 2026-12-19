'use client';

import * as React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  TrendingDown,
  TrendingUp,
  IndianRupee,
  Utensils,
  AlertTriangle,
  Loader2,
  BarChart3,
} from 'lucide-react';

interface AnalyticsData {
  days: number;
  summary: {
    entryCount: number;
    totalPrepared: number;
    totalServed: number;
    totalWasted: number;
    totalCost: number;
    wasteRate: number;
    consumptionRate: number;
  };
  comparison: {
    wasteChangePct: number;
    costChangePct: number;
  };
  dailyTrend: Array<{
    date: string;
    prepared: number;
    served: number;
    wasted: number;
    cost: number;
  }>;
  topWastedFoods: Array<{
    foodName: string;
    wastedQty: number;
    cost: number;
    occurrences: number;
    unit: string;
  }>;
  byReason: Array<{
    reason: string;
    wastedQty: number;
    cost: number;
    count: number;
  }>;
  byMealType: Array<{
    mealType: string;
    prepared: number;
    served: number;
    wasted: number;
    cost: number;
  }>;
}

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'
)
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

const PIE_COLORS = ['#047857', '#059669', '#d97706', '#e11d48', '#475569', '#0d9488'];

const RANGE_OPTIONS = [
  { label: '7D', value: 7 },
  { label: '14D', value: 14 },
  { label: '30D', value: 30 },
  { label: '90D', value: 90 },
];

export function WasteAnalyticsPanel() {
  const [days, setDays] = React.useState(30);
  const [data, setData] = React.useState<AnalyticsData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`${API_BASE}/api/food-waste/analytics?days=${days}`);
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.message || 'Failed to load waste analytics');
        }
        if (active) setData(json.data);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Something went wrong');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [days]);

  const formatChangeBadge = (pct: number) => {
    const isUp = pct > 0;
    const Icon = isUp ? TrendingUp : TrendingDown;
    const tone = isUp
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : 'bg-emerald-50 text-emerald-700 border-emerald-200';
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${tone}`}>
        <Icon className="w-3 h-3" />
        {isUp ? `+${pct}%` : `${pct}%`} vs prev
      </span>
    );
  };

  return (
    <section className="space-y-4">
      {/* Header & Range Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <BarChart3 className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Waste Analytics &amp; Meal Distribution
            </h2>
            <p className="text-xs text-slate-500">
              Prepared vs. served vs. wasted trends and financial loss breakdown
            </p>
          </div>
        </div>

        <div className="inline-flex items-center bg-slate-100 p-1 rounded-lg self-start sm:self-auto">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setDays(opt.value)}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                days === opt.value
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {loading && (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
          Loading analytics...
        </div>
      )}

      {error && !loading && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-xs text-rose-700">
          {error}
        </div>
      )}

      {!loading && !error && data && data.summary.entryCount === 0 && (
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-8 text-center text-sm text-slate-500">
          No food waste entries recorded in the last {days} days. Log an entry below or switch the date range to see charts.
        </div>
      )}

      {!loading && !error && data && data.summary.entryCount > 0 && (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Total Wasted</span>
                <AlertTriangle className="w-4 h-4 text-amber-500" />
              </div>
              <div className="text-2xl font-bold text-slate-900">
                {data.summary.totalWasted.toLocaleString('en-IN')}
              </div>
              <div>{formatChangeBadge(data.comparison.wasteChangePct)}</div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Estimated Loss</span>
                <IndianRupee className="w-4 h-4 text-rose-500" />
              </div>
              <div className="text-2xl font-bold text-slate-900">
                ₹{data.summary.totalCost.toLocaleString('en-IN')}
              </div>
              <div>{formatChangeBadge(data.comparison.costChangePct)}</div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Waste Rate</span>
                <TrendingDown className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-2xl font-bold text-slate-900">
                {data.summary.wasteRate}%
              </div>
              <p className="text-[11px] text-slate-500">of prepared quantity</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Meal Consumption</span>
                <Utensils className="w-4 h-4 text-emerald-700" />
              </div>
              <div className="text-2xl font-bold text-emerald-700">
                {data.summary.consumptionRate}%
              </div>
              <p className="text-[11px] text-slate-500">
                {data.summary.totalServed.toLocaleString('en-IN')} / {data.summary.totalPrepared.toLocaleString('en-IN')} served
              </p>
            </div>
          </div>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Daily Trend */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">
                Daily Trend (Served vs. Wasted)
              </h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.dailyTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Area
                      type="monotone"
                      dataKey="served"
                      name="Served"
                      stroke="#047857"
                      fill="#d1fae5"
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="wasted"
                      name="Wasted"
                      stroke="#e11d48"
                      fill="#ffe4e6"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Meal Distribution */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">
                Meal Distribution (Prepared vs. Served vs. Wasted)
              </h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.byMealType}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="mealType" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="prepared" name="Prepared" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="served" name="Served" fill="#047857" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="wasted" name="Wasted" fill="#e11d48" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Waste Reasons */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">
                Waste by Reason
              </h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.byReason}
                      dataKey="wastedQty"
                      nameKey="reason"
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      label={({ name, percent }) =>
                        `${name} ${(percent * 100).toFixed(0)}%`
                      }
                    >
                      {data.byReason.map((_, idx) => (
                        <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Top Wasted Foods */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">
                Top Wasted Foods (by ₹ Loss)
              </h3>
              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {data.topWastedFoods.map((item) => (
                  <div
                    key={item.foodName}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">{item.foodName}</div>
                      <div className="text-slate-500">
                        {item.wastedQty} {item.unit} wasted • {item.occurrences} logs
                      </div>
                    </div>
                    <div className="font-bold text-rose-700">
                      ₹{item.cost.toLocaleString('en-IN')}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
