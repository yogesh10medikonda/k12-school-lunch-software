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
} from 'lucide-react';
import { apiClient } from '@/lib/api/client';
import { useRole } from '@/lib/auth/roles';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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

export default function FoodWastePage() {
  const { hasPermission } = useRole();
  const canRecord = hasPermission('record_food_waste');

  const [records, setRecords] = React.useState<WasteRecord[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [dateFilter, setDateFilter] = React.useState<string>('');

  // Modal state
  const [isOpen, setIsOpen] = React.useState(false);
  const [date, setDate] = React.useState(localDateKey());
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

  const loadRecords = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = dateFilter ? `?dateFrom=${dateFilter}&dateTo=${dateFilter}` : '';
      const res = await apiClient<WasteRecord[]>(`/food-waste${qs}`);
      setRecords(Array.isArray(res.data) ? res.data : []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load food waste records');
    } finally {
      setLoading(false);
    }
  }, [dateFilter]);

  React.useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  // Summary metrics + daily grouping
  const { totalPrepared, totalWasted, totalCost, wastePct, dailyTotals } = React.useMemo(() => {
    let prep = 0;
    let wast = 0;
    let cost = 0;
    const byDay: Record<
      string,
      { date: string; entries: number; wastedQty: number; cost: number; foods: string[] }
    > = {};

    for (const r of records) {
      prep += r.preparedQty || 0;
      wast += r.wastedQty || 0;
      cost += r.estimatedCost || 0;

      const dayKey = new Date(r.date).toISOString().slice(0, 10);
      if (!byDay[dayKey]) {
        byDay[dayKey] = { date: dayKey, entries: 0, wastedQty: 0, cost: 0, foods: [] };
      }
      byDay[dayKey].entries += 1;
      byDay[dayKey].wastedQty += r.wastedQty;
      byDay[dayKey].cost += r.estimatedCost || 0;
      if (!byDay[dayKey].foods.includes(r.foodName)) {
        byDay[dayKey].foods.push(r.foodName);
      }
    }

    const pct = prep > 0 ? Math.round((wast / prep) * 1000) / 10 : 0;
    return {
      totalPrepared: Math.round(prep * 10) / 10,
      totalWasted: Math.round(wast * 10) / 10,
      totalCost: Math.round(cost * 100) / 100,
      wastePct: pct,
      dailyTotals: Object.values(byDay).sort((a, b) => b.date.localeCompare(a.date)),
    };
  }, [records]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    try {
      await apiClient('/food-waste', {
        method: 'POST',
        body: JSON.stringify({
          date,
          mealType,
          foodName,
          preparedQty: Number(preparedQty),
          servedQty: Number(servedQty),
          wastedQty: Number(wastedQty),
          unit,
          reason,
          estimatedCost: Number(estimatedCost) || 0,
          notes,
        }),
      });
      setIsOpen(false);
      setFoodName('');
      setNotes('');
      await loadRecords();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Failed to log waste');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this waste entry?')) return;
    try {
      await apiClient(`/food-waste/${id}`, { method: 'DELETE' });
      await loadRecords();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to delete');
    }
  };

  const kpis = [
    {
      label: 'TOTAL WASTED',
      value: `${totalWasted} units`,
      icon: Trash2,
      accent:
        'text-rose-700 bg-gradient-to-br from-rose-50 to-pink-100/70 ring-1 ring-rose-200/70',
    },
    {
      label: 'WASTE RATE',
      value: `${wastePct}%`,
      icon: Percent,
      accent:
        'text-amber-700 bg-gradient-to-br from-amber-50 to-orange-100/70 ring-1 ring-amber-200/70',
    },
    {
      label: 'TOTAL PREPARED',
      value: `${totalPrepared} units`,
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

          {canRecord && (
            <Button
              type="button"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setIsOpen(true)}
              className="bg-emerald-500 font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 hover:bg-emerald-400"
            >
              Log Meal Waste
            </Button>
          )}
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
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
            >
              Clear filter
            </button>
          )}
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-900">
          Showing <span className="font-bold text-emerald-950">{records.length}</span> log
          {records.length === 1 ? '' : 's'}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map(({ label, value, icon: Icon, accent }) => (
          <Card
            key={label}
            className="rounded-3xl border-slate-200/90 bg-white/90 shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md"
          >
            <CardContent className="flex items-center justify-between gap-3 p-5">
              <div className="min-w-0 space-y-1">
                <div className="break-words text-[11px] font-bold tracking-wider text-slate-500">
                  {label}
                </div>
                <div className="break-words text-[clamp(1.25rem,2.2vw,1.6rem)] font-extrabold tracking-tight text-slate-900">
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
        <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
          <span className="break-words">{error}</span>
        </div>
      )}

      <WasteAnalyticsPanel />

      {/* Daily Summary Strip */}
      {dailyTotals.length > 0 && (
        <Card className="rounded-3xl border-slate-200/90 bg-white/95 shadow-sm">
          <CardContent className="space-y-4 p-5">
            <h2 className="text-sm font-bold text-slate-900">Daily Waste Summary</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {dailyTotals.slice(0, 8).map((d) => (
                <div
                  key={d.date}
                  className="min-w-0 space-y-1.5 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-3.5 transition hover:border-emerald-300 hover:bg-emerald-50/30"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1 text-xs font-bold text-slate-900">
                    <span className="font-mono">{d.date}</span>
                    <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-rose-700 ring-1 ring-rose-200/70">
                      {d.wastedQty} wasted
                    </span>
                  </div>
                  <div className="truncate text-[11px] text-slate-600">
                    Foods: {d.foods.join(', ')}
                  </div>
                  <div className="text-[11px] font-medium text-slate-500">
                    {d.entries} log{d.entries === 1 ? '' : 's'} • ₹
                    {d.cost.toLocaleString('en-IN')} loss
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Detailed Waste Table */}
      <Card className="overflow-hidden rounded-3xl border-slate-200/90 bg-white/95 shadow-sm">
        <CardContent className="overflow-x-auto p-0">
          {loading ? (
            <div className="flex items-center justify-center p-12 text-sm text-slate-500">
              <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-700" aria-hidden="true" />
              Loading food waste logs...
            </div>
          ) : records.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              No food waste entries recorded yet. Click{' '}
              <strong className="text-slate-800">Log Meal Waste</strong> to record what food was
              wasted.
            </div>
          ) : (
            <table className="w-full border-collapse divide-y divide-slate-100 text-left text-sm">
              <thead className="bg-slate-50/90">
                <tr className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="whitespace-nowrap px-4 py-3">Date</th>
                  <th className="whitespace-nowrap px-4 py-3">Meal</th>
                  <th className="whitespace-nowrap px-4 py-3">Food Item</th>
                  <th className="whitespace-nowrap px-4 py-3">Prepared</th>
                  <th className="whitespace-nowrap px-4 py-3">Served</th>
                  <th className="whitespace-nowrap px-4 py-3">Wasted</th>
                  <th className="whitespace-nowrap px-4 py-3">Waste %</th>
                  <th className="whitespace-nowrap px-4 py-3">Reason</th>
                  <th className="whitespace-nowrap px-4 py-3">Loss (₹)</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-800">
                {records.map((r) => {
                  const pct =
                    r.preparedQty > 0
                      ? Math.round((r.wastedQty / r.preparedQty) * 1000) / 10
                      : 0;
                  return (
                    <tr key={r._id} className="transition-colors hover:bg-emerald-50/40">
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                        {new Date(r.date).toISOString().slice(0, 10)}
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
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-600">
                        {r.preparedQty} {r.unit}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-600">
                        {r.servedQty} {r.unit}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-bold text-rose-700">
                        {r.wastedQty} {r.unit}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                          {pct}%
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-slate-700">
                        {r.reason}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-medium text-slate-800">
                        ₹{(r.estimatedCost || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        {canRecord && (
                          <button
                            type="button"
                            onClick={() => handleDelete(r._id)}
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                            title="Delete entry"
                            aria-label={`Delete waste entry for ${r.foodName}`}
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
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
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h2 id="log-waste-modal-title" className="text-base font-bold text-slate-900">
                Log Food Waste
              </h2>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close modal"
                className="rounded-xl p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              {formError && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Date</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Meal Type</label>
                  <select
                    value={mealType}
                    onChange={(e) => setMealType(e.target.value as MealType)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  >
                    <option value="Breakfast">Breakfast</option>
                    <option value="Lunch">Lunch</option>
                    <option value="Snack">Snack</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1 sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Food Item Wasted
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Steamed Rice, Dal Tadka"
                    value={foodName}
                    onChange={(e) => setFoodName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Unit</label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as WasteUnit)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  >
                    <option value="servings">servings</option>
                    <option value="g">g (grams)</option>
                    <option value="ml">ml</option>
                    <option value="piece">piece</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Prepared</label>
                  <input
                    type="number"
                    min={0.1}
                    step="any"
                    required
                    value={preparedQty}
                    onChange={(e) => setPreparedQty(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Served</label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    required
                    value={servedQty}
                    onChange={(e) => setServedQty(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Wasted</label>
                  <input
                    type="number"
                    min={0.1}
                    step="any"
                    required
                    value={wastedQty}
                    onChange={(e) => setWastedQty(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Reason</label>
                  <select
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  >
                    {REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Estimated Cost (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={estimatedCost}
                    onChange={(e) => setEstimatedCost(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Notes</label>
                <input
                  type="text"
                  placeholder="Optional details..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
                <Button type="button" variant="outline" onClick={() => setIsOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? 'Saving...' : 'Save Waste Log'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
