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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Food Waste & Leftover Tracking
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Track every food wasted per day, meal, quantity, reason, and cost impact.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
            <Calendar className="w-4 h-4 text-slate-400" />
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="text-xs text-slate-700 outline-none"
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="text-xs text-slate-400 hover:text-slate-700"
              >
                Clear
              </button>
            )}
          </div>

          {canRecord && (
            <Button leftIcon={<Plus className="w-4 h-4" />} onClick={() => setIsOpen(true)}>
              Log Meal Waste
            </Button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-red-50 text-red-600">
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">TOTAL WASTED</div>
              <div className="text-xl font-bold text-slate-900">{totalWasted} units</div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-amber-50 text-amber-600">
              <Percent className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">WASTE RATE</div>
              <div className="text-xl font-bold text-slate-900">{wastePct}%</div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-slate-100 text-slate-700">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">TOTAL PREPARED</div>
              <div className="text-xl font-bold text-slate-900">{totalPrepared} units</div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-700">
              <IndianRupee className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">ESTIMATED LOSS</div>
              <div className="text-xl font-bold text-slate-900">₹{totalCost.toLocaleString('en-IN')}</div>
            </div>
          </CardContent>
        </Card>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}

           <WasteAnalyticsPanel />

      {/* Daily Summary Strip */}
      {dailyTotals.length > 0 && (
        <Card>
          <CardContent className="p-4 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Daily Waste Summary</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {dailyTotals.slice(0, 8).map((d) => (
                <div
                  key={d.date}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-1"
                >
                  <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                    <span>{d.date}</span>
                    <span className="text-red-600">{d.wastedQty} wasted</span>
                  </div>
                  <div className="text-[11px] text-slate-600 truncate">
                    Foods: {d.foods.join(', ')}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {d.entries} log{d.entries === 1 ? '' : 's'} • ₹{d.cost.toLocaleString('en-IN')} loss
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Detailed Waste Table */}
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          {loading ? (
            <div className="p-10 flex justify-center text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading food waste logs...
            </div>
          ) : records.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              No food waste entries recorded yet. Click <strong>Log Meal Waste</strong> to record what food was wasted.
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Meal</th>
                  <th className="py-3 px-4">Food Item</th>
                  <th className="py-3 px-4">Prepared</th>
                  <th className="py-3 px-4">Served</th>
                  <th className="py-3 px-4">Wasted</th>
                  <th className="py-3 px-4">Waste %</th>
                  <th className="py-3 px-4">Reason</th>
                  <th className="py-3 px-4">Loss (₹)</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((r) => {
                  const pct =
                    r.preparedQty > 0
                      ? Math.round((r.wastedQty / r.preparedQty) * 1000) / 10
                      : 0;
                  return (
                    <tr key={r._id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4 font-medium text-slate-900">
                        {new Date(r.date).toISOString().slice(0, 10)}
                      </td>
                      <td className="py-3 px-4 text-slate-700">{r.mealType}</td>
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {r.foodName}
                        {r.notes && (
                          <div className="text-xs font-normal text-slate-400">{r.notes}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {r.preparedQty} {r.unit}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {r.servedQty} {r.unit}
                      </td>
                      <td className="py-3 px-4 font-semibold text-red-600">
                        {r.wastedQty} {r.unit}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-red-50 text-red-700">
                          {pct}%
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-700">{r.reason}</td>
                      <td className="py-3 px-4 text-slate-700">₹{r.estimatedCost || 0}</td>
                      <td className="py-3 px-4 text-right">
                        {canRecord && (
                          <button
                            type="button"
                            onClick={() => handleDelete(r._id)}
                            className="p-1 text-slate-400 hover:text-red-600"
                            title="Delete entry"
                          >
                            <Trash2 className="w-4 h-4" />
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
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full shadow-xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h2 className="font-bold text-slate-900">Log Food Waste</h2>
              <button type="button" onClick={() => setIsOpen(false)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {formError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Meal Type</label>
                  <select
                    value={mealType}
                    onChange={(e) => setMealType(e.target.value as MealType)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="Breakfast">Breakfast</option>
                    <option value="Lunch">Lunch</option>
                    <option value="Snack">Snack</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Food Item Wasted
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Steamed Rice, Dal Tadka"
                    value={foodName}
                    onChange={(e) => setFoodName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Unit</label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as WasteUnit)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="servings">servings</option>
                    <option value="g">g (grams)</option>
                    <option value="ml">ml</option>
                    <option value="piece">piece</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Prepared</label>
                  <input
                    type="number"
                    min={0.1}
                    step="any"
                    required
                    value={preparedQty}
                    onChange={(e) => setPreparedQty(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Served</label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    required
                    value={servedQty}
                    onChange={(e) => setServedQty(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Wasted</label>
                  <input
                    type="number"
                    min={0.1}
                    step="any"
                    required
                    value={wastedQty}
                    onChange={(e) => setWastedQty(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Reason</label>
                  <select
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Estimated Cost (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={estimatedCost}
                    onChange={(e) => setEstimatedCost(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
                <input
                  type="text"
                  placeholder="Optional details..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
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

