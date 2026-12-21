// src/app/dashboard/page.tsx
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
  minStockLevel?: number;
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
  expectedServings?: number;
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
  preparedQty?: number;
  preparedQuantity?: number;
  wastedQty?: number;
  wastedQuantity?: number;
}

type FeedKey = 'summary' | 'inventory' | 'students' | 'menus' | 'purchaseOrders' | 'foodWaste';

interface ApiMetaResponse<T> {
  data?: T;
  meta?: { total?: number };
}

function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseExpiryDate(value?: string | null): { date: Date; key: string } | null {
  if (!value) return null;
  const trimmed = value.trim();
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})(?:T00:00:00(?:\.000)?Z)?$/.exec(trimmed);
  if (dateOnlyMatch) {
    const [, y, m, d] = dateOnlyMatch;
    // Treat calendar dates and UTC-midnight dates as end-of-day locally so items expiring today aren't flagged expired in IST.
    const localEndOfDay = new Date(Number(y), Number(m) - 1, Number(d), 23, 59, 59, 999);
    if (Number.isNaN(localEndOfDay.getTime())) return null;
    return { date: localEndOfDay, key: `${y}-${m}-${d}` };
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return { date: parsed, key: formatDateKey(parsed) };
}

function hasStudentAllergy(student: StudentItem): boolean {
  const single = student.allergy?.trim().toLowerCase();
  if (single && single !== 'none') return true;
  if (Array.isArray(student.allergies)) {
    return student.allergies.some((entry) => {
      const cleaned = String(entry ?? '').trim().toLowerCase();
      return cleaned !== '' && cleaned !== 'none';
    });
  }
  return false;
}

function getMetaTotal<T>(res: ApiMetaResponse<T[]> | undefined, fallbackLen: number): number {
  return typeof res?.meta?.total === 'number' ? res.meta.total : fallbackLen;
}

function isForbiddenError(reason: unknown): boolean {
  if (!reason || typeof reason !== 'object') return false;
  const err = reason as { statusCode?: number; status?: number };
  return err.statusCode === 403 || err.status === 403;
}

function formatPercent(value: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, value) : 0;
  return Number.isInteger(safe) ? `${safe}%` : `${safe.toFixed(1)}%`;
}

