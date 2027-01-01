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
  Activity,
  ShieldCheck,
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
    [canViewInventory, canViewMenus, canViewPO, canViewReports, canViewStudents, canViewWaste]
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
      ? 'border-[#5ce6a5]/30 bg-[#5ce6a5]/12 text-[#5ce6a5]'
      : wasteRate <= 10
        ? 'border-amber-400/35 bg-amber-400/15 text-amber-300'
        : 'border-rose-500/35 bg-rose-500/15 text-rose-300';
  const wasteBarClass =
    wasteRate <= 5
      ? 'bg-[#5ce6a5]'
      : wasteRate <= 10
        ? 'bg-amber-400'
        : 'bg-rose-500';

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
      accent: 'text-[#5ce6a5] bg-[#5ce6a5]/12 ring-1 ring-[#5ce6a5]/25',
      href: canViewStudents ? '/students' : '/dashboard',
    },
    {
      label: 'INVENTORY ITEMS',
      value: totalIngredients.toLocaleString('en-IN'),
      sub: 'Fresh kitchen stock',
      icon: Package,
      accent: 'text-emerald-300 bg-emerald-400/12 ring-1 ring-emerald-400/25',
      href: canViewInventory ? '/inventory' : '/dashboard',
    },
    {
      label: 'LOW STOCK ALERTS',
      value: lowStockCount.toLocaleString('en-IN'),
      sub: 'Needs reorder soon',
      icon: AlertTriangle,
      accent: 'text-amber-300 bg-amber-400/12 ring-1 ring-amber-400/30',
      href: canViewPO ? '/purchase-orders' : canViewInventory ? '/inventory' : '/dashboard',
    },
    {
      label: 'EXPIRING IN 7 DAYS',
      value: (stats?.expiringCount ?? 0).toLocaleString('en-IN'),
      sub: 'Prioritize in menus',
      icon: Clock,
      accent: 'text-rose-300 bg-rose-500/12 ring-1 ring-rose-500/30',
      href: canViewInventory ? '/inventory' : '/dashboard',
    },
    {
      label: 'PLANNED MENUS',
      value: (stats?.totalMenus ?? 0).toLocaleString('en-IN'),
      sub: `${(stats?.totalServingsPlanned ?? 0).toLocaleString('en-IN')} servings scheduled`,
      icon: UtensilsCrossed,
      accent: 'text-violet-300 bg-violet-400/12 ring-1 ring-violet-400/30',
      href: canViewMenus ? '/menus' : '/dashboard',
    },
    {
      label: 'OPEN PURCHASE ORDERS',
      value: (stats?.pendingPOCount ?? 0).toLocaleString('en-IN'),
      sub: 'Pending or in-transit',
      icon: Receipt,
      accent: 'text-sky-300 bg-sky-400/12 ring-1 ring-sky-400/30',
      href: canViewPO ? '/purchase-orders' : '/dashboard',
    },
    {
      label: 'FOOD WASTE RATE',
      value: formatPercent(wasteRate),
      sub: `${(stats?.totalWasted ?? 0).toLocaleString('en-IN')} units wasted`,
      icon: Trash2,
      accent: 'text-red-300 bg-red-500/12 ring-1 ring-red-500/30',
      href: canViewWaste ? '/food-waste' : '/dashboard',
    },
    {
      label: 'PROCUREMENT SPEND',
      value: `\u20B9${(stats?.totalPOSpend ?? 0).toLocaleString('en-IN')}`,
      sub: 'View financial reports',
      icon: IndianRupee,
      accent: 'text-stone-200 bg-white/[0.07] ring-1 ring-white/15',
      href: canViewReports ? '/reports' : '/dashboard',
    },
  ];

  const remainingUrgentCount = Math.max(0, expiringSoon.length - 8);
  const displayName = currentUser?.name ?? 'School Staff';
  const schoolName = currentUser?.schoolName ?? 'NutriKitchen';
  const badgeText = currentUser?.badgeText ?? 'Active Session';

  return (
    <div className="mx-auto w-full min-w-0 max-w-7xl space-y-6 bg-transparent text-stone-100">
      {/* Jet Matte Obsidian Hero Banner */}
      <div className="relative overflow-hidden rounded-xl border border-white/[0.09] bg-[#0d0d0e]/82 p-6 text-stone-100 shadow-xl shadow-black/45 backdrop-blur-sm sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#5ce6a5]/55 to-transparent"
        />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-5">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#5ce6a5]/30 bg-[#5ce6a5]/10 px-3 py-1 text-[11px] font-semibold text-[#5ce6a5]">
                <Sprout className="h-3.5 w-3.5 shrink-0 text-[#5ce6a5]" aria-hidden="true" />
                <span>NutriKitchen &bull; {activeRole}</span>
              </span>

              {lastUpdated && (
                <span className="text-[11px] font-medium text-stone-400 tabular-nums">
                  Updated {lastUpdated}
                </span>
              )}
            </div>

            <h1 className="font-[family-name:var(--font-fraunces)] break-words text-[clamp(1.4rem,3vw,2.1rem)] font-bold tracking-tight text-stone-100">
              Welcome back, {displayName}
            </h1>

            <p className="flex flex-wrap items-center gap-1.5 break-words text-xs text-stone-400 sm:text-sm">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#5ce6a5]" aria-hidden="true" />
              <span>
                {schoolName} &mdash; {badgeText}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {canViewMenus && (
              <Link
                href="/menus"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#5ce6a5] px-4 py-2.5 text-xs font-bold text-[#050806] shadow-sm transition hover:bg-[#7ef0b9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5ce6a5] focus-visible:ring-offset-2 focus-visible:ring-offset-[#070707] motion-reduce:transition-none"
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2.5 text-xs font-medium text-stone-200 transition hover:border-[#5ce6a5]/45 hover:bg-[#5ce6a5]/10 hover:text-[#5ce6a5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5ce6a5] focus-visible:ring-offset-2 focus-visible:ring-offset-[#070707] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 shrink-0 ${refreshing ? 'animate-spin motion-reduce:animate-none' : ''}`}
                aria-hidden="true"
              />
              <span>{refreshing ? 'Refreshing\u2026' : 'Refresh'}</span>
            </button>

            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2.5 text-xs font-medium text-stone-200 transition hover:border-[#5ce6a5]/45 hover:bg-[#5ce6a5]/10 hover:text-[#5ce6a5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5ce6a5] focus-visible:ring-offset-2 focus-visible:ring-offset-[#070707] motion-reduce:transition-none"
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
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200 backdrop-blur-sm"
        >
          <div className="flex min-w-0 items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
            <span className="break-words">{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => loadDashboard(stats !== null)}
            disabled={loading || refreshing}
            className="shrink-0 rounded-xl border border-rose-400/35 bg-transparent px-3.5 py-1.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 disabled:opacity-60"
          >
            Retry
          </button>
        </div>
      )}

      {/* Partial Feed Warning Banner */}
      {!loadError && partialWarning && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-400/35 bg-amber-400/10 p-4 text-sm text-amber-200 backdrop-blur-sm"
        >
          <div className="flex min-w-0 items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            <span className="break-words">{partialWarning}</span>
          </div>
          <button
            type="button"
            onClick={() => loadDashboard(stats !== null)}
            disabled={loading || refreshing}
            className="shrink-0 rounded-xl border border-amber-400/35 bg-transparent px-3.5 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-400/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:opacity-60"
          >
            Retry
          </button>
        </div>
      )}

      {/* 48-Hour Expiry Rescue Alert */}
      {!loading && expiringSoon.length > 0 && (
        <div className="space-y-3 rounded-xl border border-amber-400/35 bg-amber-400/[0.08] p-5 shadow-lg shadow-black/40 backdrop-blur-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3">
              <div className="shrink-0 rounded-xl bg-amber-400/20 p-2.5 text-amber-300 ring-1 ring-amber-400/35">
                <Flame className="h-5 w-5" aria-hidden="true" />
              </div>

              <div className="min-w-0">
                <h2 className="break-words text-sm font-bold text-amber-200 sm:text-base">
                  Use Today or Tomorrow &mdash; {expiringSoon.length} Fresh Ingredient
                  {expiringSoon.length === 1 ? '' : 's'} Expiring Within 48 Hours
                </h2>

                <p className="break-words text-xs text-amber-100/80">
                  Prioritize these items in today&apos;s or tomorrow&apos;s meal prep to eliminate spoilage and food waste.
                </p>
              </div>
            </div>

            {canViewMenus && (
              <Link
                href="/menus"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-semibold text-[#110c02] shadow-sm transition hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#070707] motion-reduce:transition-none"
              >
                <Activity className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Plan Menu With These</span>
              </Link>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2 lg:grid-cols-4">
            {expiringSoon.slice(0, 8).map((item) => (
              <div
                key={item._id}
                className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-amber-400/25 bg-[#0d0d0e]/85 px-3.5 py-2.5 text-xs shadow-sm"
              >
                <div className="min-w-0">
                  <div className="break-words font-bold text-stone-100">{item.name}</div>
                  <div className="text-[11px] text-stone-400 tabular-nums">
                    Available: {item.quantity.toLocaleString('en-IN')} {item.unit}
                  </div>
                </div>

                <span
                  className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                    item.isExpired
                      ? 'bg-rose-500 text-white'
                      : 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/35'
                  }`}
                >
                  {item.expLabel}
                </span>
              </div>
            ))}
          </div>

          {(remainingUrgentCount > 0 || inventoryCapped) && canViewInventory && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-amber-200">
              <span>
                {inventoryCapped
                  ? 'Checking expiry within the first 100 inventory items.'
                  : ''}
              </span>
              <Link
                href="/inventory"
                className="ml-auto inline-flex items-center gap-1 rounded-md font-semibold text-amber-300 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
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

      {/* Translucent Obsidian KPI Grid */}
      {loading ? (
        <div
          aria-live="polite"
          className="flex items-center justify-center rounded-xl border border-white/[0.09] bg-[#0d0d0e]/82 p-12 text-sm text-stone-400 backdrop-blur-sm"
        >
          <Loader2
            className="mr-2 h-5 w-5 animate-spin text-[#5ce6a5] motion-reduce:animate-none"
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
                  className={`h-full min-w-0 rounded-xl border-white/[0.09] bg-[#0d0d0e]/82 shadow-lg shadow-black/40 backdrop-blur-sm transition-all duration-200 motion-reduce:transition-none ${
                    isNavigable
                      ? 'hover:border-[#5ce6a5]/45 hover:bg-[#111214]/90'
                      : 'cursor-default opacity-80'
                  }`}
                >
                  <CardContent className="flex min-w-0 items-start justify-between gap-3 p-5">
                    <div className="min-w-0 space-y-1">
                      <div className="break-words text-[11px] font-bold tracking-wider text-stone-400">
                        {label}
                      </div>

                      <div className="break-words text-[clamp(1.35rem,2.4vw,1.7rem)] font-bold tracking-tight tabular-nums text-stone-100">
                        {value}
                      </div>

                      <div className="flex items-center gap-1 pt-0.5 text-xs text-stone-400">
                        <span className="break-words">{sub}</span>
                        {isNavigable && (
                          <ArrowRight
                            className="h-3 w-3 shrink-0 text-[#5ce6a5]"
                            aria-hidden="true"
                          />
                        )}
                      </div>
                    </div>

                    <div className={`shrink-0 rounded-lg p-2.5 ${accent}`}>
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
                  className="block min-w-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5ce6a5] focus-visible:ring-offset-2 focus-visible:ring-offset-[#070707]"
                >
                  {cardInner}
                </Link>
              );
            })}
          </div>

          {/* Operational Health Visual Bars */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Inventory Stock Readiness */}
            <Card className="min-w-0 rounded-xl border-white/[0.09] bg-[#0d0d0e]/82 shadow-lg shadow-black/40 backdrop-blur-sm">
              <CardContent className="space-y-3 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold text-stone-100">
                    Inventory Stock Readiness
                  </span>

                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-bold whitespace-nowrap tabular-nums ${
                      !hasInventory
                        ? 'border-white/15 bg-white/[0.05] text-stone-300'
                        : stockHealthPct >= 80
                          ? 'border-[#5ce6a5]/30 bg-[#5ce6a5]/12 text-[#5ce6a5]'
                          : 'border-amber-400/35 bg-amber-400/15 text-amber-300'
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
                  className="h-2.5 w-full overflow-hidden rounded-full bg-white/[0.08]"
                >
                  <div
                    className="h-full rounded-full bg-[#5ce6a5] transition-all duration-300 motion-reduce:transition-none"
                    style={{ width: `${stockHealthPct}%` }}
                  />
                </div>

                <p className="break-words text-xs text-stone-400 tabular-nums">
                  {hasInventory
                    ? `${lowStockCount.toLocaleString('en-IN')} of ${totalIngredients.toLocaleString('en-IN')} ingredients are at or below minimum stock levels.`
                    : 'No inventory ingredients have been added yet.'}
                </p>
              </CardContent>
            </Card>

            {/* Kitchen Waste Efficiency */}
            <Card className="min-w-0 rounded-xl border-white/[0.09] bg-[#0d0d0e]/82 shadow-lg shadow-black/40 backdrop-blur-sm">
              <CardContent className="space-y-3 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold text-stone-100">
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
                  className="h-2.5 w-full overflow-hidden rounded-full bg-white/[0.08]"
                >
                  <div
                    className={`h-full rounded-full transition-all duration-300 motion-reduce:transition-none ${wasteBarClass}`}
                    style={{ width: `${wasteBarWidth}%` }}
                  />
                </div>

                <p className="break-words text-xs text-stone-400">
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