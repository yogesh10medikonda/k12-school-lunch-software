'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Users,
  Package,
  AlertTriangle,
  Clock,
  UtensilsCrossed,
  Receipt,
  Trash2,
  IndianRupee,
  ArrowRight,
  Loader2,
  Flame,
  Sparkles,
  ShieldCheck,
} from 'lucide-react';
import { apiClient } from '@/lib/api/client';
import { useRole } from '@/lib/auth/roles';
import { Card, CardContent } from '@/components/ui/card';

interface DashboardSummary {
  totalStudents: number;
  allergyStudents: number;
  totalIngredients: number;
  lowStockCount: number;
  expiringCount: number;
  totalMenus: number;
  totalServingsPlanned: number;
  totalWasted: number;
  overallWasteRate: number;
  pendingPOCount: number;
  totalPOSpend: number;
}

interface ExpiringIngredient {
  _id: string;
  name: string;
  quantity: number;
  unit: string;
  expiryDate?: string | null;
}

export default function DashboardPage() {
  const { activeRole, currentUser, hasPermission } = useRole();
  const [stats, setStats] = React.useState<DashboardSummary | null>(null);
  const [expiringSoon, setExpiringSoon] = React.useState<ExpiringIngredient[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let active = true;
    Promise.all([
      apiClient<{ summary: DashboardSummary }>('/reports/summary?period=yearly'),
      apiClient<ExpiringIngredient[]>('/inventory?limit=200'),
    ])
      .then(([repRes, invRes]) => {
        if (!active) return;
        if (repRes.data?.summary) {
          setStats(repRes.data.summary);
        }
        if (Array.isArray(invRes.data)) {
          const now = new Date();
          const twoDaysOut = new Date(now.getTime() + 48 * 60 * 60 * 1000);
          const urgent = invRes.data
            .filter((item) => item.expiryDate && new Date(item.expiryDate) <= twoDaysOut)
            .sort(
              (a, b) =>
                new Date(a.expiryDate!).getTime() - new Date(b.expiryDate!).getTime()
            );
          setExpiringSoon(urgent);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const cards = [
    {
      label: 'REGISTERED STUDENTS',
      value: hasPermission('view_students') ? stats?.totalStudents ?? 0 : 'Restricted',
      sub: hasPermission('view_students')
        ? `${stats?.allergyStudents ?? 0} with allergy safeguards`
        : 'Admin access only',
      icon: Users,
      accent: 'text-emerald-700 bg-emerald-50',
      href: hasPermission('view_students') ? '/students' : '/dashboard',
    },
    {
      label: 'INVENTORY ITEMS',
      value: stats?.totalIngredients ?? 0,
      sub: 'Active kitchen stock',
      icon: Package,
      accent: 'text-teal-700 bg-teal-50',
      href: hasPermission('view_inventory') ? '/inventory' : '/dashboard',
    },
    {
      label: 'LOW STOCK ALERTS',
      value: stats?.lowStockCount ?? 0,
      sub: 'Needs reorder soon',
      icon: AlertTriangle,
      accent: 'text-amber-700 bg-amber-50',
      href: hasPermission('view_purchase_orders') ? '/purchase-orders' : '/inventory',
    },
    {
      label: 'EXPIRING IN 7 DAYS',
      value: stats?.expiringCount ?? 0,
      sub: 'Prioritize in menus',
      icon: Clock,
      accent: 'text-rose-700 bg-rose-50',
      href: hasPermission('view_inventory') ? '/inventory' : '/dashboard',
    },
    {
      label: 'PLANNED MENUS',
      value: stats?.totalMenus ?? 0,
      sub: `${(stats?.totalServingsPlanned ?? 0).toLocaleString('en-IN')} servings scheduled`,
      icon: UtensilsCrossed,
      accent: 'text-emerald-700 bg-emerald-50',
      href: hasPermission('view_menus') ? '/menus' : '/dashboard',
    },
    {
      label: 'OPEN PURCHASE ORDERS',
      value: stats?.pendingPOCount ?? 0,
      sub: 'Pending or in-transit',
      icon: Receipt,
      accent: 'text-sky-700 bg-sky-50',
      href: hasPermission('view_purchase_orders') ? '/purchase-orders' : '/dashboard',
    },
    {
      label: 'FOOD WASTE RATE',
      value: `${stats?.overallWasteRate ?? 0}%`,
      sub: `${stats?.totalWasted ?? 0} units wasted`,
      icon: Trash2,
      accent: 'text-red-700 bg-red-50',
      href: hasPermission('view_food_waste') ? '/food-waste' : '/dashboard',
    },
    {
      label: 'PROCUREMENT SPEND',
      value: `₹${(stats?.totalPOSpend ?? 0).toLocaleString('en-IN')}`,
      sub: 'View financial reports',
      icon: IndianRupee,
      accent: 'text-indigo-700 bg-indigo-50',
      href: hasPermission('view_reports') ? '/reports' : '/dashboard',
    },
  ];

  const stockHealthPct =
    stats && stats.totalIngredients > 0
      ? Math.max(
          0,
          Math.round(((stats.totalIngredients - stats.lowStockCount) / stats.totalIngredients) * 100)
        )
      : 100;

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-emerald-950 to-teal-900 text-white p-6 sm:p-7 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 text-emerald-200 text-xs font-medium">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Signed in as {activeRole}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
            Welcome back, {currentUser.name}
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100/80">
            {currentUser.schoolName} — {currentUser.badgeText}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {hasPermission('view_menus') && (
            <Link
              href="/menus"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs px-4 py-2.5 transition shadow-xs"
            >
              <UtensilsCrossed className="w-3.5 h-3.5" /> Open Menu Calendar
            </Link>
          )}
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium text-xs px-4 py-2.5 transition"
          >
            Switch Staff Role
          </Link>
        </div>
      </div>

      {/* Use Today / Tomorrow (48-Hour Expiry Rescue Alert) */}
      {!loading && expiringSoon.length > 0 && (
        <div className="rounded-2xl border border-amber-300/80 bg-gradient-to-r from-amber-50 via-orange-50/70 to-amber-50 p-5 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-amber-500 text-white shrink-0">
                <Flame className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-bold text-sm sm:text-base text-amber-950">
                    Use Today or Tomorrow — {expiringSoon.length} Ingredient
                    {expiringSoon.length === 1 ? '' : 's'} Expiring Within 48 Hours
                  </h2>
                </div>
                <p className="text-xs text-amber-800">
                  Prioritize these items in today’s or tomorrow’s meal prep to prevent spoilage and food waste.
                </p>
              </div>
            </div>

            {hasPermission('view_menus') && (
              <Link
                href="/menus"
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs px-3.5 py-2 shrink-0 transition"
              >
                <Sparkles className="w-3.5 h-3.5" /> Add to Today’s Menu
              </Link>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
            {expiringSoon.slice(0, 8).map((item) => {
              const expDate = item.expiryDate
                ? new Date(item.expiryDate).toISOString().slice(0, 10)
                : 'Soon';
              return (
                <div
                  key={item._id}
                  className="rounded-xl bg-white/90 border border-amber-200 px-3 py-2.5 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900">{item.name}</div>
                    <div className="text-[11px] text-slate-500">
                      Stock: {item.quantity} {item.unit}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-semibold text-[10px]">
                    Exp: {expDate}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* KPI Grid */}
      {loading ? (
        <div className="p-12 flex items-center justify-center text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin mr-2 text-emerald-700" />
          Loading live operational metrics...
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {cards.map(({ label, value, sub, icon: Icon, accent, href }) => (
              <Link key={label} href={href}>
                <Card className="bg-white/90 backdrop-blur-xs border-slate-200/80 hover:border-emerald-500 hover:shadow-md transition-all h-full">
                  <CardContent className="p-5 flex items-start justify-between">
                    <div className="space-y-1">
                      <div className="text-[11px] font-bold tracking-wider text-slate-500">
                        {label}
                      </div>
                      <div className="text-2xl font-bold text-slate-900">{value}</div>
                      <div className="text-xs text-slate-500 flex items-center gap-1 pt-0.5">
                        <span>{sub}</span>
                        <ArrowRight className="w-3 h-3 text-slate-400" />
                      </div>
                    </div>
                    <div className={`p-2.5 rounded-xl ${accent}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>

          {/* Operational Health Visual Bars */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="bg-white/90 border-slate-200/80">
              <CardContent className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900">
                    Inventory Stock Readiness
                  </span>
                  <span className="text-xs font-bold text-emerald-700">{stockHealthPct}% Healthy</span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-600 to-teal-500 rounded-full transition-all"
                    style={{ width: `${stockHealthPct}%` }}
                  />
                </div>
                <p className="text-xs text-slate-500">
                  {stats?.lowStockCount ?? 0} of {stats?.totalIngredients ?? 0} ingredients are at or below minimum stock levels.
                </p>
              </CardContent>
            </Card>

            <Card className="bg-white/90 border-slate-200/80">
              <CardContent className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900">
                    Kitchen Waste Efficiency
                  </span>
                  <span className="text-xs font-bold text-slate-700">
                    {stats?.overallWasteRate ?? 0}% Waste Rate
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-rose-500 rounded-full transition-all"
                    style={{ width: `${Math.min(100, stats?.overallWasteRate ?? 0)}%` }}
                  />
                </div>
                <p className="text-xs text-slate-500">
                  Target is under 5% food waste across prepared servings.
                </p>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
