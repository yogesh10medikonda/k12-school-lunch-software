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
  Leaf,
  Apple,
  Salad,
  Sprout,
  RefreshCw,
  AlertCircle,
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
  minQuantity?: number;
  unit: string;
  expiryDate?: string | null;
}

interface ExpiringDisplayItem extends ExpiringIngredient {
  expLabel: string;
  isExpired: boolean;
}

interface StudentItem {
  _id: string;
  allergy?: string;
  allergies?: string[];
}

interface MenuItem {
  _id: string;
  servings?: number;
  plannedServings?: number;
}

interface PurchaseOrderItem {
  _id: string;
  status?: string;
  totalAmount?: number;
  totalCost?: number;
}

interface FoodWasteItem {
  _id: string;
  preparedQuantity?: number;
  wastedQuantity?: number;
}

function parseValidDate(value?: string | null): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export default function DashboardPage() {
  const { activeRole, currentUser, hasPermission } = useRole();

  const [stats, setStats] = React.useState<DashboardSummary | null>(null);
  const [expiringSoon, setExpiringSoon] = React.useState<ExpiringDisplayItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const mountedRef = React.useRef(true);
  const requestIdRef = React.useRef(0);

  const loadDashboard = React.useCallback(async (isRefresh = false) => {
    const requestId = ++requestIdRef.current;
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setLoadError(null);

    try {
      const results = await Promise.allSettled([
        apiClient<{ summary?: DashboardSummary } & Partial<DashboardSummary>>(
          '/reports/summary?period=yearly'
        ),
        apiClient<ExpiringIngredient[]>('/inventory?limit=100'),
        apiClient<StudentItem[]>('/students?limit=100'),
        apiClient<MenuItem[]>('/menus?limit=100'),
        apiClient<PurchaseOrderItem[]>('/purchase-orders?limit=100'),
        apiClient<FoodWasteItem[]>('/food-waste?limit=100'),
      ]);

      if (!mountedRef.current || requestId !== requestIdRef.current) return;

      const allFailed = results.every((r) => r.status === 'rejected');
      if (allFailed) {
        setLoadError('Unable to reach the lunch management server. Check your connection and try again.');
        return;
      }

      const [repResult, invResult, stuResult, menuResult, poResult, wasteResult] = results;

      const nowMs = Date.now();
      const twoDaysOutMs = nowMs + 48 * 60 * 60 * 1000;
      const sevenDaysOutMs = nowMs + 7 * 24 * 60 * 60 * 1000;

      const invList =
        invResult.status === 'fulfilled' && Array.isArray(invResult.value.data)
          ? invResult.value.data
          : [];

      const urgent: ExpiringDisplayItem[] = invList
        .map((item) => ({ item, parsed: parseValidDate(item.expiryDate) }))
        .filter(({ parsed }) => parsed !== null && parsed.getTime() <= twoDaysOutMs)
        .sort((a, b) => a.parsed!.getTime() - b.parsed!.getTime())
        .map(({ item, parsed }) => {
          const dateStr = parsed!.toISOString().slice(0, 10);
          const isExpired = parsed!.getTime() < nowMs;
          return {
            ...item,
            expLabel: isExpired ? `Expired: ${dateStr}` : `Exp: ${dateStr}`,
            isExpired,
          };
        });

      setExpiringSoon(urgent);

      const rawSummary =
        repResult.status === 'fulfilled'
          ? repResult.value.data?.summary ??
            (typeof repResult.value.data?.totalStudents === 'number'
              ? (repResult.value.data as DashboardSummary)
              : null)
          : null;

      const stuList =
        stuResult.status === 'fulfilled' && Array.isArray(stuResult.value.data)
          ? stuResult.value.data
          : [];
      const totalStudentsFromMeta =
        stuResult.status === 'fulfilled' &&
        typeof (stuResult.value as { meta?: { total?: number } }).meta?.total === 'number'
          ? (stuResult.value as { meta?: { total?: number } }).meta!.total!
          : stuList.length;

      const menuList =
        menuResult.status === 'fulfilled' && Array.isArray(menuResult.value.data)
          ? menuResult.value.data
          : [];

      const poList =
        poResult.status === 'fulfilled' && Array.isArray(poResult.value.data)
          ? poResult.value.data
          : [];

      const wasteList =
        wasteResult.status === 'fulfilled' && Array.isArray(wasteResult.value.data)
          ? wasteResult.value.data
          : [];

      const fallbackAllergyCount = stuList.filter(
        (s) =>
          (s.allergy && s.allergy.toLowerCase() !== 'none') ||
          (Array.isArray(s.allergies) && s.allergies.length > 0)
      ).length;

      const fallbackLowStock = invList.filter(
        (i) => typeof i.minQuantity === 'number' && i.quantity <= i.minQuantity
      ).length;

      const fallbackExpiring7d = invList.filter((i) => {
        const parsed = parseValidDate(i.expiryDate);
        return parsed !== null && parsed.getTime() <= sevenDaysOutMs;
      }).length;

      const fallbackServings = menuList.reduce(
        (acc, m) => acc + (m.servings ?? m.plannedServings ?? 0),
        0
      );

      const fallbackPendingPO = poList.filter((po) =>
        ['pending', 'ordered', 'in transit', 'in-transit'].includes(
          (po.status ?? '').toLowerCase()
        )
      ).length;

      const fallbackPOSpend = poList.reduce(
        (acc, po) => acc + (po.totalAmount ?? po.totalCost ?? 0),
        0
      );

      const totalPrepared = wasteList.reduce(
        (acc, w) => acc + (w.preparedQuantity ?? 0),
        0
      );
      const fallbackWasted = wasteList.reduce(
        (acc, w) => acc + (w.wastedQuantity ?? 0),
        0
      );
      const fallbackWasteRate =
        totalPrepared > 0
          ? Math.round((fallbackWasted / totalPrepared) * 1000) / 10
          : 0;

      setStats({
        totalStudents: rawSummary?.totalStudents || totalStudentsFromMeta,
        allergyStudents: rawSummary?.allergyStudents || fallbackAllergyCount,
        totalIngredients: rawSummary?.totalIngredients || invList.length,
        lowStockCount: rawSummary?.lowStockCount ?? fallbackLowStock,
        expiringCount: rawSummary?.expiringCount ?? fallbackExpiring7d,
        totalMenus: rawSummary?.totalMenus || menuList.length,
        totalServingsPlanned: rawSummary?.totalServingsPlanned || fallbackServings,
        totalWasted: rawSummary?.totalWasted ?? fallbackWasted,
        overallWasteRate: rawSummary?.overallWasteRate ?? fallbackWasteRate,
        pendingPOCount: rawSummary?.pendingPOCount ?? fallbackPendingPO,
        totalPOSpend: rawSummary?.totalPOSpend || fallbackPOSpend,
      });
    } finally {
      if (mountedRef.current && requestId === requestIdRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  React.useEffect(() => {
    mountedRef.current = true;
    loadDashboard(false);
    return () => {
      mountedRef.current = false;
    };
  }, [loadDashboard]);

  const wasteRate = Math.max(0, stats?.overallWasteRate ?? 0);
  const wasteBarWidth = Math.min(100, wasteRate);
  const wasteBadgeClass =
    wasteRate <= 5
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
      : wasteRate <= 10
        ? 'border-amber-200 bg-amber-50 text-amber-800'
        : 'border-rose-200 bg-rose-50 text-rose-700';
  const wasteBarClass =
    wasteRate <= 5
      ? 'from-emerald-500 to-teal-500'
      : wasteRate <= 10
        ? 'from-amber-400 to-orange-500'
        : 'from-amber-500 to-rose-500';

  const totalIngredients = stats?.totalIngredients ?? 0;
  const lowStockCount = stats?.lowStockCount ?? 0;
  const hasInventory = totalIngredients > 0;
  const stockHealthPct = hasInventory
    ? Math.min(
        100,
        Math.max(0, Math.round(((totalIngredients - lowStockCount) / totalIngredients) * 100))
      )
    : 0;

  const cards = [
    {
      label: 'REGISTERED STUDENTS',
      value: hasPermission('view_students')
        ? (stats?.totalStudents ?? 0).toLocaleString('en-IN')
        : 'Restricted',
      sub: hasPermission('view_students')
        ? `${(stats?.allergyStudents ?? 0).toLocaleString('en-IN')} with allergy safeguards`
        : 'Admin access only',
      icon: Users,
      accent:
        'text-emerald-700 bg-gradient-to-br from-emerald-50 to-teal-100/80 ring-1 ring-emerald-200/70',
      href: hasPermission('view_students') ? '/students' : '/dashboard',
    },
    {
      label: 'INVENTORY ITEMS',
      value: totalIngredients.toLocaleString('en-IN'),
      sub: 'Fresh kitchen stock',
      icon: Package,
      accent:
        'text-teal-700 bg-gradient-to-br from-teal-50 to-emerald-100/80 ring-1 ring-teal-200/70',
      href: hasPermission('view_inventory') ? '/inventory' : '/dashboard',
    },
    {
      label: 'LOW STOCK ALERTS',
      value: lowStockCount.toLocaleString('en-IN'),
      sub: 'Needs reorder soon',
      icon: AlertTriangle,
      accent:
        'text-amber-700 bg-gradient-to-br from-amber-50 to-orange-100/70 ring-1 ring-amber-200/70',
      href: hasPermission('view_purchase_orders')
        ? '/purchase-orders'
        : hasPermission('view_inventory')
          ? '/inventory'
          : '/dashboard',
    },
    {
      label: 'EXPIRING IN 7 DAYS',
      value: (stats?.expiringCount ?? 0).toLocaleString('en-IN'),
      sub: 'Prioritize in menus',
      icon: Clock,
      accent:
        'text-rose-700 bg-gradient-to-br from-rose-50 to-pink-100/70 ring-1 ring-rose-200/70',
      href: hasPermission('view_inventory') ? '/inventory' : '/dashboard',
    },
    {
      label: 'PLANNED MENUS',
      value: (stats?.totalMenus ?? 0).toLocaleString('en-IN'),
      sub: `${(stats?.totalServingsPlanned ?? 0).toLocaleString('en-IN')} servings scheduled`,
      icon: UtensilsCrossed,
      accent:
        'text-emerald-700 bg-gradient-to-br from-emerald-50 to-green-100/80 ring-1 ring-emerald-200/70',
      href: hasPermission('view_menus') ? '/menus' : '/dashboard',
    },
    {
      label: 'OPEN PURCHASE ORDERS',
      value: (stats?.pendingPOCount ?? 0).toLocaleString('en-IN'),
      sub: 'Pending or in-transit',
      icon: Receipt,
      accent:
        'text-sky-700 bg-gradient-to-br from-sky-50 to-cyan-100/70 ring-1 ring-sky-200/70',
      href: hasPermission('view_purchase_orders') ? '/purchase-orders' : '/dashboard',
    },
    {
      label: 'FOOD WASTE RATE',
      value: `${wasteRate}%`,
      sub: `${(stats?.totalWasted ?? 0).toLocaleString('en-IN')} units wasted`,
      icon: Trash2,
      accent:
        'text-red-700 bg-gradient-to-br from-red-50 to-rose-100/70 ring-1 ring-red-200/70',
      href: hasPermission('view_food_waste') ? '/food-waste' : '/dashboard',
    },
    {
      label: 'PROCUREMENT SPEND',
      value: `₹${(stats?.totalPOSpend ?? 0).toLocaleString('en-IN')}`,
      sub: 'View financial reports',
      icon: IndianRupee,
      accent:
        'text-indigo-700 bg-gradient-to-br from-indigo-50 to-violet-100/70 ring-1 ring-indigo-200/70',
      href: hasPermission('view_reports') ? '/reports' : '/dashboard',
    },
  ];

  const remainingUrgentCount = Math.max(0, expiringSoon.length - 8);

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
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-6 -top-8 rotate-12 text-emerald-300/10"
        >
          <Leaf className="h-44 w-44" strokeWidth={1.2} />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-10 right-44 hidden -rotate-12 text-teal-200/10 sm:block"
        >
          <Salad className="h-32 w-32" strokeWidth={1.2} />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-24 top-3 hidden rotate-6 text-emerald-200/10 lg:block"
        >
          <Apple className="h-16 w-16" strokeWidth={1.3} />
        </div>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-5">
          <div className="min-w-0 space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-200 backdrop-blur-sm">
              <Sprout className="h-3.5 w-3.5 shrink-0 text-emerald-300" aria-hidden="true" />
              <span>Emerald Botanical Kitchen • {activeRole}</span>
            </span>

            <h1 className="break-words text-[clamp(1.4rem,3vw,2.1rem)] font-extrabold tracking-tight">
              Welcome back, {currentUser.name}
            </h1>

            <p className="flex flex-wrap items-center gap-1.5 break-words text-xs text-slate-300 sm:text-sm">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              <span>
                {currentUser.schoolName} — {currentUser.badgeText}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {hasPermission('view_menus') && (
              <Link
                href="/menus"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
              >
                <UtensilsCrossed className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Open Menu Calendar</span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => loadDashboard(true)}
              disabled={loading || refreshing}
              aria-label="Refresh dashboard metrics"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-xs font-medium text-white backdrop-blur-sm transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 shrink-0 ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{refreshing ? 'Refreshing…' : 'Refresh'}</span>
            </button>

            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-medium text-white backdrop-blur-sm transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
            >
              Switch Staff Role
            </Link>
          </div>
        </div>
      </div>

      {/* Load Failure Banner */}
      {loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          <div className="flex min-w-0 items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
            <span className="break-words">{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => loadDashboard(stats !== null)}
            disabled={loading || refreshing}
            className="shrink-0 rounded-xl border border-rose-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-rose-800 transition hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 disabled:opacity-60"
          >
            Retry
          </button>
        </div>
      )}

      {/* 48-Hour Expiry Rescue Alert */}
      {!loading && expiringSoon.length > 0 && (
        <div className="space-y-3 rounded-3xl border border-amber-300/80 bg-gradient-to-r from-amber-50/95 via-orange-50/85 to-amber-50/95 p-5 shadow-sm backdrop-blur-md">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3">
              <div className="shrink-0 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 p-2.5 text-white shadow-sm">
                <Flame className="h-5 w-5" aria-hidden="true" />
              </div>

              <div className="min-w-0">
                <h2 className="break-words text-sm font-bold text-amber-950 sm:text-base">
                  Use Today or Tomorrow — {expiringSoon.length} Fresh Ingredient
                  {expiringSoon.length === 1 ? '' : 's'} Expiring Within 48 Hours
                </h2>

                <p className="break-words text-xs text-amber-800">
                  Prioritize these items in today&apos;s or tomorrow&apos;s meal prep to eliminate spoilage and food waste.
                </p>
              </div>
            </div>

            {hasPermission('view_menus') && (
              <Link
                href="/menus"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-amber-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Plan Menu With These</span>
              </Link>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2 lg:grid-cols-4">
            {expiringSoon.slice(0, 8).map((item) => (
              <div
                key={item._id}
                className="flex min-w-0 items-center justify-between gap-2 rounded-2xl border border-amber-200/90 bg-white/95 px-3.5 py-2.5 text-xs shadow-sm"
              >
                <div className="min-w-0">
                  <div className="break-words font-bold text-slate-900">{item.name}</div>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    Available: {item.quantity} {item.unit}
                  </div>
                </div>

                <span
                  className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                    item.isExpired
                      ? 'bg-rose-600 text-white'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {item.expLabel}
                </span>
              </div>
            ))}
          </div>

          {remainingUrgentCount > 0 && hasPermission('view_inventory') && (
            <div className="pt-1 text-right">
              <Link
                href="/inventory"
                className="inline-flex items-center gap-1 text-xs font-semibold text-amber-900 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded-md"
              >
                <span>
                  +{remainingUrgentCount} more urgent item{remainingUrgentCount === 1 ? '' : 's'} in Inventory
                </span>
                <ArrowRight className="h-3 w-3 shrink-0" aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Frosted-Glass KPI Grid */}
      {loading ? (
        <div className="flex items-center justify-center rounded-3xl border border-slate-200/80 bg-white/80 p-12 text-sm text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-700" aria-hidden="true" />
          Loading live operational metrics...
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map(({ label, value, sub, icon: Icon, accent, href }) => {
              const isNavigable = href !== '/dashboard';
              const cardInner = (
                <Card
                  className={`h-full min-w-0 rounded-3xl border-slate-200/90 bg-white/90 shadow-sm backdrop-blur-md transition-all duration-200 motion-reduce:transition-none ${
                    isNavigable
                      ? 'hover:-translate-y-0.5 hover:border-emerald-500 hover:bg-white hover:shadow-lg motion-reduce:hover:translate-y-0'
                      : 'opacity-90'
                  }`}
                >
                  <CardContent className="flex min-w-0 items-start justify-between gap-3 p-5">
                    <div className="min-w-0 space-y-1">
                      <div className="break-words text-[11px] font-bold tracking-wider text-slate-500">
                        {label}
                      </div>

                      <div className="break-words text-[clamp(1.35rem,2.4vw,1.7rem)] font-extrabold tracking-tight tabular-nums text-slate-900">
                        {value}
                      </div>

                      <div className="flex items-center gap-1 pt-0.5 text-xs text-slate-500">
                        <span className="break-words">{sub}</span>
                        {isNavigable && (
                          <ArrowRight className="h-3 w-3 shrink-0 text-emerald-600" aria-hidden="true" />
                        )}
                      </div>
                    </div>

                    <div className={`shrink-0 rounded-2xl p-2.5 ${accent}`}>
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                  </CardContent>
                </Card>
              );

              if (!isNavigable) {
                return (
                  <div key={label} className="min-w-0">
                    {cardInner}
                  </div>
                );
              }

              return (
                <Link
                  key={label}
                  href={href}
                  className="block min-w-0 rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
                >
                  {cardInner}
                </Link>
              );
            })}
          </div>

          {/* Botanical Operational Health Visual Bars */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Inventory Stock Readiness */}
            <Card className="min-w-0 rounded-3xl border-slate-200/90 bg-white/90 shadow-sm backdrop-blur-md">
              <CardContent className="space-y-3 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900">
                    Inventory Stock Readiness
                  </span>

                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-bold whitespace-nowrap tabular-nums ${
                      !hasInventory
                        ? 'border-slate-200 bg-slate-100 text-slate-600'
                        : stockHealthPct >= 80
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-amber-200 bg-amber-50 text-amber-800'
                    }`}
                  >
                    {hasInventory ? `${stockHealthPct}% Healthy` : 'No items'}
                  </span>
                </div>

                <div
                  role="progressbar"
                  aria-label="Inventory stock readiness"
                  aria-valuenow={stockHealthPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-2.5 w-full overflow-hidden rounded-full bg-emerald-950/10"
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-400 transition-all duration-300 motion-reduce:transition-none"
                    style={{ width: `${stockHealthPct}%` }}
                  />
                </div>

                <p className="break-words text-xs text-slate-500 tabular-nums">
                  {hasInventory
                    ? `${lowStockCount.toLocaleString('en-IN')} of ${totalIngredients.toLocaleString('en-IN')} ingredients are at or below minimum stock levels.`
                    : 'No inventory ingredients have been added yet.'}
                </p>
              </CardContent>
            </Card>

            {/* Kitchen Waste Efficiency */}
            <Card className="min-w-0 rounded-3xl border-slate-200/90 bg-white/90 shadow-sm backdrop-blur-md">
              <CardContent className="space-y-3 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900">
                    Kitchen Waste Efficiency
                  </span>

                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-bold whitespace-nowrap tabular-nums ${wasteBadgeClass}`}
                  >
                    {wasteRate}% Waste Rate
                  </span>
                </div>

                <div
                  role="progressbar"
                  aria-label="Food waste rate"
                  aria-valuenow={wasteBarWidth}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80"
                >
                  <div
                    className={`h-full rounded-full bg-gradient-to-r transition-all duration-300 motion-reduce:transition-none ${wasteBarClass}`}
                    style={{ width: `${wasteBarWidth}%` }}
                  />
                </div>

                <p className="break-words text-xs text-slate-500">
                  Target is under 5% food waste across all prepared student servings.
                </p>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
