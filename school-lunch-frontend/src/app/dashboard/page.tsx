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
} from 'lucide-react';
import { apiClient } from '@/lib/api/client';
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

export default function DashboardPage() {
  const [stats, setStats] = React.useState<DashboardSummary | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let active = true;
    apiClient<{ summary: DashboardSummary }>('/reports/summary?period=yearly')
      .then((res) => {
        if (active && res.data?.summary) {
          setStats(res.data.summary);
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
      label: 'STUDENTS',
      value: stats?.totalStudents ?? 0,
      sub: `${stats?.allergyStudents ?? 0} with allergies`,
      icon: Users,
      accent: 'text-emerald-700',
      href: '/students',
    },
    {
      label: 'INGREDIENTS',
      value: stats?.totalIngredients ?? 0,
      sub: 'Active stock items',
      icon: Package,
      accent: 'text-emerald-700',
      href: '/inventory',
    },
    {
      label: 'LOW STOCK',
      value: stats?.lowStockCount ?? 0,
      sub: 'Needs reorder',
      icon: AlertTriangle,
      accent: 'text-amber-600',
      href: '/purchase-orders',
    },
    {
      label: 'EXPIRING WITHIN 7 DAYS',
      value: stats?.expiringCount ?? 0,
      sub: 'Check batch dates',
      icon: Clock,
      accent: 'text-emerald-700',
      href: '/inventory',
    },
    {
      label: 'PLANNED MENUS',
      value: stats?.totalMenus ?? 0,
      sub: `${(stats?.totalServingsPlanned ?? 0).toLocaleString('en-IN')} total servings`,
      icon: UtensilsCrossed,
      accent: 'text-emerald-700',
      href: '/menus',
    },
    {
      label: 'OPEN PURCHASE ORDERS',
      value: stats?.pendingPOCount ?? 0,
      sub: 'Pending or ordered',
      icon: Receipt,
      accent: 'text-blue-600',
      href: '/purchase-orders',
    },
    {
      label: 'FOOD WASTE RATE',
      value: `${stats?.overallWasteRate ?? 0}%`,
      sub: `${stats?.totalWasted ?? 0} units wasted`,
      icon: Trash2,
      accent: 'text-red-600',
      href: '/food-waste',
    },
    {
      label: 'PROCUREMENT SPEND',
      value: `₹${(stats?.totalPOSpend ?? 0).toLocaleString('en-IN')}`,
      sub: 'View full reports',
      icon: IndianRupee,
      accent: 'text-emerald-700',
      href: '/reports',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">Dashboard</h1>
        <p className="text-xs sm:text-sm text-slate-500">
          Live operational figures across students, menus, inventory, purchase orders, and food waste.
        </p>
      </div>

      {loading ? (
        <div className="p-12 flex items-center justify-center text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin mr-2 text-emerald-700" />
          Loading live metrics...
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {cards.map(({ label, value, sub, icon: Icon, accent, href }) => (
            <Link key={label} href={href}>
              <Card className="hover:border-emerald-500 transition h-full">
                <CardContent className="p-5 flex items-start justify-between">
                  <div className="space-y-1">
                    <div className="text-xs font-semibold tracking-wider text-slate-500">
                      {label}
                    </div>
                    <div className="text-2xl font-bold text-slate-900">{value}</div>
                    <div className="text-xs text-slate-500 flex items-center gap-1 pt-0.5">
                      <span>{sub}</span>
                      <ArrowRight className="w-3 h-3 text-slate-400" />
                    </div>
                  </div>
                  <div className={`p-2.5 rounded-lg bg-slate-50 ${accent}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
