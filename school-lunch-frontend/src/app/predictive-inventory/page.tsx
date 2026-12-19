
'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import {
  TrendingDown,
  AlertTriangle,
  IndianRupee,
  PackageCheck,
  ShoppingCart,
  Loader2,
  Sparkles,
  RefreshCw,
} from 'lucide-react';

interface VendorQuote {
  vendorId: string;
  vendorName: string;
  price: number;
  unit: string;
}

interface ForecastItem {
  ingredientId: string;
  name: string;
  category: string;
  unit: string;
  onHand: number;
  minStockLevel: number;
  incomingQty: number;
  avgDailyUsage: number;
  totalOutInPeriod: number;
  daysRemaining: number | null;
  suggestedOrderQty: number;
  riskLevel: 'Critical' | 'Low' | 'Watch' | 'Healthy';
  preferredVendor: string | null;
  bestVendor: VendorQuote | null;
  vendorQuotes: VendorQuote[];
  estimatedOrderCost: number;
  potentialSavings: number;
}

interface ForecastSummary {
  totalIngredients: number;
  criticalCount: number;
  lowCount: number;
  watchCount: number;
  healthyCount: number;
  reorderItemCount: number;
  totalEstimatedReorderCost: number;
  potentialSavings: number;
  lookbackDays: number;
  targetCoverDays: number;
}

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'
)
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

