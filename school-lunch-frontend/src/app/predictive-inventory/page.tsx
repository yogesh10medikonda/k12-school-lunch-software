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
  AlertCircle,
  CheckCircle2,
  X,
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

interface ApiResponse<T> {
  success?: boolean;
  message?: string;
  data?: T;
}

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'
)
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

const RISK_STYLES: Record<ForecastItem['riskLevel'], string> = {
  Critical: 'border-rose-200 bg-rose-50 text-rose-700',
  Low: 'border-amber-200 bg-amber-50 text-amber-800',
  Watch: 'border-sky-200 bg-sky-50 text-sky-700',
  Healthy: 'border-emerald-200 bg-emerald-50 text-emerald-700',
};

const BAR_COLORS: Record<ForecastItem['riskLevel'], string> = {
  Critical: '#e11d48',
  Low: '#d97706',
  Watch: '#0284c7',
  Healthy: '#059669',
};

const RISK_TABS = ['ALL', 'Critical', 'Low', 'Watch', 'Healthy'] as const;

async function parseJsonSafe<T>(res: Response): Promise<ApiResponse<T> | null> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as ApiResponse<T>;
  } catch {
    return null;
  }
}

// Convert vendor quote price into the ingredient's base unit
function toBaseUnitPrice(
  price: number,
  quoteUnit: string,
  baseUnit: string
) {
  const q = (quoteUnit ?? '').trim().toLowerCase();
  const b = (baseUnit ?? '').trim().toLowerCase();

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

  const [summary, setSummary] = React.useState<ForecastSummary | null>(null);
  const [items, setItems] = React.useState<ForecastItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);

  // Draft PO creation state
  const [creatingId, setCreatingId] = React.useState<string | null>(null);
  const [poMessage, setPoMessage] = React.useState<string | null>(null);

  const requestIdRef = React.useRef(0);
  const hasLoadedRef = React.useRef(false);

  const fetchForecast = React.useCallback(
    async (isRefresh = false) => {
      const requestId = ++requestIdRef.current;
      if (isRefresh || hasLoadedRef.current) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setLoadError(null);

      try {
        const res = await fetch(
          `${API_BASE}/api/ai/predictive-inventory?lookbackDays=${lookbackDays}&targetCoverDays=${targetCoverDays}`
        );

        const json = await parseJsonSafe<{
          summary: ForecastSummary;
          items: ForecastItem[];
        }>(res);

        if (requestId !== requestIdRef.current) return;

        if (!res.ok || !json?.success || !json.data) {
          throw new Error(
            json?.message ||
              `Failed to load predictive inventory forecast (${res.status})`
          );
        }

        hasLoadedRef.current = true;
        setSummary(json.data.summary);
        setItems(Array.isArray(json.data.items) ? json.data.items : []);
      } catch (err) {
        if (requestId !== requestIdRef.current) return;
        setLoadError(
          err instanceof Error ? err.message : 'Something went wrong.'
        );
      } finally {
        if (requestId === requestIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [lookbackDays, targetCoverDays]
  );

  React.useEffect(() => {
    fetchForecast(false);
  }, [fetchForecast]);

  // Create Draft Purchase Order
  const handleCreateDraftPO = async (item: ForecastItem) => {
    if (!item.bestVendor || item.suggestedOrderQty <= 0 || creatingId !== null) {
      return;
    }

    setCreatingId(item.ingredientId);
    setPoMessage(null);
    setActionError(null);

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

      const json = await parseJsonSafe<{ poNumber?: string }>(res);

      if (!res.ok || !json?.success) {
        throw new Error(
          json?.message || `Failed to create draft PO (${res.status})`
        );
      }

      setPoMessage(
        `Created ${json.data?.poNumber ?? 'draft PO'} for ${item.name} (${item.suggestedOrderQty.toLocaleString('en-IN')} ${item.unit} from ${item.bestVendor.vendorName})`
      );

      await fetchForecast(true);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Failed to create draft PO'
      );
    } finally {
      setCreatingId(null);
    }
  };

  const tabCounts = React.useMemo(() => {
    const counts: Record<(typeof RISK_TABS)[number], number> = {
      ALL: items.length,
      Critical: 0,
      Low: 0,
      Watch: 0,
      Healthy: 0,
    };
    for (const item of items) {
      counts[item.riskLevel] += 1;
    }
    return counts;
  }, [items]);

  const filteredItems = React.useMemo(
    () =>
      riskFilter === 'ALL'
        ? items
        : items.filter((item) => item.riskLevel === riskFilter),
    [items, riskFilter]
  );

  const chartData = React.useMemo(
    () =>
      items
        .filter((i): i is ForecastItem & { daysRemaining: number } =>
          i.daysRemaining !== null && Number.isFinite(i.daysRemaining)
        )
        .sort((a, b) => a.daysRemaining - b.daysRemaining)
        .slice(0, 10)
        .map((i) => ({
          ingredientId: i.ingredientId,
          fullName: i.name,
          name: i.name.length > 14 ? `${i.name.slice(0, 14)}…` : i.name,
          daysRemaining: i.daysRemaining,
          riskLevel: i.riskLevel,
        })),
    [items]
  );

  const kpiCards = summary
    ? [
        {
          label: 'SHORTAGE RISK',
          value: (summary.criticalCount + summary.lowCount).toLocaleString(
            'en-IN'
          ),
          sub: `${summary.criticalCount.toLocaleString('en-IN')} critical • ${summary.lowCount.toLocaleString('en-IN')} low`,
          subClass: 'text-rose-700',
          icon: AlertTriangle,
          accent:
            'text-rose-700 bg-gradient-to-br from-rose-50 to-pink-100/70 ring-1 ring-rose-200/70',
        },
        {
          label: 'ITEMS TO REORDER',
          value: summary.reorderItemCount.toLocaleString('en-IN'),
          sub: `out of ${summary.totalIngredients.toLocaleString('en-IN')} active ingredients`,
          subClass: 'text-slate-500',
          icon: ShoppingCart,
          accent:
            'text-amber-700 bg-gradient-to-br from-amber-50 to-orange-100/70 ring-1 ring-amber-200/70',
        },
        {
          label: 'EST. REORDER COST',
          value: `₹${summary.totalEstimatedReorderCost.toLocaleString('en-IN')}`,
          sub: 'based on lowest vendor quotes',
          subClass: 'text-slate-500',
          icon: IndianRupee,
          accent:
            'text-teal-700 bg-gradient-to-br from-teal-50 to-emerald-100/80 ring-1 ring-teal-200/70',
        },
        {
          label: 'VENDOR SAVINGS',
          value: `₹${summary.potentialSavings.toLocaleString('en-IN')}`,
          valueClass: 'text-emerald-700',
          sub: 'vs highest catalog quotes',
          subClass: 'text-emerald-700',
          icon: TrendingDown,
          accent:
            'text-emerald-700 bg-gradient-to-br from-emerald-50 to-green-100/80 ring-1 ring-emerald-200/70',
        },
      ]
    : [];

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
              <span>Phase 4 • Demand Forecast &amp; Procurement</span>
            </span>
            <h1 className="break-words text-[clamp(1.4rem,3vw,2rem)] font-extrabold tracking-tight">
              Predictive Inventory &amp; Smart Purchase
            </h1>
            <p className="max-w-2xl break-words text-xs text-slate-300 sm:text-sm">
              Forecast stockouts from real consumption, factor in open POs, and
              compare vendor quotes.
            </p>
          </div>

          <button
            type="button"
            onClick={() => fetchForecast(true)}
            disabled={loading || refreshing}
            aria-label="Refresh predictive inventory forecast"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 shrink-0 ${loading || refreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{refreshing ? 'Refreshing…' : 'Refresh Forecast'}</span>
          </button>
        </div>
      </div>

      {/* Forecast Parameters Toolbar */}
      <div className="rounded-2xl border border-slate-200/90 bg-white/90 p-3.5 shadow-sm backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Usage lookback window"
              value={lookbackDays}
              onChange={(e) => setLookbackDays(Number(e.target.value))}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition focus-visible:border-emerald-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30 sm:text-sm"
            >
              <option value={7}>Usage: Last 7 days</option>
              <option value={14}>Usage: Last 14 days</option>
              <option value={30}>Usage: Last 30 days</option>
              <option value={60}>Usage: Last 60 days</option>
            </select>

            <select
              aria-label="Target stock cover window"
              value={targetCoverDays}
              onChange={(e) => setTargetCoverDays(Number(e.target.value))}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition focus-visible:border-emerald-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30 sm:text-sm"
            >
              <option value={7}>Cover: 7 days</option>
              <option value={14}>Cover: 14 days</option>
              <option value={21}>Cover: 21 days</option>
              <option value={30}>Cover: 30 days</option>
            </select>
          </div>

          <Link
            href="/purchase-orders"
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200/80 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
          >
            <PackageCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Open Purchase Orders →</span>
          </Link>
        </div>
      </div>

      {/* Loading (initial only) */}
      {loading && (
        <div className="flex items-center justify-center gap-2 rounded-3xl border border-slate-200/90 bg-white/95 p-12 text-sm text-slate-500 shadow-sm">
          <Loader2
            className="h-5 w-5 animate-spin text-emerald-700"
            aria-hidden="true"
          />
          <span>Calculating stockout forecasts &amp; vendor prices...</span>
        </div>
      )}

      {/* Forecast Load Error */}
      {loadError && !loading && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          <div className="flex min-w-0 items-start gap-2">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
              aria-hidden="true"
            />
            <span className="break-words">{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => fetchForecast(summary !== null)}
            disabled={refreshing}
            className="shrink-0 rounded-xl border border-rose-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-rose-800 transition hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 disabled:opacity-60"
          >
            Retry
          </button>
        </div>
      )}

      {/* Draft PO Action Error (keeps forecast visible) */}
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

      {/* Draft PO Confirmation */}
      {poMessage && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900 sm:text-sm"
        >
          <div className="flex min-w-0 items-center gap-2">
            <CheckCircle2
              className="h-4 w-4 shrink-0 text-emerald-700"
              aria-hidden="true"
            />
            <span className="break-words">{poMessage}</span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/purchase-orders"
              className="whitespace-nowrap font-bold text-emerald-800 underline transition hover:text-emerald-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
            >
              View PO →
            </Link>
            <button
              type="button"
              onClick={() => setPoMessage(null)}
              aria-label="Dismiss confirmation message"
              className="rounded-lg p-1 text-emerald-700 transition hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {!loading && summary && (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {kpiCards.map(
              ({
                label,
                value,
                valueClass,
                sub,
                subClass,
                icon: Icon,
                accent,
              }) => (
                <div
                  key={label}
                  className="flex min-w-0 items-start justify-between gap-3 rounded-3xl border border-slate-200/90 bg-white/90 p-5 shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="break-words text-[11px] font-bold tracking-wider text-slate-500">
                      {label}
                    </div>
                    <div
                      className={`break-words text-[clamp(1.3rem,2.3vw,1.7rem)] font-extrabold tracking-tight tabular-nums ${
                        valueClass ?? 'text-slate-900'
                      }`}
                    >
                      {value}
                    </div>
                    <p className={`break-words text-xs font-medium ${subClass}`}>
                      {sub}
                    </p>
                  </div>

                  <div className={`shrink-0 rounded-2xl p-2.5 ${accent}`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                </div>
              )
            )}
          </div>

          {/* Shortage Horizon Chart */}
          {chartData.length > 0 && (
            <div className="min-w-0 rounded-3xl border border-slate-200/90 bg-white/95 p-5 shadow-sm">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="break-words text-sm font-bold text-slate-900">
                  Days Remaining Until Stockout (Top 10 Most Urgent)
                </h2>
                <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-600">
                  {(['Critical', 'Low', 'Watch', 'Healthy'] as const).map(
                    (tier) => (
                      <span
                        key={tier}
                        className="inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <span
                          aria-hidden="true"
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: BAR_COLORS[tier] }}
                        />
                        {tier}
                      </span>
                    )
                  )}
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 tabular-nums text-slate-600">
                    {lookbackDays}d usage rate
                  </span>
                </div>
              </div>

              <div className="h-64 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    margin={{ top: 10, right: 16, left: 0, bottom: 8 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#e2e8f0"
                    />

                    <XAxis
                      dataKey="name"
                      stroke="#64748b"
                      tick={{ fontSize: 11 }}
                      tickLine={false}
                    />
                    <YAxis
                      stroke="#64748b"
                      tick={{ fontSize: 11 }}
                      tickLine={false}
                    />

                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        borderRadius: '12px',
                        border: '1px solid #cbd5e1',
                        fontSize: '12px',
                      }}
                      labelFormatter={(label, payload) =>
                        String(
                          (payload?.[0]?.payload as { fullName?: string } | undefined)
                            ?.fullName ?? label ?? ''
                        )
                      }
                      formatter={(v) => [
                        `${v ?? 0} days`,
                        'Stockout Horizon',
                      ]}
                    />

                    <Bar dataKey="daysRemaining" radius={[6, 6, 0, 0]}>
                      {chartData.map((entry) => (
                        <Cell
                          key={entry.ingredientId}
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
          <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white/95 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
              <div
                role="tablist"
                aria-label="Filter forecast by risk level"
                className="inline-flex flex-wrap items-center gap-1.5"
              >
                {RISK_TABS.map((level) => {
                  const isSelected = riskFilter === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => setRiskFilter(level)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 ${
                        isSelected
                          ? 'bg-gradient-to-r from-emerald-700 to-teal-700 text-white shadow-sm shadow-emerald-700/20'
                          : 'bg-slate-100/80 text-slate-700 hover:bg-emerald-50 hover:text-emerald-800'
                      }`}
                    >
                      <span>{level === 'ALL' ? 'All Items' : level}</span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : 'bg-white text-slate-600'
                        }`}
                      >
                        {tabCounts[level]}
                      </span>
                    </button>
                  );
                })}
              </div>

              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50 px-3 py-1 text-xs font-medium whitespace-nowrap text-emerald-900">
                Showing{' '}
                <strong className="tabular-nums text-emerald-950">
                  {filteredItems.length.toLocaleString('en-IN')}
                </strong>{' '}
                item{filteredItems.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse divide-y divide-slate-100 text-left text-xs">
                <thead className="bg-slate-50/90 uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="whitespace-nowrap px-4 py-3 font-semibold">
                      Ingredient
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 font-semibold">
                      Risk
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 font-semibold">
                      On Hand / Min
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">
                      Daily Burn
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">
                      Days Left
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">
                      Suggested PO
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 font-semibold">
                      Best Vendor Quote
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">
                      Est. Cost
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">
                      Action
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 text-slate-800">
                  {filteredItems.map((item) => (
                    <tr
                      key={item.ingredientId}
                      className="transition-colors hover:bg-emerald-50/40"
                    >
                      <td className="px-4 py-3">
                        <div className="break-words font-semibold text-slate-900">
                          {item.name}
                        </div>
                        <div className="break-words text-[11px] text-slate-500">
                          {item.category}
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${RISK_STYLES[item.riskLevel]}`}
                        >
                          {item.riskLevel}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 font-mono tabular-nums text-slate-700">
                        <div>
                          <span className="font-semibold text-slate-900">
                            {item.onHand.toLocaleString('en-IN')} {item.unit}
                          </span>
                          <span className="text-slate-400">
                            {' '}
                            / {item.minStockLevel.toLocaleString('en-IN')}
                          </span>
                        </div>

                        {item.incomingQty > 0 && (
                          <div className="font-sans text-[11px] font-medium text-emerald-700">
                            +{item.incomingQty.toLocaleString('en-IN')}{' '}
                            {item.unit} incoming
                          </div>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                        {item.avgDailyUsage > 0
                          ? `${item.avgDailyUsage.toLocaleString('en-IN')} ${item.unit}/day`
                          : '—'}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {item.daysRemaining !== null
                          ? `${item.daysRemaining.toLocaleString('en-IN')}d`
                          : 'No OUT data'}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold tabular-nums text-slate-900">
                        {item.suggestedOrderQty > 0
                          ? `${item.suggestedOrderQty.toLocaleString('en-IN')} ${item.unit}`
                          : '—'}
                      </td>

                      <td className="px-4 py-3">
                        {item.bestVendor ? (
                          <div>
                            <div className="break-words font-semibold text-emerald-800">
                              {item.bestVendor.vendorName}{' '}
                              <span className="font-mono text-[11px] font-medium tabular-nums">
                                (₹{item.bestVendor.price.toLocaleString('en-IN')}
                                /{item.bestVendor.unit})
                              </span>
                            </div>

                            {item.vendorQuotes.length > 1 && (
                              <div className="text-[11px] text-slate-500">
                                {item.vendorQuotes.length} quotes compared
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">No quotes</span>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        {item.estimatedOrderCost > 0 ? (
                          <div>
                            <div className="font-mono font-bold tabular-nums text-slate-900">
                              ₹{item.estimatedOrderCost.toLocaleString('en-IN')}
                            </div>

                            {item.potentialSavings > 0 && (
                              <div className="font-mono text-[11px] font-medium tabular-nums text-emerald-700">
                                Save ₹
                                {item.potentialSavings.toLocaleString('en-IN')}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      {/* Create Draft PO Action */}
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        {item.suggestedOrderQty > 0 && item.bestVendor ? (
                          <button
                            type="button"
                            onClick={() => handleCreateDraftPO(item)}
                            disabled={creatingId !== null}
                            aria-label={`Create draft purchase order for ${item.name}`}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1.5 text-[11px] font-semibold whitespace-nowrap text-white shadow-sm transition hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {creatingId === item.ingredientId ? (
                              <Loader2
                                className="h-3.5 w-3.5 shrink-0 animate-spin"
                                aria-hidden="true"
                              />
                            ) : (
                              <ShoppingCart
                                className="h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                              />
                            )}
                            <span>
                              {creatingId === item.ingredientId
                                ? 'Creating…'
                                : 'Draft PO'}
                            </span>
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
                        className="px-4 py-10 text-center text-sm text-slate-500"
                      >
                        No ingredients match this filter.{' '}
                        {riskFilter !== 'ALL' && (
                          <button
                            type="button"
                            onClick={() => setRiskFilter('ALL')}
                            className="font-semibold text-emerald-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
                          >
                            Show all items
                          </button>
                        )}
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
