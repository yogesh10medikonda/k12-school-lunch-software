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

export default function ReportsPage() {
  const { hasPermission } = useRole();
  const canExport = hasPermission('export_reports');

  const now = new Date();
  const [period, setPeriod] = React.useState<ReportPeriod>('daily');
  const [year, setYear] = React.useState<number>(now.getFullYear());
  const [month, setMonth] = React.useState<number>(now.getMonth() + 1);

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

  const handleExportCSV = () => {
    if (breakdown.length === 0) return;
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
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `school-lunch-${period}-report-${year}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Daily, Monthly & Yearly Reports
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Executive program summary and period-by-period breakdown of meals, waste, and procurement.
          </p>
        </div>

        {canExport && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              leftIcon={<Printer className="w-4 h-4" />}
              onClick={() => window.print()}
            >
              Print Report
            </Button>
            <Button
              leftIcon={<Download className="w-4 h-4" />}
              onClick={handleExportCSV}
              disabled={breakdown.length === 0}
            >
              Export CSV
            </Button>
          </div>
        )}
      </div>

      {/* Period Filter Bar */}
      <Card>
        <CardContent className="p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
            {(['daily', 'monthly', 'yearly'] as ReportPeriod[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`px-4 py-1.5 text-xs sm:text-sm font-medium rounded-md capitalize transition ${
                  period === p
                    ? 'bg-emerald-700 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {p} Report
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {period === 'daily' && (
              <select
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
              >
                {MONTHS.map((mName, idx) => (
                  <option key={mName} value={idx + 1}>
                    {mName}
                  </option>
                ))}
              </select>
            )}

            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
            >
              {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <Card>
          <CardContent className="p-12 flex justify-center items-center text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin mr-2 text-emerald-700" />
            Generating report summary...
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Overall Program Executive Summary */}
          {summary && (
            <div className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                Overall Program Summary
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <Card>
                  <CardContent className="p-4 space-y-1">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>REGISTERED STUDENTS</span>
                      <Users className="w-4 h-4 text-emerald-700" />
                    </div>
                    <div className="text-2xl font-bold text-slate-900">
                      {summary.totalStudents}
                    </div>
                    <div className="text-xs text-slate-500">
                      {summary.allergyStudents} with allergy alerts
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-4 space-y-1">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>INVENTORY ITEMS</span>
                      <PackageOpen className="w-4 h-4 text-emerald-700" />
                    </div>
                    <div className="text-2xl font-bold text-slate-900">
                      {summary.totalIngredients}
                    </div>
                    <div className="text-xs text-amber-700">
                      {summary.lowStockCount} low stock • {summary.expiringCount} expiring
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-4 space-y-1">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>MEALS & SERVINGS</span>
                      <UtensilsCrossed className="w-4 h-4 text-emerald-700" />
                    </div>
                    <div className="text-2xl font-bold text-slate-900">
                      {summary.totalServingsPlanned.toLocaleString('en-IN')}
                    </div>
                    <div className="text-xs text-slate-500">
                      Across {summary.totalMenus} planned menus
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-4 space-y-1">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>FOOD WASTE</span>
                      <Trash2 className="w-4 h-4 text-red-600" />
                    </div>
                    <div className="text-2xl font-bold text-slate-900">
                      {summary.overallWasteRate}%
                    </div>
                    <div className="text-xs text-red-600">
                      {summary.totalWasted} units (₹{summary.totalWasteCost.toLocaleString('en-IN')})
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-4 space-y-1">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>PROCUREMENT SPEND</span>
                      <Receipt className="w-4 h-4 text-emerald-700" />
                    </div>
                    <div className="text-2xl font-bold text-slate-900">
                      ₹{summary.totalPOSpend.toLocaleString('en-IN')}
                    </div>
                    <div className="text-xs text-slate-500">
                      {summary.totalPurchaseOrders} POs ({summary.pendingPOCount} open)
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {/* Period Breakdown Table */}
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
                  <BarChart3 className="w-4 h-4 text-emerald-700" />
                  <span className="capitalize">{period} Operational Breakdown</span>
                </div>
                <span className="text-xs text-slate-500">{breakdown.length} period records</span>
              </div>

              {breakdown.length === 0 ? (
                <div className="p-12 text-center text-sm text-slate-500">
                  No menu, waste, or purchase order records found for this {period} period.
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                      <th className="py-3 px-4">
                        {period === 'daily' ? 'Date' : period === 'monthly' ? 'Month' : 'Year'}
                      </th>
                      <th className="py-3 px-4">Menus</th>
                      <th className="py-3 px-4">Planned Servings</th>
                      <th className="py-3 px-4">Food Prepared</th>
                      <th className="py-3 px-4">Food Wasted</th>
                      <th className="py-3 px-4">Waste %</th>
                      <th className="py-3 px-4">Waste Loss (₹)</th>
                      <th className="py-3 px-4">Purchase Orders</th>
                      <th className="py-3 px-4">PO Spend (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {breakdown.map((row) => (
                      <tr key={row.periodKey} className="hover:bg-slate-50/60">
                        <td className="py-3 px-4 font-bold text-slate-900">{row.periodKey}</td>
                        <td className="py-3 px-4 text-slate-700">{row.menusCount}</td>
                        <td className="py-3 px-4 text-slate-700">
                          {row.servingsPlanned.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-slate-700">{row.preparedQty}</td>
                        <td className="py-3 px-4 font-medium text-red-600">{row.wastedQty}</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-800">
                            {row.wasteRate}%
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-700">
                          ₹{row.wasteCost.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-slate-700">{row.poCount}</td>
                        <td className="py-3 px-4 font-semibold text-emerald-800">
                          ₹{row.poSpend.toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
