'use client';

import * as React from 'react';
import {
  Trash2,
  Plus,
  X,
  Loader2,
  AlertCircle,
  Scale,
  IndianRupee,
  Percent,
  Calendar,
  RefreshCw,
} from 'lucide-react';
import { apiClient } from '@/lib/api/client';
import { useRole } from '@/lib/auth/roles';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { WasteAnalyticsPanel } from '@/components/food-waste/WasteAnalyticsPanel';

type MealType = 'Breakfast' | 'Lunch' | 'Snack';
type WasteUnit = 'g' | 'ml' | 'piece' | 'servings';

interface WasteRecord {
  _id: string;
  date: string;
  mealType: MealType;
  foodName: string;
  preparedQty: number;
  servedQty: number;
  wastedQty: number;
  unit: WasteUnit;
  reason: string;
  estimatedCost: number;
  notes?: string;
}

const REASONS = [
  'Overproduction',
  'Plate Waste',
  'Spoilage / Expired',
  'Preparation Trim',
  'Quality Issue',
  'Other',
];

function localDateKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDateKey(value?: string | null): string {
  if (!value) return '—';
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? '—' : parsed.toISOString().slice(0, 10);
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function getWasteBadgeClass(rate: number): string {
  if (rate > 10) return 'border-rose-200 bg-rose-50 text-rose-700';
  if (rate > 5) return 'border-amber-200 bg-amber-50 text-amber-800';
  return 'border-emerald-200 bg-emerald-50 text-emerald-700';
}

function getWasteAccentClass(rate: number): string {
  if (rate > 10) {
    return 'text-rose-700 bg-gradient-to-br from-rose-50 to-pink-100/70 ring-1 ring-rose-200/70';
  }
  if (rate > 5) {
    return 'text-amber-700 bg-gradient-to-br from-amber-50 to-orange-100/70 ring-1 ring-amber-200/70';
  }
  return 'text-emerald-700 bg-gradient-to-br from-emerald-50 to-teal-100/80 ring-1 ring-emerald-200/70';
}

export default function FoodWastePage() {
  const { hasPermission } = useRole();
  const canRecord = hasPermission('record_food_waste');

  const [records, setRecords] = React.useState<WasteRecord[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [dateFilter, setDateFilter] = React.useState<string>('');
  const [analyticsKey, setAnalyticsKey] = React.useState(0);

  // Create modal state
  const [isOpen, setIsOpen] = React.useState(false);
  const [date, setDate] = React.useState('');
  const [mealType, setMealType] = React.useState<MealType>('Lunch');
  const [foodName, setFoodName] = React.useState('');
  const [preparedQty, setPreparedQty] = React.useState<number>(100);
  const [servedQty, setServedQty] = React.useState<number>(85);
  const [wastedQty, setWastedQty] = React.useState<number>(15);
  const [unit, setUnit] = React.useState<WasteUnit>('servings');
  const [reason, setReason] = React.useState('Overproduction');
  const [estimatedCost, setEstimatedCost] = React.useState<number>(0);
  const [notes, setNotes] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = React.useState<WasteRecord | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const requestIdRef = React.useRef(0);

  const loadRecords = React.useCallback(
    async (isRefresh = false) => {
      const requestId = ++requestIdRef.current;
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);
      try {
        const qs = dateFilter
          ? `?dateFrom=${encodeURIComponent(dateFilter)}&dateTo=${encodeURIComponent(dateFilter)}`
          : '';
        const res = await apiClient<WasteRecord[]>(`/food-waste${qs}`);
        if (requestId !== requestIdRef.current) return;
        setRecords(Array.isArray(res.data) ? res.data : []);
      } catch (err: unknown) {
        if (requestId !== requestIdRef.current) return;
        setError(err instanceof Error ? err.message : 'Failed to load food waste records');
      } finally {
        if (requestId === requestIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [dateFilter]
  );

  React.useEffect(() => {
    loadRecords(false);
  }, [loadRecords]);

  // Close create modal on Escape when idle
  React.useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, submitting]);

  const openLogModal = () => {
    setDate(dateFilter || localDateKey());
    setFormError(null);
    setIsOpen(true);
  };

  const closeLogModal = () => {
    if (submitting) return;
    setIsOpen(false);
    setFormError(null);
  };

  // Summary metrics + daily grouping
  const { totalPrepared, totalServed, totalWasted, totalCost, wastePct, dailyTotals } =
    React.useMemo(() => {
      let prep = 0;
      let serv = 0;
      let wast = 0;
      let cost = 0;
      const byDay: Record<
        string,
        { date: string; entries: number; wastedQty: number; cost: number; foods: string[] }
      > = {};

      for (const r of records) {
        prep += Number(r.preparedQty) || 0;
        serv += Number(r.servedQty) || 0;
        wast += Number(r.wastedQty) || 0;
        cost += Number(r.estimatedCost) || 0;

        const dayKey = formatDateKey(r.date);
        if (!byDay[dayKey]) {
          byDay[dayKey] = { date: dayKey, entries: 0, wastedQty: 0, cost: 0, foods: [] };
        }
        byDay[dayKey].entries += 1;
        byDay[dayKey].wastedQty = round1(byDay[dayKey].wastedQty + (Number(r.wastedQty) || 0));
        byDay[dayKey].cost = round2(byDay[dayKey].cost + (Number(r.estimatedCost) || 0));
        if (r.foodName && !byDay[dayKey].foods.includes(r.foodName)) {
          byDay[dayKey].foods.push(r.foodName);
        }
      }

      const pct = prep > 0 ? round1((wast / prep) * 100) : 0;
      return {
        totalPrepared: round1(prep),
        totalServed: round1(serv),
        totalWasted: round1(wast),
        totalCost: round2(cost),
        wastePct: pct,
        dailyTotals: Object.values(byDay).sort((a, b) => b.date.localeCompare(a.date)),
      };
    }, [records]);

  const liveModalWastePct =
    preparedQty > 0 ? round1((Math.max(0, wastedQty) / preparedQty) * 100) : 0;
  const remainingFromPrepared = round1(Math.max(0, preparedQty - servedQty));
  const exceedsPrepared = preparedQty > 0 && servedQty + wastedQty > preparedQty + 0.01;
  const differsFromRemaining =
    preparedQty > 0 && servedQty >= 0 && Math.abs(wastedQty - remainingFromPrepared) > 0.01;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const trimmedName = foodName.trim();
    if (!trimmedName) {
      setFormError('Please enter the food item name.');
      return;
    }
    if (!Number.isFinite(preparedQty) || preparedQty <= 0) {
      setFormError('Prepared quantity must be greater than 0.');
      return;
    }
    if (!Number.isFinite(servedQty) || servedQty < 0) {
      setFormError('Served quantity cannot be negative.');
      return;
    }
    if (!Number.isFinite(wastedQty) || wastedQty <= 0) {
      setFormError('Wasted quantity must be greater than 0.');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      await apiClient('/food-waste', {
        method: 'POST',
        body: JSON.stringify({
          date: date || localDateKey(),
          mealType,
          foodName: trimmedName,
          preparedQty: Number(preparedQty),
          servedQty: Number(servedQty),
          wastedQty: Number(wastedQty),
          unit,
          reason,
          estimatedCost: Math.max(0, Number(estimatedCost) || 0),
          notes: notes.trim(),
        }),
      });
      setIsOpen(false);
      setFoodName('');
      setEstimatedCost(0);
      setNotes('');
      setAnalyticsKey((k) => k + 1);
      await loadRecords(true);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Failed to log waste');
    } finally {
      setSubmitting(false);
    }
  };

  const executeDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setError(null);
    try {
      await apiClient(`/food-waste/${deleteTarget._id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      setAnalyticsKey((k) => k + 1);
      await loadRecords(true);
    } catch (err: unknown) {
      setDeleteTarget(null);
      setError(err instanceof Error ? err.message : 'Failed to delete waste entry');
    } finally {
      setDeleting(false);
    }
  };

  const kpis = [
    {
      label: 'TOTAL WASTED',
      value: `${totalWasted.toLocaleString('en-IN')} units`,
      icon: Trash2,
      accent:
        'text-rose-700 bg-gradient-to-br from-rose-50 to-pink-100/70 ring-1 ring-rose-200/70',
    },
    {
      label: 'WASTE RATE',
      value: `${wastePct}%`,
      icon: Percent,
      accent: getWasteAccentClass(wastePct),
    },
    {
      label: 'TOTAL PREPARED',
      value: `${totalPrepared.toLocaleString('en-IN')} units`,
      icon: Scale,
      accent:
        'text-teal-700 bg-gradient-to-br from-teal-50 to-emerald-100/80 ring-1 ring-teal-200/70',
    },
    {
      label: 'ESTIMATED LOSS',
      value: `₹${totalCost.toLocaleString('en-IN')}`,
      icon: IndianRupee,
      accent:
        'text-emerald-700 bg-gradient-to-br from-emerald-50 to-green-100/80 ring-1 ring-emerald-200/70',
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
              <Trash2 className="h-3 w-3 shrink-0" aria-hidden="true" />
              Waste Reduction &amp; Yield
            </span>
            <h1 className="break-words text-[clamp(1.4rem,3vw,2rem)] font-extrabold tracking-tight">
              Food Waste &amp; Leftover Tracking
            </h1>
            <p className="max-w-2xl break-words text-xs text-slate-300 sm:text-sm">
              Track every food wasted per day, meal, quantity, reason, and cost impact.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setAnalyticsKey((k) => k + 1);
                loadRecords(true);
              }}
              disabled={loading || refreshing}
              aria-label="Refresh food waste logs"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-medium text-white backdrop-blur-sm transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 shrink-0 ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{refreshing ? 'Refreshing…' : 'Refresh'}</span>
            </button>

            {canRecord && (
              <Button
                type="button"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={openLogModal}
                className="bg-emerald-500 font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 hover:bg-emerald-400"
              >
                Log Meal Waste
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Date Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white/90 px-4 py-3 shadow-sm backdrop-blur-sm">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-1.5 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/20">
            <Calendar className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <input
              type="date"
              aria-label="Filter waste records by date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="bg-transparent text-xs font-medium text-slate-800 outline-none sm:text-sm"
            />
          </div>

          {dateFilter && (
            <button
              type="button"
              onClick={() => setDateFilter('')}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
            >
              Clear filter
            </button>
          )}
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 px-3 py-1 text-xs font-medium whitespace-nowrap text-emerald-900">
          Showing <span className="font-bold tabular-nums text-emerald-950">{records.length}</span>{' '}
          log{records.length === 1 ? '' : 's'}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map(({ label, value, icon: Icon, accent }) => (
          <Card
            key={label}
            className="min-w-0 rounded-3xl border-slate-200/90 bg-white/90 shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0"
          >
            <CardContent className="flex min-w-0 items-center justify-between gap-3 p-5">
              <div className="min-w-0 space-y-1">
                <div className="break-words text-[11px] font-bold tracking-wider text-slate-500">
                  {label}
                </div>
                <div className="break-words text-[clamp(1.25rem,2.2vw,1.6rem)] font-extrabold tracking-tight tabular-nums text-slate-900">
                  {value}
                </div>
              </div>
              <div className={`shrink-0 rounded-2xl p-2.5 ${accent}`}>
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          <div className="flex min-w-0 items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
            <span className="break-words">{error}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => loadRecords(records.length > 0)}
            disabled={loading || refreshing}
            className="shrink-0 border-rose-300 text-rose-800 hover:bg-rose-100"
          >
            Retry
          </Button>
        </div>
      )}

      <WasteAnalyticsPanel key={analyticsKey} />

      {/* Daily Summary Strip */}
      {dailyTotals.length > 0 && (
        <Card className="min-w-0 rounded-3xl border-slate-200/90 bg-white/95 shadow-sm">
          <CardContent className="space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">Daily Waste Summary</h2>
              <span className="text-xs text-slate-500">Click a date to filter logs</span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {dailyTotals.slice(0, 8).map((d) => {
                const isActive = dateFilter === d.date;
                const isFilterable = /^\d{4}-\d{2}-\d{2}$/.test(d.date);
                return (
                  <button
                    key={d.date}
                    type="button"
                    disabled={!isFilterable}
                    aria-pressed={isActive}
                    onClick={() => {
                      if (!isFilterable) return;
                      setDateFilter((prev) => (prev === d.date ? '' : d.date));
                    }}
                    className={`min-w-0 space-y-1.5 rounded-2xl border p-3.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:cursor-default ${
                      isActive
                        ? 'border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-600/20'
                        : 'border-slate-200/90 bg-slate-50/70 hover:border-emerald-300 hover:bg-emerald-50/30'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1 text-xs font-bold text-slate-900">
                      <span className="font-mono tabular-nums">{d.date}</span>
                      <span className="whitespace-nowrap rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-rose-700 ring-1 ring-rose-200/70">
                        {d.wastedQty} wasted
                      </span>
                    </div>
                    <div className="line-clamp-2 break-words text-[11px] text-slate-600">
                      Foods: {d.foods.join(', ')}
                    </div>
                    <div className="break-words text-[11px] font-medium tabular-nums text-slate-500">
                      {d.entries} log{d.entries === 1 ? '' : 's'} • ₹
                      {d.cost.toLocaleString('en-IN')} loss
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Detailed Waste Table */}
      <Card className="overflow-hidden rounded-3xl border-slate-200/90 bg-white/95 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
          <div className="flex min-w-0 items-center gap-2 text-sm font-bold text-slate-900">
            <Trash2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <span className="break-words">Food Waste Logs</span>
          </div>
          {!loading && (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50 px-3 py-0.5 text-xs font-semibold whitespace-nowrap tabular-nums text-emerald-900">
              {records.length} record{records.length === 1 ? '' : 's'}
            </span>
          )}
        </div>

        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center p-12 text-sm text-slate-500">
              <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-700" aria-hidden="true" />
              Loading food waste logs...
            </div>
          ) : records.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              {dateFilter ? (
                <>
                  No food waste entries found for <strong className="text-slate-800">{dateFilter}</strong>.{' '}
                  <button
                    type="button"
                    onClick={() => setDateFilter('')}
                    className="font-semibold text-emerald-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
                  >
                    Clear filter
                  </button>{' '}
                  to view all logs.
                </>
              ) : (
                <>
                  No food waste entries recorded yet.
                  {canRecord && (
                    <>
                      {' '}
                      Click <strong className="text-slate-800">Log Meal Waste</strong> to record what food was
                      wasted.
                    </>
                  )}
                </>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse divide-y divide-slate-100 text-left text-sm">
                <thead className="bg-slate-50/90">
                  <tr className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <th className="whitespace-nowrap px-4 py-3">Date</th>
                    <th className="whitespace-nowrap px-4 py-3">Meal</th>
                    <th className="whitespace-nowrap px-4 py-3">Food Item</th>
                    <th className="whitespace-nowrap px-4 py-3 text-right">Prepared</th>
                    <th className="whitespace-nowrap px-4 py-3 text-right">Served</th>
                    <th className="whitespace-nowrap px-4 py-3 text-right">Wasted</th>
                    <th className="whitespace-nowrap px-4 py-3 text-center">Waste %</th>
                    <th className="whitespace-nowrap px-4 py-3">Reason</th>
                    <th className="whitespace-nowrap px-4 py-3 text-right">Loss (₹)</th>
                    {canRecord && (
                      <th className="whitespace-nowrap px-4 py-3 text-right">Action</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  {records.map((r) => {
                    const pct =
                      r.preparedQty > 0
                        ? round1((r.wastedQty / r.preparedQty) * 100)
                        : 0;
                    return (
                      <tr key={r._id} className="transition-colors hover:bg-emerald-50/40">
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold tabular-nums text-slate-900">
                          {formatDateKey(r.date)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span className="rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                            {r.mealType}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          <div className="break-words">{r.foodName}</div>
                          {r.notes && (
                            <div className="break-words text-xs font-normal text-slate-400">
                              {r.notes}
                            </div>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-600">
                          {r.preparedQty} {r.unit}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-600">
                          {r.servedQty} {r.unit}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs font-bold tabular-nums text-rose-700">
                          {r.wastedQty} {r.unit}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-center">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${getWasteBadgeClass(pct)}`}
                          >
                            {pct}%
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-slate-700">
                          {r.reason}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs font-medium tabular-nums text-slate-800">
                          ₹{(r.estimatedCost || 0).toLocaleString('en-IN')}
                        </td>
                        {canRecord && (
                          <td className="whitespace-nowrap px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(r)}
                              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                              title="Delete entry"
                              aria-label={`Delete waste entry for ${r.foodName}`}
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="border-t-2 border-slate-200 bg-slate-50/90 text-xs font-bold text-slate-900">
                  <tr>
                    <td
                      colSpan={3}
                      className="whitespace-nowrap px-4 py-3 uppercase tracking-wide text-slate-600"
                    >
                      Total ({records.length} log{records.length === 1 ? '' : 's'})
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums">
                      {totalPrepared.toLocaleString('en-IN')}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums">
                      {totalServed.toLocaleString('en-IN')}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums text-rose-700">
                      {totalWasted.toLocaleString('en-IN')}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-center">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${getWasteBadgeClass(wastePct)}`}
                      >
                        {wastePct}%
                      </span>
                    </td>
                    <td className="px-4 py-3" />
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums text-emerald-800">
                      ₹{totalCost.toLocaleString('en-IN')}
                    </td>
                    {canRecord && <td className="px-4 py-3" />}
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Log Waste Modal */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="log-waste-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeLogModal();
          }}
        >
          <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-6 py-4">
              <h2
                id="log-waste-modal-title"
                className="min-w-0 break-words text-base font-bold text-slate-900"
              >
                Log Food Waste
              </h2>
              <button
                type="button"
                onClick={closeLogModal}
                disabled={submitting}
                aria-label="Close modal"
                className="shrink-0 rounded-xl p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:opacity-50"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              {formError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="break-words">{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="min-w-0 space-y-1">
                  <label htmlFor="waste-date" className="block text-xs font-semibold text-slate-700">
                    Date
                  </label>
                  <input
                    id="waste-date"
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full min-w-0 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
                <div className="min-w-0 space-y-1">
                  <label
                    htmlFor="waste-meal-type"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Meal Type
                  </label>
                  <select
                    id="waste-meal-type"
                    value={mealType}
                    onChange={(e) => setMealType(e.target.value as MealType)}
                    className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  >
                    <option value="Breakfast">Breakfast</option>
                    <option value="Lunch">Lunch</option>
                    <option value="Snack">Snack</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="min-w-0 space-y-1 sm:col-span-2">
                  <label
                    htmlFor="waste-food-name"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Food Item Wasted
                  </label>
                  <input
                    id="waste-food-name"
                    type="text"
                    required
                    placeholder="e.g., Steamed Rice, Dal Tadka"
                    value={foodName}
                    onChange={(e) => setFoodName(e.target.value)}
                    className="w-full min-w-0 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
                <div className="min-w-0 space-y-1">
                  <label htmlFor="waste-unit" className="block text-xs font-semibold text-slate-700">
                    Unit
                  </label>
                  <select
                    id="waste-unit"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as WasteUnit)}
                    className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  >
                    <option value="servings">servings</option>
                    <option value="g">g (grams)</option>
                    <option value="ml">ml</option>
                    <option value="piece">piece</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="min-w-0 space-y-1">
                    <label
                      htmlFor="waste-prepared"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Prepared
                    </label>
                    <input
                      id="waste-prepared"
                      type="number"
                      min={0.1}
                      step="any"
                      required
                      value={preparedQty}
                      onChange={(e) => setPreparedQty(Number(e.target.value))}
                      className="w-full min-w-0 rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <label
                      htmlFor="waste-served"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Served
                    </label>
                    <input
                      id="waste-served"
                      type="number"
                      min={0}
                      step="any"
                      required
                      value={servedQty}
                      onChange={(e) => setServedQty(Number(e.target.value))}
                      className="w-full min-w-0 rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <label
                      htmlFor="waste-wasted"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Wasted
                    </label>
                    <input
                      id="waste-wasted"
                      type="number"
                      min={0.1}
                      step="any"
                      required
                      value={wastedQty}
                      onChange={(e) => setWastedQty(Number(e.target.value))}
                      className="w-full min-w-0 rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                </div>

                {preparedQty > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
                    <span className="tabular-nums">
                      Waste Rate: <strong className="text-slate-900">{liveModalWastePct}%</strong>
                      {exceedsPrepared && (
                        <span className="ml-2 font-semibold text-amber-700">
                          (Served + Wasted exceeds Prepared)
                        </span>
                      )}
                    </span>
                    {differsFromRemaining && remainingFromPrepared > 0 && (
                      <button
                        type="button"
                        onClick={() => setWastedQty(remainingFromPrepared)}
                        className="font-semibold text-emerald-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
                      >
                        Set wasted to {remainingFromPrepared}
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="min-w-0 space-y-1">
                  <label
                    htmlFor="waste-reason"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Reason
                  </label>
                  <select
                    id="waste-reason"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  >
                    {REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="min-w-0 space-y-1">
                  <label
                    htmlFor="waste-cost"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Estimated Cost (₹)
                  </label>
                  <input
                    id="waste-cost"
                    type="number"
                    min={0}
                    step="any"
                    value={estimatedCost}
                    onChange={(e) => setEstimatedCost(Number(e.target.value))}
                    className="w-full min-w-0 rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              <div className="min-w-0 space-y-1">
                <label htmlFor="waste-notes" className="block text-xs font-semibold text-slate-700">
                  Notes
                </label>
                <input
                  id="waste-notes"
                  type="text"
                  placeholder="Optional details..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full min-w-0 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeLogModal}
                  disabled={submitting}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  isLoading={submitting}
                  loadingText="Saving…"
                  disabled={submitting}
                >
                  Save Waste Log
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={executeDelete}
        title="Delete Waste Entry"
        description={`Are you sure you want to delete the waste log for "${deleteTarget?.foodName}" on ${formatDateKey(deleteTarget?.date)}? This action cannot be undone.`}
        confirmLabel="Delete Entry"
        variant="danger"
        isLoading={deleting}
      />
    </div>
  );
}