const RISK_STYLES: Record<ForecastItem['riskLevel'], string> = {
  Critical: 'bg-rose-50 text-rose-700 border-rose-200',
  Low: 'bg-amber-50 text-amber-700 border-amber-200',
  Watch: 'bg-sky-50 text-sky-700 border-sky-200',
  Healthy: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

const BAR_COLORS: Record<ForecastItem['riskLevel'], string> = {
  Critical: '#e11d48',
  Low: '#d97706',
  Watch: '#0284c7',
  Healthy: '#047857',
};

// Convert vendor quote price into the ingredient's base unit
function toBaseUnitPrice(
  price: number,
  quoteUnit: string,
  baseUnit: string
) {
  const q = quoteUnit.trim().toLowerCase();
  const b = baseUnit.trim().toLowerCase();

  if (q === b) return price;
  if (q === 'kg' && b === 'g') return price / 1000;
  if (q === 'g' && b === 'kg') return price * 1000;

  if (
    (q === 'l' || q === 'ltr' || q === 'liter' || q === 'litre') &&
    b === 'ml'
  ) {
    return price / 1000;
  }

  if (
    q === 'ml' &&
    (b === 'l' || b === 'ltr' || b === 'liter' || b === 'litre')
  ) {
    return price * 1000;
  }

  return price;
}

export default function PredictiveInventoryPage() {
  const [lookbackDays, setLookbackDays] = React.useState(30);
  const [targetCoverDays, setTargetCoverDays] = React.useState(14);
  const [riskFilter, setRiskFilter] = React.useState<
    'ALL' | ForecastItem['riskLevel']
  >('ALL');

  const [summary, setSummary] =
    React.useState<ForecastSummary | null>(null);

  const [items, setItems] = React.useState<ForecastItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Draft PO creation state
  const [creatingId, setCreatingId] = React.useState<string | null>(null);
  const [poMessage, setPoMessage] = React.useState<string | null>(null);

  // Create Draft Purchase Order
  const handleCreateDraftPO = async (item: ForecastItem) => {
    if (!item.bestVendor || item.suggestedOrderQty <= 0) return;

    setCreatingId(item.ingredientId);
    setPoMessage(null);
    setError(null);

    try {
      const unitPrice = toBaseUnitPrice(
        item.bestVendor.price,
        item.bestVendor.unit,
        item.unit
      );

      const res = await fetch(`${API_BASE}/api/purchase-orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          vendor: item.bestVendor.vendorId,
          status: 'Draft',
          items: [
            {
              ingredient: item.ingredientId,
              quantityOrdered: item.suggestedOrderQty,
              unit: item.unit,
              unitPrice,
            },
          ],
          notes: `Auto-generated from Predictive Inventory (${lookbackDays}d lookback, ${targetCoverDays}d cover)`,
        }),
      });

      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(
          json.message || 'Failed to create draft PO'
        );
      }

      setPoMessage(
        `Created ${json.data.poNumber} for ${item.name} (${item.suggestedOrderQty} ${item.unit} from ${item.bestVendor.vendorName})`
      );

      await fetchForecast();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to create draft PO'
      );
    } finally {
      setCreatingId(null);
    }
  };

  const fetchForecast = React.useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(
        `${API_BASE}/api/ai/predictive-inventory?lookbackDays=${lookbackDays}&targetCoverDays=${targetCoverDays}`
      );

      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(
          json.message || 'Failed to load predictive inventory forecast'
        );
      }

      setSummary(json.data.summary);
      setItems(json.data.items || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong.'
      );
    } finally {
      setLoading(false);
    }
  }, [lookbackDays, targetCoverDays]);

  React.useEffect(() => {
    fetchForecast();
  }, [fetchForecast]);

  const filteredItems =
    riskFilter === 'ALL'
      ? items
      : items.filter((item) => item.riskLevel === riskFilter);

  const chartData = items
    .filter((i) => i.daysRemaining !== null)
    .slice(0, 10)
    .map((i) => ({
      name: i.name.length > 14 ? `${i.name.slice(0, 14)}…` : i.name,
      daysRemaining: i.daysRemaining,
      riskLevel: i.riskLevel,
    }));

  return (
    <div className="p-6 max-w-[1400px] mx-auto space-y-6">

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 uppercase tracking-wide">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Phase 4 • Demand Forecast &amp; Procurement</span>
          </div>

          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            Predictive Inventory &amp; Smart Purchase
          </h1>

          <p className="text-sm text-slate-500">
            Forecast stockouts from real consumption, factor in open POs,
            and compare vendor quotes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={lookbackDays}
            onChange={(e) => setLookbackDays(Number(e.target.value))}
            className="text-xs bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          >
            <option value={7}>Usage: Last 7 days</option>
            <option value={14}>Usage: Last 14 days</option>
            <option value={30}>Usage: Last 30 days</option>
            <option value={60}>Usage: Last 60 days</option>
          </select>

          <select
            value={targetCoverDays}
            onChange={(e) => setTargetCoverDays(Number(e.target.value))}
            className="text-xs bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          >
            <option value={7}>Cover: 7 days</option>
            <option value={14}>Cover: 14 days</option>
            <option value={21}>Cover: 21 days</option>
            <option value={30}>Cover: 30 days</option>
          </select>

          <button
            type="button"
            onClick={fetchForecast}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-emerald-700 text-white hover:bg-emerald-800 transition-colors"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
            />
            Refresh
          </button>
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
          Calculating stockout forecasts &amp; vendor prices...
        </div>
      )}

      {/* Error */}
      {error && !loading && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Draft PO confirmation */}
      {poMessage && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-800 flex items-center justify-between gap-2">
          <span>{poMessage}</span>

          <Link
            href="/purchase-orders"
            className="font-semibold underline hover:text-emerald-950 whitespace-nowrap"
          >
            View PO →
          </Link>
        </div>
      )}

      {!loading && !error && summary && (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Shortage Risk</span>
                <AlertTriangle className="w-4 h-4 text-rose-500" />
              </div>

              <div className="text-2xl font-bold text-slate-900">
                {summary.criticalCount + summary.lowCount}
              </div>

              <p className="text-[11px] text-slate-500">
                {summary.criticalCount} critical • {summary.lowCount} low
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Items to Reorder</span>
                <ShoppingCart className="w-4 h-4 text-amber-500" />
              </div>

              <div className="text-2xl font-bold text-slate-900">
                {summary.reorderItemCount}
              </div>

              <p className="text-[11px] text-slate-500">
                out of {summary.totalIngredients} active ingredients
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Est. Reorder Cost</span>
                <IndianRupee className="w-4 h-4 text-emerald-700" />
              </div>

              <div className="text-2xl font-bold text-slate-900">
                ₹{summary.totalEstimatedReorderCost.toLocaleString('en-IN')}
              </div>

              <p className="text-[11px] text-slate-500">
                based on lowest vendor quotes
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Vendor Savings</span>
                <TrendingDown className="w-4 h-4 text-emerald-600" />
              </div>

              <div className="text-2xl font-bold text-emerald-700">
                ₹{summary.potentialSavings.toLocaleString('en-IN')}
              </div>

              <p className="text-[11px] text-slate-500">
                vs highest catalog quotes
              </p>
            </div>

          </div>

          {/* Shortage Horizon Chart */}
          {chartData.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <h2 className="text-sm font-semibold text-slate-900 mb-3">
                Days Remaining Until Stockout (Top 10 Active Burn Items)
              </h2>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#e2e8f0"
                    />

                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />

                    <Tooltip
                      formatter={(v) => [`${v} days`, 'Stockout Horizon']}
                    />

                    <Bar dataKey="daysRemaining" radius={[4, 4, 0, 0]}>
                      {chartData.map((entry, idx) => (
                        <Cell
                          key={idx}
                          fill={BAR_COLORS[entry.riskLevel]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Filter Pills + Forecast Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">

            <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['ALL', 'Critical', 'Low', 'Watch', 'Healthy'] as const).map(
                  (level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setRiskFilter(level)}
                      className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                        riskFilter === level
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {level === 'ALL' ? 'All Items' : level}
                    </button>
                  )
                )}
              </div>

              <Link
                href="/purchase-orders"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
              >
                <PackageCheck className="w-4 h-4" />
                Open Purchase Orders →
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">

                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wide">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Ingredient</th>
                    <th className="py-3 px-4 font-semibold">Risk</th>
                    <th className="py-3 px-4 font-semibold">On Hand / Min</th>
                    <th className="py-3 px-4 font-semibold">Daily Burn</th>
                    <th className="py-3 px-4 font-semibold">Days Left</th>
                    <th className="py-3 px-4 font-semibold">Suggested PO</th>
                    <th className="py-3 px-4 font-semibold">Best Vendor Quote</th>
                    <th className="py-3 px-4 font-semibold">Est. Cost</th>
                    <th className="py-3 px-4 font-semibold">Action</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">

                  {filteredItems.map((item) => (
                    <tr
                      key={item.ingredientId}
                      className="hover:bg-slate-50/70"
                    >

                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {item.category}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium border ${RISK_STYLES[item.riskLevel]}`}
                        >
                          {item.riskLevel}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-slate-700">
                        <div>
                          {item.onHand} {item.unit}
                          <span className="text-slate-400">
                            {' '}/ {item.minStockLevel}
                          </span>
                        </div>

                        {item.incomingQty > 0 && (
                          <div className="text-[11px] text-emerald-700">
                            +{item.incomingQty} {item.unit} incoming
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 text-slate-700">
                        {item.avgDailyUsage > 0
                          ? `${item.avgDailyUsage} ${item.unit}/day`
                          : '—'}
                      </td>

                      <td className="py-3 px-4 font-medium text-slate-900">
                        {item.daysRemaining !== null
                          ? `${item.daysRemaining}d`
                          : 'No OUT data'}
                      </td>

                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {item.suggestedOrderQty > 0
                          ? `${item.suggestedOrderQty} ${item.unit}`
                          : '—'}
                      </td>

                      <td className="py-3 px-4">
                        {item.bestVendor ? (
                          <div>
                            <div className="font-semibold text-emerald-700">
                              {item.bestVendor.vendorName} (
                              ₹{item.bestVendor.price}/{item.bestVendor.unit})
                            </div>

                            {item.vendorQuotes.length > 1 && (
                              <div className="text-[11px] text-slate-500">
                                {item.vendorQuotes.length} quotes compared
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">
                            No quotes
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        {item.estimatedOrderCost > 0 ? (
                          <div>
                            <div className="font-semibold text-slate-900">
                              ₹{item.estimatedOrderCost.toLocaleString('en-IN')}
                            </div>

                            {item.potentialSavings > 0 && (
                              <div className="text-[11px] text-emerald-700">
                                Save ₹{item.potentialSavings.toLocaleString('en-IN')}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      {/* Create Draft PO Action */}
                      <td className="py-3 px-4">
                        {item.suggestedOrderQty > 0 && item.bestVendor ? (
                          <button
                            type="button"
                            onClick={() => handleCreateDraftPO(item)}
                            disabled={creatingId === item.ingredientId}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-60 transition-colors whitespace-nowrap"
                          >
                            {creatingId === item.ingredientId ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <ShoppingCart className="w-3 h-3" />
                            )}

                            Draft PO
                          </button>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                    </tr>
                  ))}

                  {filteredItems.length === 0 && (
                    <tr>
                      <td
                        colSpan={9}
                        className="py-8 text-center text-slate-500"
                      >
                        No ingredients match this filter.
                      </td>
                    </tr>
                  )}

                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
