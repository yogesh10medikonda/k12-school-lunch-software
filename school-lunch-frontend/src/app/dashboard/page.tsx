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

export default function DashboardPage() {
  const { activeRole, currentUser, hasPermission } = useRole();

  const [stats, setStats] =
    React.useState<DashboardSummary | null>(null);

  const [expiringSoon, setExpiringSoon] =
    React.useState<ExpiringIngredient[]>([]);

  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let active = true;

    Promise.allSettled([
      apiClient<{ summary?: DashboardSummary } & Partial<DashboardSummary>>(
        '/reports/summary?period=yearly'
      ),
      apiClient<ExpiringIngredient[]>('/inventory?limit=100'),
      apiClient<StudentItem[]>('/students?limit=100'),
      apiClient<MenuItem[]>('/menus?limit=100'),
      apiClient<PurchaseOrderItem[]>('/purchase-orders?limit=100'),
      apiClient<FoodWasteItem[]>('/food-waste?limit=100'),
    ])
      .then(
        ([
          repResult,
          invResult,
          stuResult,
          menuResult,
          poResult,
          wasteResult,
        ]) => {
          if (!active) return;

          const now = new Date();
          const twoDaysOut = new Date(
            now.getTime() + 48 * 60 * 60 * 1000
          );
          const sevenDaysOut = new Date(
            now.getTime() + 7 * 24 * 60 * 60 * 1000
          );

          const invList =
            invResult.status === 'fulfilled' &&
            Array.isArray(invResult.value.data)
              ? invResult.value.data
              : [];

          const urgent = invList
            .filter(
              (item) =>
                item.expiryDate &&
                new Date(item.expiryDate) <= twoDaysOut
            )
            .sort(
              (a, b) =>
                new Date(a.expiryDate!).getTime() -
                new Date(b.expiryDate!).getTime()
            );

          setExpiringSoon(urgent);

          const rawSummary =
            repResult.status === 'fulfilled'
              ? repResult.value.data?.summary ??
                (typeof repResult.value.data?.totalStudents === 'number'
                  ? (repResult.value.data as DashboardSummary)
                  : null)
              : null;

          const stuList =
            stuResult.status === 'fulfilled' &&
            Array.isArray(stuResult.value.data)
              ? stuResult.value.data
              : [];
          const totalStudentsFromMeta =
            stuResult.status === 'fulfilled' &&
            typeof (stuResult.value as { meta?: { total?: number } }).meta
              ?.total === 'number'
              ? (stuResult.value as { meta?: { total?: number } }).meta!
                  .total!
              : stuList.length;

          const menuList =
            menuResult.status === 'fulfilled' &&
            Array.isArray(menuResult.value.data)
              ? menuResult.value.data
              : [];

          const poList =
            poResult.status === 'fulfilled' &&
            Array.isArray(poResult.value.data)
              ? poResult.value.data
              : [];

          const wasteList =
            wasteResult.status === 'fulfilled' &&
            Array.isArray(wasteResult.value.data)
              ? wasteResult.value.data
              : [];

          const fallbackAllergyCount = stuList.filter(
            (s) =>
              (s.allergy && s.allergy.toLowerCase() !== 'none') ||
              (Array.isArray(s.allergies) && s.allergies.length > 0)
          ).length;

          const fallbackLowStock = invList.filter(
            (i) =>
              typeof i.minQuantity === 'number' &&
              i.quantity <= i.minQuantity
          ).length;

          const fallbackExpiring7d = invList.filter(
            (i) =>
              i.expiryDate && new Date(i.expiryDate) <= sevenDaysOut
          ).length;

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
            totalStudents:
              rawSummary?.totalStudents || totalStudentsFromMeta,
            allergyStudents:
              rawSummary?.allergyStudents || fallbackAllergyCount,
            totalIngredients:
              rawSummary?.totalIngredients || invList.length,
            lowStockCount:
              rawSummary?.lowStockCount ?? fallbackLowStock,
            expiringCount:
              rawSummary?.expiringCount ?? fallbackExpiring7d,
            totalMenus: rawSummary?.totalMenus || menuList.length,
            totalServingsPlanned:
              rawSummary?.totalServingsPlanned || fallbackServings,
            totalWasted: rawSummary?.totalWasted ?? fallbackWasted,
            overallWasteRate:
              rawSummary?.overallWasteRate ?? fallbackWasteRate,
            pendingPOCount:
              rawSummary?.pendingPOCount ?? fallbackPendingPO,
            totalPOSpend: rawSummary?.totalPOSpend || fallbackPOSpend,
          });
        }
      )
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const cards = [
    {
      label: 'REGISTERED STUDENTS',
      emoji: '🥗',
      value: hasPermission('view_students')
        ? stats?.totalStudents ?? 0
        : 'Restricted',
      sub: hasPermission('view_students')
        ? `${stats?.allergyStudents ?? 0} with allergy safeguards`
        : 'Admin access only',
      icon: Users,
      accent:
        'text-emerald-700 bg-gradient-to-br from-emerald-50 to-teal-100/80 ring-1 ring-emerald-200/70',
      href: hasPermission('view_students')
        ? '/students'
        : '/dashboard',
    },
    {
      label: 'INVENTORY ITEMS',
      emoji: '🌿',
      value: stats?.totalIngredients ?? 0,
      sub: 'Fresh kitchen stock',
      icon: Package,
      accent:
        'text-teal-700 bg-gradient-to-br from-teal-50 to-emerald-100/80 ring-1 ring-teal-200/70',
      href: hasPermission('view_inventory')
        ? '/inventory'
        : '/dashboard',
    },
    {
      label: 'LOW STOCK ALERTS',
      emoji: '⚠️',
      value: stats?.lowStockCount ?? 0,
      sub: 'Needs reorder soon',
      icon: AlertTriangle,
      accent:
        'text-amber-700 bg-gradient-to-br from-amber-50 to-orange-100/70 ring-1 ring-amber-200/70',
      href: hasPermission('view_purchase_orders')
        ? '/purchase-orders'
        : '/inventory',
    },
    {
      label: 'EXPIRING IN 7 DAYS',
      emoji: '⏰',
      value: stats?.expiringCount ?? 0,
      sub: 'Prioritize in menus',
      icon: Clock,
      accent:
        'text-rose-700 bg-gradient-to-br from-rose-50 to-pink-100/70 ring-1 ring-rose-200/70',
      href: hasPermission('view_inventory')
        ? '/inventory'
        : '/dashboard',
    },
    {
      label: 'PLANNED MENUS',
      emoji: '🍱',
      value: stats?.totalMenus ?? 0,
      sub: `${(
        stats?.totalServingsPlanned ?? 0
      ).toLocaleString('en-IN')} servings scheduled`,
      icon: UtensilsCrossed,
      accent:
        'text-emerald-700 bg-gradient-to-br from-emerald-50 to-green-100/80 ring-1 ring-emerald-200/70',
      href: hasPermission('view_menus')
        ? '/menus'
        : '/dashboard',
    },
    {
      label: 'OPEN PURCHASE ORDERS',
      emoji: '📦',
      value: stats?.pendingPOCount ?? 0,
      sub: 'Pending or in-transit',
      icon: Receipt,
      accent:
        'text-sky-700 bg-gradient-to-br from-sky-50 to-cyan-100/70 ring-1 ring-sky-200/70',
      href: hasPermission('view_purchase_orders')
        ? '/purchase-orders'
        : '/dashboard',
    },
    {
      label: 'FOOD WASTE RATE',
      emoji: '♻️',
      value: `${stats?.overallWasteRate ?? 0}%`,
      sub: `${stats?.totalWasted ?? 0} units wasted`,
      icon: Trash2,
      accent:
        'text-red-700 bg-gradient-to-br from-red-50 to-rose-100/70 ring-1 ring-red-200/70',
      href: hasPermission('view_food_waste')
        ? '/food-waste'
        : '/dashboard',
    },
    {
      label: 'PROCUREMENT SPEND',
      emoji: '💳',
      value: `₹${(
        stats?.totalPOSpend ?? 0
      ).toLocaleString('en-IN')}`,
      sub: 'View financial reports',
      icon: IndianRupee,
      accent:
        'text-indigo-700 bg-gradient-to-br from-indigo-50 to-violet-100/70 ring-1 ring-indigo-200/70',
      href: hasPermission('view_reports')
        ? '/reports'
        : '/dashboard',
    },
  ];

  const stockHealthPct =
    stats && stats.totalIngredients > 0
      ? Math.max(
          0,
          Math.round(
            ((stats.totalIngredients - stats.lowStockCount) /
              stats.totalIngredients) *
              100
          )
        )
      : 100;

  return (
    <div className="space-y-6">

      {/* Emerald Botanical Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#062c22] via-[#0a3f30] to-[#0f5240] text-white p-6 sm:p-8 shadow-lg border border-emerald-700/40 flex flex-col md:flex-row md:items-center justify-between gap-5">

        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -top-10 text-emerald-300/10 rotate-12"
        >
          <Leaf className="w-52 h-52" strokeWidth={1.2} />
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-44 -bottom-10 text-teal-200/10 -rotate-12 hidden sm:block"
        >
          <Salad className="w-36 h-36" strokeWidth={1.2} />
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-24 top-3 text-emerald-200/10 rotate-6 hidden lg:block"
        >
          <Apple className="w-20 h-20" strokeWidth={1.3} />
        </div>

        <div className="relative z-10 space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-400/15 border border-emerald-300/25 text-emerald-200 text-xs font-semibold backdrop-blur-xs">
            <Sprout className="w-3.5 h-3.5 text-emerald-300" />
            <span>
              🌿 Emerald Botanical Kitchen • {activeRole}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Welcome back, {currentUser.name}
          </h1>

          <p className="text-xs sm:text-sm text-emerald-100/85 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>
              {currentUser.schoolName} — {currentUser.badgeText}
            </span>
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2.5">
          {hasPermission('view_menus') && (
            <Link
              href="/menus"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs px-4 py-2.5 transition shadow-sm"
            >
              <UtensilsCrossed className="w-3.5 h-3.5" />
              🥗 Open Menu Calendar
            </Link>
          )}

          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white font-medium text-xs px-4 py-2.5 transition backdrop-blur-xs"
          >
            Switch Staff Role
          </Link>
        </div>
      </div>

      {/* 48-Hour Expiry Rescue Alert */}
      {!loading && expiringSoon.length > 0 && (
        <div className="rounded-2xl border border-amber-300/80 bg-gradient-to-r from-amber-50/95 via-orange-50/85 to-amber-50/95 backdrop-blur-md p-5 shadow-sm space-y-3">

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-xs shrink-0">
                <Flame className="w-5 h-5" />
              </div>

              <div>
                <h2 className="font-bold text-sm sm:text-base text-amber-950">
                  ⏰ Use Today or Tomorrow — {expiringSoon.length} Fresh Ingredient
                  {expiringSoon.length === 1 ? '' : 's'} Expiring Within 48 Hours
                </h2>

                <p className="text-xs text-amber-800">
                  Prioritize these items in today’s or tomorrow’s meal prep to eliminate spoilage and food waste.
                </p>
              </div>
            </div>

            {hasPermission('view_menus') && (
              <Link
                href="/menus"
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs px-4 py-2 shrink-0 shadow-xs transition"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Plan Menu With These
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
                  className="rounded-xl bg-white/95 border border-amber-200/90 px-3.5 py-2.5 flex items-center justify-between text-xs shadow-2xs"
                >
                  <div>
                    <div className="font-bold text-slate-900">
                      🥬 {item.name}
                    </div>

                    <div className="text-[11px] text-slate-500">
                      Available: {item.quantity} {item.unit}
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

      {/* Frosted-Glass KPI Grid */}
      {loading ? (
        <div className="p-12 flex items-center justify-center text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin mr-2 text-emerald-700" />
          Loading live operational metrics...
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {cards.map(
              ({ label, emoji, value, sub, icon: Icon, accent, href }) => (
                <Link key={label} href={href}>
                  <Card className="bg-white/85 backdrop-blur-md border-emerald-900/10 hover:border-emerald-500 hover:bg-white hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 h-full">
                    <CardContent className="p-5 flex items-start justify-between">
                      <div className="space-y-1">
                        <div className="text-[11px] font-bold tracking-wider text-slate-500 flex items-center gap-1">
                          <span>{emoji}</span>
                          <span>{label}</span>
                        </div>

                        <div className="text-2xl font-bold text-slate-900">
                          {value}
                        </div>

                        <div className="text-xs text-slate-500 flex items-center gap-1 pt-0.5">
                          <span>{sub}</span>
                          <ArrowRight className="w-3 h-3 text-emerald-600" />
                        </div>
                      </div>

                      <div className={`p-2.5 rounded-xl ${accent}`}>
                        <Icon className="w-5 h-5" />
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              )
            )}
          </div>

          {/* Botanical Operational Health Visual Bars */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

            {/* Inventory Stock Readiness */}
            <Card className="bg-white/85 backdrop-blur-md border-emerald-900/10 shadow-xs">
              <CardContent className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <span>🌿</span>
                    Inventory Stock Readiness
                  </span>

                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {stockHealthPct}% Healthy
                  </span>
                </div>

                <div className="w-full h-2.5 rounded-full bg-emerald-950/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-400 rounded-full transition-all"
                    style={{ width: `${stockHealthPct}%` }}
                  />
                </div>

                <p className="text-xs text-slate-500">
                  {stats?.lowStockCount ?? 0} of {stats?.totalIngredients ?? 0} ingredients are at or below minimum stock levels.
                </p>
              </CardContent>
            </Card>

            {/* Kitchen Waste Efficiency */}
            <Card className="bg-white/85 backdrop-blur-md border-emerald-900/10 shadow-xs">
              <CardContent className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <span>🥗</span>
                    Kitchen Waste Efficiency
                  </span>

                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                    {stats?.overallWasteRate ?? 0}% Waste Rate
                  </span>
                </div>

                <div className="w-full h-2.5 rounded-full bg-slate-200/80 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-rose-500 rounded-full transition-all"
                    style={{
                      width: `${Math.min(
                        100,
                        stats?.overallWasteRate ?? 0
                      )}%`,
                    }}
                  />
                </div>

                <p className="text-xs text-slate-500">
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