export default function DashboardPage() {
  const { activeRole, currentUser, hasPermission } = useRole();

  const canViewStudents = hasPermission('view_students');
  const canViewInventory = hasPermission('view_inventory');
  const canViewMenus = hasPermission('view_menus');
  const canViewPO = hasPermission('view_purchase_orders');
  const canViewWaste = hasPermission('view_food_waste');
  const canViewReports = hasPermission('view_reports');

  const [stats, setStats] = React.useState<DashboardSummary | null>(null);
  const [expiringSoon, setExpiringSoon] = React.useState<ExpiringDisplayItem[]>([]);
  const [inventoryCapped, setInventoryCapped] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [partialWarning, setPartialWarning] = React.useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = React.useState<string | null>(null);

  const mountedRef = React.useRef(true);
  const requestIdRef = React.useRef(0);

  const loadDashboard = React.useCallback(
    async (isRefresh = false) => {
      const requestId = ++requestIdRef.current;
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setLoadError(null);
      setPartialWarning(null);

      try {
        const tasks: Array<{ key: FeedKey; label: string; promise: Promise<unknown> }> = [];

        if (canViewReports) {
          tasks.push({
            key: 'summary',
            label: 'Summary',
            promise: apiClient<{ summary?: DashboardSummary } & Partial<DashboardSummary>>(
              '/reports/summary?period=yearly'
            ),
          });
        }

        if (canViewInventory || canViewMenus) {
          tasks.push({
            key: 'inventory',
            label: 'Inventory',
            promise: apiClient<ExpiringIngredient[]>('/inventory?limit=100'),
          });
        }
        if (canViewStudents) {
          tasks.push({
            key: 'students',
            label: 'Students',
            promise: apiClient<StudentItem[]>('/students?limit=100'),
          });
        }
        if (canViewMenus) {
          tasks.push({
            key: 'menus',
            label: 'Menus',
            promise: apiClient<MenuItem[]>('/menus?limit=100'),
          });
        }
        if (canViewPO) {
          tasks.push({
            key: 'purchaseOrders',
            label: 'Purchase Orders',
            promise: apiClient<PurchaseOrderItem[]>('/purchase-orders?limit=100'),
          });
        }
        if (canViewWaste) {
          tasks.push({
            key: 'foodWaste',
            label: 'Food Waste',
            promise: apiClient<FoodWasteItem[]>('/food-waste?limit=100'),
          });
        }

        const settled = await Promise.allSettled(tasks.map((t) => t.promise));
        if (!mountedRef.current || requestId !== requestIdRef.current) return;

        const allFailed = tasks.length > 0 && settled.every((r) => r.status === 'rejected');
        if (allFailed) {
          setLoadError(
            'Unable to reach the lunch management server. Check your connection and try again.'
          );
          return;
        }

        const byKey: Partial<Record<FeedKey, PromiseSettledResult<unknown>>> = {};
        const failedLabels: string[] = [];

        tasks.forEach((task, idx) => {
          const result = settled[idx];
          byKey[task.key] = result;
          if (result.status === 'rejected' && !isForbiddenError(result.reason)) {
            failedLabels.push(task.label);
          }
        });

        if (failedLabels.length > 0) {
          setPartialWarning(
            `Some live feeds could not be refreshed (${failedLabels.join(', ')}). Showing available data.`
          );
        }

        const repResult = byKey.summary as
          | PromiseSettledResult<ApiMetaResponse<{ summary?: DashboardSummary } & Partial<DashboardSummary>>>
          | undefined;
        const invResult = byKey.inventory as
          | PromiseSettledResult<ApiMetaResponse<ExpiringIngredient[]>>
          | undefined;
        const stuResult = byKey.students as
          | PromiseSettledResult<ApiMetaResponse<StudentItem[]>>
          | undefined;
        const menuResult = byKey.menus as
          | PromiseSettledResult<ApiMetaResponse<MenuItem[]>>
          | undefined;
        const poResult = byKey.purchaseOrders as
          | PromiseSettledResult<ApiMetaResponse<PurchaseOrderItem[]>>
          | undefined;
        const wasteResult = byKey.foodWaste as
          | PromiseSettledResult<ApiMetaResponse<FoodWasteItem[]>>
          | undefined;

        const nowMs = Date.now();
        const todayKey = formatDateKey(new Date(nowMs));
        const tomorrowKey = formatDateKey(new Date(nowMs + 24 * 60 * 60 * 1000));
        const twoDaysOutMs = nowMs + 48 * 60 * 60 * 1000;
        const sevenDaysOutMs = nowMs + 7 * 24 * 60 * 60 * 1000;

        const invFulfilled = invResult?.status === 'fulfilled';
        const invList =
          invFulfilled && Array.isArray(invResult.value.data) ? invResult.value.data : [];
        const invTotal = invFulfilled ? getMetaTotal(invResult.value, invList.length) : 0;

        if (invFulfilled) {
          const urgent: ExpiringDisplayItem[] = invList
            .map((item) => ({ item, parsed: parseExpiryDate(item.expiryDate) }))
            .filter(
              ({ parsed }) =>
                parsed !== null &&
                parsed.date.getTime() >= nowMs &&
                parsed.date.getTime() <= twoDaysOutMs
            )
            .sort((a, b) => a.parsed!.date.getTime() - b.parsed!.date.getTime())
            .map(({ item, parsed }) => {
              let expLabel = `Exp: ${parsed!.key}`;
              if (parsed!.key === todayKey) expLabel = 'Expires today';
              else if (parsed!.key === tomorrowKey) expLabel = `Tomorrow (${parsed!.key})`;

              return {
                ...item,
                expLabel,
                isExpired: false,
              };
            });

          setExpiringSoon(urgent);
          setInventoryCapped(invTotal > invList.length);
        }

        const rawSummary =
          repResult?.status === 'fulfilled'
            ? repResult.value.data?.summary ??
              (typeof repResult.value.data?.totalStudents === 'number'
                ? (repResult.value.data as DashboardSummary)
                : null)
            : null;

        const stuFulfilled = stuResult?.status === 'fulfilled';
        const stuList =
          stuFulfilled && Array.isArray(stuResult.value.data) ? stuResult.value.data : [];
        const totalStudentsFromMeta = stuFulfilled ? getMetaTotal(stuResult.value, stuList.length) : 0;

        const menuFulfilled = menuResult?.status === 'fulfilled';
        const menuList =
          menuFulfilled && Array.isArray(menuResult.value.data) ? menuResult.value.data : [];
        const totalMenusFromMeta = menuFulfilled ? getMetaTotal(menuResult.value, menuList.length) : 0;

        const poFulfilled = poResult?.status === 'fulfilled';
        const poList =
          poFulfilled && Array.isArray(poResult.value.data) ? poResult.value.data : [];

        const wasteFulfilled = wasteResult?.status === 'fulfilled';
        const wasteList =
          wasteFulfilled && Array.isArray(wasteResult.value.data) ? wasteResult.value.data : [];

        const fallbackAllergyCount = stuList.filter(hasStudentAllergy).length;

        const fallbackLowStock = invList.filter((i) => {
          const minLevel = i.minStockLevel ?? i.minQuantity;
          return typeof minLevel === 'number' && i.quantity <= minLevel;
        }).length;

        const fallbackExpiring7d = invList.filter((i) => {
          const parsed = parseExpiryDate(i.expiryDate);
          return (
            parsed !== null &&
            parsed.date.getTime() >= nowMs &&
            parsed.date.getTime() <= sevenDaysOutMs
          );
        }).length;

        const fallbackServings = menuList.reduce(
          (acc, m) => acc + (m.expectedServings ?? m.servings ?? m.plannedServings ?? 0),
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
          (acc, w) => acc + (w.preparedQty ?? w.preparedQuantity ?? 0),
          0
        );
        const fallbackWasted = wasteList.reduce(
          (acc, w) => acc + (w.wastedQty ?? w.wastedQuantity ?? 0),
          0
        );
        const fallbackWasteRate =
          totalPrepared > 0 ? Math.round((fallbackWasted / totalPrepared) * 1000) / 10 : 0;

        setStats((prev) => ({
          totalStudents:
            rawSummary?.totalStudents ??
            (stuFulfilled ? totalStudentsFromMeta : prev?.totalStudents ?? 0),
          allergyStudents:
            rawSummary?.allergyStudents ??
            (stuFulfilled ? fallbackAllergyCount : prev?.allergyStudents ?? 0),
          totalIngredients:
            rawSummary?.totalIngredients ??
            (invFulfilled ? invTotal : prev?.totalIngredients ?? 0),
          lowStockCount:
            rawSummary?.lowStockCount ??
            (invFulfilled ? fallbackLowStock : prev?.lowStockCount ?? 0),
          expiringCount:
            rawSummary?.expiringCount ??
            (invFulfilled ? fallbackExpiring7d : prev?.expiringCount ?? 0),
          totalMenus:
            rawSummary?.totalMenus ??
            (menuFulfilled ? totalMenusFromMeta : prev?.totalMenus ?? 0),
          totalServingsPlanned:
            rawSummary?.totalServingsPlanned ??
            (menuFulfilled ? fallbackServings : prev?.totalServingsPlanned ?? 0),
          totalWasted:
            rawSummary?.totalWasted ??
            (wasteFulfilled ? fallbackWasted : prev?.totalWasted ?? 0),
          overallWasteRate:
            rawSummary?.overallWasteRate ??
            (wasteFulfilled ? fallbackWasteRate : prev?.overallWasteRate ?? 0),
          pendingPOCount:
            rawSummary?.pendingPOCount ??
            (poFulfilled ? fallbackPendingPO : prev?.pendingPOCount ?? 0),
          totalPOSpend:
            rawSummary?.totalPOSpend ??
            (poFulfilled ? fallbackPOSpend : prev?.totalPOSpend ?? 0),
        }));

        setLastUpdated(
          new Date(nowMs).toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
          })
        );
      } finally {
        if (mountedRef.current && requestId === requestIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [canViewInventory, canViewMenus, canViewPO, canViewStudents, canViewWaste]
  );

  React.useEffect(() => {
    mountedRef.current = true;
    loadDashboard(false);
    return () => {
      mountedRef.current = false;
    };
  }, [loadDashboard, activeRole]);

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
      value: canViewStudents
        ? (stats?.totalStudents ?? 0).toLocaleString('en-IN')
        : 'Restricted',
      sub: canViewStudents
        ? `${(stats?.allergyStudents ?? 0).toLocaleString('en-IN')} with allergy safeguards`
        : 'Admin access only',
      icon: Users,
      accent:
        'text-emerald-700 bg-gradient-to-br from-emerald-50 to-teal-100/80 ring-1 ring-emerald-200/70',
      href: canViewStudents ? '/students' : '/dashboard',
    },
    {
      label: 'INVENTORY ITEMS',
      value: totalIngredients.toLocaleString('en-IN'),
      sub: 'Fresh kitchen stock',
      icon: Package,
      accent:
        'text-teal-700 bg-gradient-to-br from-teal-50 to-emerald-100/80 ring-1 ring-teal-200/70',
      href: canViewInventory ? '/inventory' : '/dashboard',
    },
    {
      label: 'LOW STOCK ALERTS',
      value: lowStockCount.toLocaleString('en-IN'),
      sub: 'Needs reorder soon',
      icon: AlertTriangle,
      accent:
        'text-amber-700 bg-gradient-to-br from-amber-50 to-orange-100/70 ring-1 ring-amber-200/70',
      href: canViewPO ? '/purchase-orders' : canViewInventory ? '/inventory' : '/dashboard',
    },
    {
      label: 'EXPIRING IN 7 DAYS',
      value: (stats?.expiringCount ?? 0).toLocaleString('en-IN'),
      sub: 'Prioritize in menus',
      icon: Clock,
      accent:
        'text-rose-700 bg-gradient-to-br from-rose-50 to-pink-100/70 ring-1 ring-rose-200/70',
      href: canViewInventory ? '/inventory' : '/dashboard',
    },
    {
      label: 'PLANNED MENUS',
      value: (stats?.totalMenus ?? 0).toLocaleString('en-IN'),
      sub: `${(stats?.totalServingsPlanned ?? 0).toLocaleString('en-IN')} servings scheduled`,
      icon: UtensilsCrossed,
      accent:
        'text-emerald-700 bg-gradient-to-br from-emerald-50 to-green-100/80 ring-1 ring-emerald-200/70',
      href: canViewMenus ? '/menus' : '/dashboard',
    },
    {
      label: 'OPEN PURCHASE ORDERS',
      value: (stats?.pendingPOCount ?? 0).toLocaleString('en-IN'),
      sub: 'Pending or in-transit',
      icon: Receipt,
      accent:
        'text-sky-700 bg-gradient-to-br from-sky-50 to-cyan-100/70 ring-1 ring-sky-200/70',
      href: canViewPO ? '/purchase-orders' : '/dashboard',
    },
    {
      label: 'FOOD WASTE RATE',
      value: formatPercent(wasteRate),
      sub: `${(stats?.totalWasted ?? 0).toLocaleString('en-IN')} units wasted`,
      icon: Trash2,
      accent:
        'text-red-700 bg-gradient-to-br from-red-50 to-rose-100/70 ring-1 ring-red-200/70',
      href: canViewWaste ? '/food-waste' : '/dashboard',
    },
    {
      label: 'PROCUREMENT SPEND',
      value: `₹${(stats?.totalPOSpend ?? 0).toLocaleString('en-IN')}`,
      sub: 'View financial reports',
      icon: IndianRupee,
      accent:
        'text-indigo-700 bg-gradient-to-br from-indigo-50 to-violet-100/70 ring-1 ring-indigo-200/70',
      href: canViewReports ? '/reports' : '/dashboard',
    },
  ];

  const remainingUrgentCount = Math.max(0, expiringSoon.length - 8);
  const displayName = currentUser?.name ?? 'School Staff';
  const schoolName = currentUser?.schoolName ?? 'NutriKitchen';
  const badgeText = currentUser?.badgeText ?? 'Active Session';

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
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-200 backdrop-blur-sm">
                <Sprout className="h-3.5 w-3.5 shrink-0 text-emerald-300" aria-hidden="true" />
                <span>NutriKitchen • {activeRole}</span>
              </span>

              {lastUpdated && (
                <span className="text-[11px] font-medium text-emerald-200/80 tabular-nums">
                  Updated {lastUpdated}
                </span>
              )}
            </div>

            <h1 className="break-words text-[clamp(1.4rem,3vw,2.1rem)] font-extrabold tracking-tight">
              Welcome back, {displayName}
            </h1>

            <p className="flex flex-wrap items-center gap-1.5 break-words text-xs text-slate-300 sm:text-sm">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              <span>
                {schoolName} — {badgeText}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {canViewMenus && (
              <Link
                href="/menus"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 motion-reduce:transition-none"
              >
                <UtensilsCrossed className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Open Menu Calendar</span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => loadDashboard(stats !== null)}
              disabled={loading || refreshing}
              aria-label="Refresh dashboard metrics"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-xs font-medium text-white backdrop-blur-sm transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 shrink-0 ${refreshing ? 'animate-spin motion-reduce:animate-none' : ''}`}
                aria-hidden="true"
              />
              <span>{refreshing ? 'Refreshing…' : 'Refresh'}</span>
            </button>

            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-medium text-white backdrop-blur-sm transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 motion-reduce:transition-none"
            >
              Switch Staff Role
            </Link>
          </div>
        </div>
      </div>

      {/* Full Load Failure Banner */}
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

      {/* Partial Feed Warning Banner */}
      {!loadError && partialWarning && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <div className="flex min-w-0 items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <span className="break-words">{partialWarning}</span>
          </div>
          <button
            type="button"
            onClick={() => loadDashboard(stats !== null)}
            disabled={loading || refreshing}
            className="shrink-0 rounded-xl border border-amber-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 disabled:opacity-60"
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

            {canViewMenus && (
              <Link
                href="/menus"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-amber-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2 motion-reduce:transition-none"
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
                    Available: {item.quantity.toLocaleString('en-IN')} {item.unit}
                  </div>
                </div>

                <span
                  className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                    item.isExpired ? 'bg-rose-600 text-white' : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {item.expLabel}
                </span>
              </div>
            ))}
          </div>

          {(remainingUrgentCount > 0 || inventoryCapped) && canViewInventory && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-amber-900">
              <span>
                {inventoryCapped
                  ? 'Checking expiry within the first 100 inventory items.'
                  : ''}
              </span>
              <Link
                href="/inventory"
                className="ml-auto inline-flex items-center gap-1 rounded-md font-semibold text-amber-900 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
              >
                <span>
                  {remainingUrgentCount > 0
                    ? `+${remainingUrgentCount} more urgent item${remainingUrgentCount === 1 ? '' : 's'} in Inventory`
                    : 'View all inventory'}
                </span>
                <ArrowRight className="h-3 w-3 shrink-0" aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Frosted-Glass KPI Grid */}
      {loading ? (
        <div
          aria-live="polite"
          className="flex items-center justify-center rounded-3xl border border-slate-200/80 bg-white/80 p-12 text-sm text-slate-500"
        >
          <Loader2
            className="mr-2 h-5 w-5 animate-spin text-emerald-700 motion-reduce:animate-none"
            aria-hidden="true"
          />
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
                      : 'cursor-default opacity-90'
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
                          <ArrowRight
                            className="h-3 w-3 shrink-0 text-emerald-600"
                            aria-hidden="true"
                          />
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

          {/* Operational Health Visual Bars */}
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
                    {formatPercent(wasteRate)} Waste Rate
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
