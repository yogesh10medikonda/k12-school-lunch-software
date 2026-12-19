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

  const [stats, setStats] = React.useState<DashboardSummary | null>(null);
  const [expiringSoon, setExpiringSoon] = React.useState<ExpiringIngredient[]>([]);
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
      .then(([repResult, invResult, stuResult, menuResult, poResult, wasteResult]) => {
        if (!active) return;

        const now = new Date();
        const twoDaysOut = new Date(now.getTime() + 48 * 60 * 60 * 1000);
        const sevenDaysOut = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

        const invList =
          invResult.status === 'fulfilled' && Array.isArray(invResult.value.data)
            ? invResult.value.data
            : [];

        const urgent = invList
          .filter((item) => item.expiryDate && new Date(item.expiryDate) <= twoDaysOut)
          .sort((a, b) => new Date(a.expiryDate!).getTime() - new Date(b.expiryDate!).getTime());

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

        const fallbackExpiring7d = invList.filter(
          (i) => i.expiryDate && new Date(i.expiryDate) <= sevenDaysOut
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
      })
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
      value: hasPermission('view_students') ? stats?.totalStudents ?? 0 : 'Restricted',
      sub: hasPermission('view_students')
        ? `${stats?.allergyStudents ?? 0} with allergy safeguards`
        : 'Admin access only',
      icon: Users,
      accent:
        'text-emerald-700 bg-gradient-to-br from-emerald-50 to-teal-100/80 ring-1 ring-emerald-200/70',
      href: hasPermission('view_students') ? '/students' : '/dashboard',
    },
    {
      label: 'INVENTORY ITEMS',
      value: stats?.totalIngredients ?? 0,
      sub: 'Fresh kitchen stock',
      icon: Package,
      accent:
        'text-teal-700 bg-gradient-to-br from-teal-50 to-emerald-100/80 ring-1 ring-teal-200/70',
      href: hasPermission('view_inventory') ? '/inventory' : '/dashboard',
    },
    {
      label: 'LOW STOCK ALERTS',
      value: stats?.lowStockCount ?? 0,
      sub: 'Needs reorder soon',
      icon: AlertTriangle,
      accent:
        'text-amber-700 bg-gradient-to-br from-amber-50 to-orange-100/70 ring-1 ring-amber-200/70',
      href: hasPermission('view_purchase_orders') ? '/purchase-orders' : '/inventory',
    },
    {
      label: 'EXPIRING IN 7 DAYS',
      value: stats?.expiringCount ?? 0,
      sub: 'Prioritize in menus',
      icon: Clock,
      accent:
        'text-rose-700 bg-gradient-to-br from-rose-50 to-pink-100/70 ring-1 ring-rose-200/70',
      href: hasPermission('view_inventory') ? '/inventory' : '/dashboard',
    },
    {
      label: 'PLANNED MENUS',
      value: stats?.totalMenus ?? 0,
      sub: `${(stats?.totalServingsPlanned ?? 0).toLocaleString('en-IN')} servings scheduled`,
      icon: UtensilsCrossed,
      accent:
        'text-emerald-700 bg-gradient-to-br from-emerald-50 to-green-100/80 ring-1 ring-emerald-200/70',
      href: hasPermission('view_menus') ? '/menus' : '/dashboard',
    },
    {
      label: 'OPEN PURCHASE ORDERS',
      value: stats?.pendingPOCount ?? 0,
      sub: 'Pending or in-transit',
      icon: Receipt,
      accent:
        'text-sky-700 bg-gradient-to-br from-sky-50 to-cyan-100/70 ring-1 ring-sky-200/70',
      href: hasPermission('view_purchase_orders') ? '/purchase-orders' : '/dashboard',
    },
    {
      label: 'FOOD WASTE RATE',
      value: `${stats?.overallWasteRate ?? 0}%`,
      sub: `${stats?.totalWasted ?? 0} units wasted`,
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

  const stockHealthPct =
    stats && stats.totalIngredients > 0
      ? Math.max(
          0,
          Math.round(
            ((stats.totalIngredients - stats.lowStockCount) / stats.totalIngredients) * 100
          )
        )
      : 100;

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
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
              >
                <UtensilsCrossed className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Open Menu Calendar
              </Link>
            )}

            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-medium text-white backdrop-blur-sm transition hover:bg-white/20"
            >
              Switch Staff Role
            </Link>
          </div>
        </div>
      </div>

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
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-amber-700"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Plan Menu With These
              </Link>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2 lg:grid-cols-4">
            {expiringSoon.slice(0, 8).map((item) => {
              const expDate = item.expiryDate
                ? new Date(item.expiryDate).toISOString().slice(0, 10)
                : 'Soon';

              return (
                <div
                  key={item._id}
                  className="flex min-w-0 items-center justify-between gap-2 rounded-2xl border border-amber-200/90 bg-white/95 px-3.5 py-2.5 text-xs shadow-sm"
                >
                  <div className="min-w-0">
                    <div className="truncate font-bold text-slate-900">{item.name}</div>
                    <div className="text-[11px] text-slate-500">
                      Available: {item.quantity} {item.unit}
                    </div>
                  </div>

                  <span className="shrink-0 whitespace-nowrap rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-semibold text-rose-800">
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
        <div className="flex items-center justify-center rounded-3xl border border-slate-200/80 bg-white/80 p-12 text-sm text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-700" aria-hidden="true" />
          Loading live operational metrics...
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map(({ label, value, sub, icon: Icon, accent, href }) => (
              <Link key={label} href={href} className="block min-w-0">
                <Card className="h-full rounded-3xl border-slate-200/90 bg-white/90 shadow-sm backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-500 hover:bg-white hover:shadow-lg">
                  <CardContent className="flex items-start justify-between gap-3 p-5">
                    <div className="min-w-0 space-y-1">
                      <div className="break-words text-[11px] font-bold tracking-wider text-slate-500">
                        {label}
                      </div>

                      <div className="break-words text-[clamp(1.35rem,2.4vw,1.7rem)] font-extrabold tracking-tight text-slate-900">
                        {value}
                      </div>

                      <div className="flex items-center gap-1 pt-0.5 text-xs text-slate-500">
                        <span className="truncate">{sub}</span>
                        <ArrowRight className="h-3 w-3 shrink-0 text-emerald-600" aria-hidden="true" />
                      </div>
                    </div>

                    <div className={`shrink-0 rounded-2xl p-2.5 ${accent}`}>
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>

          {/* Botanical Operational Health Visual Bars */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Inventory Stock Readiness */}
            <Card className="rounded-3xl border-slate-200/90 bg-white/90 shadow-sm backdrop-blur-md">
              <CardContent className="space-y-3 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900">
                    Inventory Stock Readiness
                  </span>

                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold whitespace-nowrap text-emerald-700">
                    {stockHealthPct}% Healthy
                  </span>
                </div>

                <div className="h-2.5 w-full overflow-hidden rounded-full bg-emerald-950/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-400 transition-all"
                    style={{ width: `${stockHealthPct}%` }}
                  />
                </div>

                <p className="text-xs text-slate-500">
                  {stats?.lowStockCount ?? 0} of {stats?.totalIngredients ?? 0} ingredients are at or below minimum stock levels.
                </p>
              </CardContent>
            </Card>

            {/* Kitchen Waste Efficiency */}
            <Card className="rounded-3xl border-slate-200/90 bg-white/90 shadow-sm backdrop-blur-md">
              <CardContent className="space-y-3 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900">
                    Kitchen Waste Efficiency
                  </span>

                  <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-bold whitespace-nowrap text-slate-700">
                    {stats?.overallWasteRate ?? 0}% Waste Rate
                  </span>
                </div>

                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-500 to-rose-500 transition-all"
                    style={{
                      width: `${Math.min(100, stats?.overallWasteRate ?? 0)}%`,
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
