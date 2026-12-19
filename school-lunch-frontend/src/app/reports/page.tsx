'use client';

import * as React from 'react';
import {
  BarChart3,
  Download,
  Printer,
  Users,
  UtensilsCrossed,
  Trash2,
  Receipt,
  PackageOpen,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { apiClient } from '@/lib/api/client';
import { useRole } from '@/lib/auth/roles';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

type ReportPeriod = 'daily' | 'monthly' | 'yearly';

interface SummaryStats {
  totalStudents: number;
  activeStudents: number;
  allergyStudents: number;
  totalIngredients: number;
  lowStockCount: number;
  expiringCount: number;
  totalMenus: number;
  publishedMenusCount: number;
  totalServingsPlanned: number;
  totalWasted: number;
  totalWasteCost: number;
  overallWasteRate: number;
  totalPurchaseOrders: number;
  pendingPOCount: number;
  totalPOSpend: number;
}

interface BreakdownRow {
  periodKey: string;
  menusCount: number;
  servingsPlanned: number;
  preparedQty: number;
  wastedQty: number;
  wasteCost: number;
  wasteRate: number;
  poCount: number;
  poSpend: number;
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function getWasteBadgeClass(rate: number): string {
  if (rate > 5) return 'border-rose-200 bg-rose-50 text-rose-700';
  if (rate > 0) return 'border-amber-200 bg-amber-50 text-amber-800';
  return 'border-emerald-200 bg-emerald-50 text-emerald-700';
}

export default function ReportsPage() {
  const { hasPermission } = useRole();
  const canExport = hasPermission('export_reports');

  const [currentYear] = React.useState<number>(() => new Date().getFullYear());
  const [period, setPeriod] = React.useState<ReportPeriod>('daily');
  const [year, setYear] = React.useState<number>(currentYear);
  const [month, setMonth] = React.useState<number>(() => new Date().getMonth() + 1);

  const [summary, setSummary] = React.useState<SummaryStats | null>(null);
  const [breakdown, setBreakdown] = React.useState<BreakdownRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadReport = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ period, year: String(year) });
      if (period === 'daily') params.set('month', String(month));
      const res = await apiClient<{ summary: SummaryStats; breakdown: BreakdownRow[] }>(
        `/reports/summary?${params.toString()}`
      );
      setSummary(res.data?.summary ?? null);
      setBreakdown(Array.isArray(res.data?.breakdown) ? res.data.breakdown : []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load reports');
    } finally {
      setLoading(false);
    }
  }, [period, year, month]);

  React.useEffect(() => {
    loadReport();
  }, [loadReport]);

  const activePeriodLabel =
    period === 'daily'
      ? `Daily Report — ${MONTHS[month - 1]} ${year}`
      : period === 'monthly'
        ? `Monthly Report — ${year}`
        : `Yearly Report — ${year}`;

  const periodTotals = React.useMemo(() => {
    let menusCount = 0;
    let servingsPlanned = 0;
    let preparedQty = 0;
    let wastedQty = 0;
    let wasteCost = 0;
    let poCount = 0;
    let poSpend = 0;

    for (const r of breakdown) {
      menusCount += r.menusCount;
      servingsPlanned += r.servingsPlanned;
      preparedQty += r.preparedQty;
      wastedQty += r.wastedQty;
      wasteCost += r.wasteCost;
      poCount += r.poCount;
      poSpend += r.poSpend;
    }

    const wasteRate =
      preparedQty > 0 ? Math.round((wastedQty / preparedQty) * 1000) / 10 : 0;

    return {
      menusCount,
      servingsPlanned,
      preparedQty: round2(preparedQty),
      wastedQty: round2(wastedQty),
      wasteCost: round2(wasteCost),
      wasteRate,
      poCount,
      poSpend: round2(poSpend),
    };
  }, [breakdown]);

  const handleExportCSV = () => {
    if (loading || breakdown.length === 0) return;
    const headers = [
      'Period',
      'Menus Planned',
      'Servings Planned',
      'Food Prepared',
      'Food Wasted',
      'Waste %',
      'Waste Cost (INR)',
      'Purchase Orders',
      'Procurement Spend (INR)',
    ];
    const rows = breakdown.map((r) => [
      r.periodKey,
      r.menusCount,
      r.servingsPlanned,
      r.preparedQty,
      r.wastedQty,
      r.wasteRate,
      r.wasteCost,
      r.poCount,
      r.poSpend,
    ]);
    const csv = [
      headers.map(escapeCsvCell).join(','),
      ...rows.map((r) => r.map(escapeCsvCell).join(',')),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const suffix =
      period === 'daily'
        ? `${year}-${String(month).padStart(2, '0')}`
        : String(year);
    a.download = `school-lunch-${period}-report-${suffix}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const summaryCards = summary
    ? [
        {
          label: 'REGISTERED STUDENTS',
          value: summary.totalStudents.toLocaleString('en-IN'),
          sub: `${summary.allergyStudents} with allergy alerts`,
          subClass: 'text-slate-500',
          icon: Users,
          accent:
            'text-emerald-700 bg-gradient-to-br from-emerald-50 to-teal-100/80 ring-1 ring-emerald-200/70',
        },
        {
          label: 'INVENTORY ITEMS',
          value: summary.totalIngredients.toLocaleString('en-IN'),
          sub: `${summary.lowStockCount} low stock • ${summary.expiringCount} expiring`,
          subClass: 'text-amber-700',
          icon: PackageOpen,
          accent:
            'text-teal-700 bg-gradient-to-br from-teal-50 to-emerald-100/80 ring-1 ring-teal-200/70',
        },
        {
          label: 'MEALS & SERVINGS',
          value: summary.totalServingsPlanned.toLocaleString('en-IN'),
          sub: `Across ${summary.totalMenus} planned menus`,
          subClass: 'text-slate-500',
          icon: UtensilsCrossed,
          accent:
            'text-emerald-700 bg-gradient-to-br from-emerald-50 to-green-100/80 ring-1 ring-emerald-200/70',
        },
        {
          label: 'FOOD WASTE',
          value: `${summary.overallWasteRate}%`,
          sub: `${summary.totalWasted} units (₹${summary.totalWasteCost.toLocaleString('en-IN')})`,
          subClass: 'text-rose-700',
          icon: Trash2,
          accent:
            'text-rose-700 bg-gradient-to-br from-rose-50 to-pink-100/70 ring-1 ring-rose-200/70',
        },
        {
          label: 'PROCUREMENT SPEND',
          value: `₹${summary.totalPOSpend.toLocaleString('en-IN')}`,
          sub: `${summary.totalPurchaseOrders} POs (${summary.pendingPOCount} open)`,
          subClass: 'text-slate-500',
          icon: Receipt,
          accent:
            'text-sky-700 bg-gradient-to-br from-sky-50 to-cyan-100/70 ring-1 ring-sky-200/70',
        },
      ]
    : [];

  return (
    <div className="mx-auto w-full min-w-0 max-w-7xl space-y-6">
      {/* Unified Dark Emerald-Slate Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 p-6 text-white shadow-xl sm:p-8 print:border print:border-slate-300 print:bg-white print:bg-none print:text-slate-900 print:shadow-none">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-emerald-500/20 blur-3xl print:hidden"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20 print:hidden"
          style={{
            backgroundImage: 'radial-gradient(rgba(167, 243, 208, 0.35) 1px, transparent 1px)',
            backgroundSize: '26px 26px',
          }}
        />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-200 backdrop-blur-sm print:border-slate-300 print:bg-slate-100 print:text-slate-700">
              <BarChart3 className="h-3 w-3 shrink-0" aria-hidden="true" />
              Analytics &amp; Reporting
            </span>
            <h1 className="break-words text-[clamp(1.4rem,3vw,2rem)] font-extrabold tracking-tight">
              Daily, Monthly &amp; Yearly Reports
            </h1>
            <p className="max-w-2xl break-words text-xs text-slate-300 sm:text-sm print:text-slate-600">
              Executive program summary and period-by-period breakdown of meals, waste, and procurement.
            </p>
            <p className="hidden text-xs font-semibold text-slate-700 print:block">
              {activePeriodLabel}
            </p>
          </div>

          {canExport && (
            <div className="flex flex-wrap items-center gap-2.5 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
              >
                <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Print Report</span>
              </button>
              <Button
                type="button"
                leftIcon={<Download className="h-4 w-4" />}
                onClick={handleExportCSV}
                disabled={loading || breakdown.length === 0}
                className="bg-emerald-500 font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 hover:bg-emerald-400"
              >
                Export CSV
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Period Filter Bar */}
      <div className="rounded-2xl border border-slate-200/90 bg-white/90 p-3.5 shadow-sm backdrop-blur-md print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Report period"
            className="inline-flex flex-wrap gap-1.5"
          >
            {(['daily', 'monthly', 'yearly'] as ReportPeriod[]).map((p) => {
              const isSelected = period === p;
              return (
                <button
                  key={p}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setPeriod(p)}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold capitalize transition sm:text-sm ${
                    isSelected
                      ? 'bg-gradient-to-r from-emerald-700 to-teal-700 text-white shadow-md shadow-emerald-700/20'
                      : 'bg-slate-100/80 text-slate-700 hover:bg-emerald-50 hover:text-emerald-800'
                  }`}
                >
                  {p} Report
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {period === 'daily' && (
              <select
                aria-label="Select month"
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 sm:text-sm"
              >
                {MONTHS.map((mName, idx) => (
                  <option key={mName} value={idx + 1}>
                    {mName}
                  </option>
                ))}
              </select>
            )}

            <select
              aria-label="Select year"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 sm:text-sm"
            >
              {[currentYear - 1, currentYear, currentYear + 1].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>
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
            onClick={loadReport}
            disabled={loading}
            className="shrink-0 border-rose-300 text-rose-800 hover:bg-rose-100 print:hidden"
          >
            Retry
          </Button>
        </div>
      )}

      {loading ? (
        <Card className="rounded-3xl border-slate-200/90 bg-white/95 shadow-sm">
          <CardContent className="flex items-center justify-center p-12 text-sm text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-700" aria-hidden="true" />
            Generating report summary...
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Overall Program Executive Summary */}
          {summary && (
            <div className="min-w-0 space-y-3">
              <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-slate-500">
                Overall Program Summary
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 print:grid-cols-3">
                {summaryCards.map(({ label, value, sub, subClass, icon: Icon, accent }) => (
                  <Card
                    key={label}
                    className="min-w-0 rounded-3xl border-slate-200/90 bg-white/90 shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md print:break-inside-avoid print:border-slate-300 print:shadow-none print:hover:translate-y-0"
                  >
                    <CardContent className="flex h-full min-w-0 flex-col justify-between gap-3 p-5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 break-words text-[11px] font-bold tracking-wider text-slate-500">
                          {label}
                        </div>
                        <div className={`shrink-0 rounded-xl p-2 ${accent}`}>
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </div>
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="break-words text-[clamp(1.25rem,2vw,1.6rem)] font-extrabold tracking-tight tabular-nums text-slate-900">
                          {value}
                        </div>
                        <div className={`break-words text-xs font-medium ${subClass}`}>{sub}</div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* Period Breakdown Table */}
          <Card className="overflow-hidden rounded-3xl border-slate-200/90 bg-white/95 shadow-sm print:border-slate-300 print:shadow-none">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
              <div className="flex min-w-0 items-center gap-2 text-sm font-bold text-slate-900">
                <BarChart3 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                <span className="break-words capitalize">{period} Operational Breakdown</span>
              </div>
              <span className="inline-flex items-center rounded-full border border-emerald-200/80 bg-emerald-50 px-3 py-0.5 text-xs font-semibold whitespace-nowrap text-emerald-900">
                {breakdown.length} period record{breakdown.length === 1 ? '' : 's'}
              </span>
            </div>

            <CardContent className="p-0">
              {breakdown.length === 0 ? (
                <div className="p-12 text-center text-sm text-slate-500">
                  No menu, waste, or purchase order records found for this {period} period.
                </div>
              ) : (
                <div className="overflow-x-auto print:overflow-visible">
                  <table className="w-full border-collapse divide-y divide-slate-100 text-left text-sm">
                    <thead className="bg-slate-50/90">
                      <tr className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        <th className="whitespace-nowrap px-4 py-3">
                          {period === 'daily' ? 'Date' : period === 'monthly' ? 'Month' : 'Year'}
                        </th>
                        <th className="whitespace-nowrap px-4 py-3 text-right">Menus</th>
                        <th className="whitespace-nowrap px-4 py-3 text-right">Planned Servings</th>
                        <th className="whitespace-nowrap px-4 py-3 text-right">Food Prepared</th>
                        <th className="whitespace-nowrap px-4 py-3 text-right">Food Wasted</th>
                        <th className="whitespace-nowrap px-4 py-3 text-center">Waste %</th>
                        <th className="whitespace-nowrap px-4 py-3 text-right">Waste Loss (₹)</th>
                        <th className="whitespace-nowrap px-4 py-3 text-right">Purchase Orders</th>
                        <th className="whitespace-nowrap px-4 py-3 text-right">PO Spend (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-800">
                      {breakdown.map((row) => (
                        <tr
                          key={row.periodKey}
                          className="transition-colors hover:bg-emerald-50/40 print:break-inside-avoid"
                        >
                          <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-bold text-slate-900">
                            {row.periodKey}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-700">
                            {row.menusCount}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-700">
                            {row.servingsPlanned.toLocaleString('en-IN')}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-700">
                            {row.preparedQty}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums text-rose-700">
                            {row.wastedQty}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-center">
                            <span
                              className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${getWasteBadgeClass(row.wasteRate)}`}
                            >
                              {row.wasteRate}%
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-700">
                            ₹{row.wasteCost.toLocaleString('en-IN')}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-700">
                            {row.poCount}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs font-bold tabular-nums text-emerald-800">
                            ₹{row.poSpend.toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="border-t-2 border-slate-200 bg-slate-50/90 text-xs font-bold text-slate-900">
                      <tr className="print:break-inside-avoid">
                        <td className="whitespace-nowrap px-4 py-3 uppercase tracking-wide text-slate-600">
                          Total ({breakdown.length})
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums">
                          {periodTotals.menusCount}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums">
                          {periodTotals.servingsPlanned.toLocaleString('en-IN')}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums">
                          {periodTotals.preparedQty}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums text-rose-700">
                          {periodTotals.wastedQty}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-center">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${getWasteBadgeClass(periodTotals.wasteRate)}`}
                          >
                            {periodTotals.wasteRate}%
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums">
                          ₹{periodTotals.wasteCost.toLocaleString('en-IN')}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums">
                          {periodTotals.poCount}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums text-emerald-800">
                          ₹{periodTotals.poSpend.toLocaleString('en-IN')}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
