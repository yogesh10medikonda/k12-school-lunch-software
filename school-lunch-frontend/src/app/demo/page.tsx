'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Leaf,
  Package,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Trash2,
  Users,
  Utensils,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils/cn';

type DemoTab =
  | 'overview'
  | 'students'
  | 'inventory'
  | 'menus'
  | 'orders'
  | 'waste';

type Student = {
  id: string;
  name: string;
  grade: string;
  mealPlan: 'Lunch only' | 'Breakfast & Lunch';
  allergy: string | null;
  safeguardNote: string;
};

type InventoryItem = {
  id: string;
  name: string;
  category: string;
  quantity: number;
  minStock: number;
  unit: string;
  unitCost: number;
  daysUntilExpiry: number;
  plannedForMenu?: boolean;
  reordered?: boolean;
};

type MenuDay = {
  id: string;
  day: string;
  breakfast: string;
  breakfastServings: number;
  lunch: string;
  lunchServings: number;
  usesExpiring: string[];
  allergenNote: string;
};

type PurchaseOrder = {
  id: string;
  vendor: string;
  itemsSummary: string;
  amount: number;
  status: 'Pending' | 'In Transit' | 'Received';
  eta: string;
};

type WasteEntry = {
  id: string;
  day: string;
  meal: string;
  prepared: number;
  wasted: number;
  reason: 'Over-production' | 'Leftover tray' | 'Plate waste';
  estCost: number;
};

const INITIAL_STUDENTS: Student[] = [
  {
    id: 'STU-101',
    name: 'Aarav Sharma',
    grade: 'Grade 4',
    mealPlan: 'Breakfast & Lunch',
    allergy: 'Peanut',
    safeguardNote: 'Strict peanut-free prep counter & separate ladle.',
  },
  {
    id: 'STU-102',
    name: 'Ananya Reddy',
    grade: 'Grade 6',
    mealPlan: 'Lunch only',
    allergy: 'Dairy / Lactose',
    safeguardNote: 'Serve dal/tamarind rice instead of curd or paneer.',
  },
  {
    id: 'STU-103',
    name: 'Kabir Verma',
    grade: 'Grade 3',
    mealPlan: 'Breakfast & Lunch',
    allergy: 'Gluten',
    safeguardNote: 'Swap wheat phulka/toast with rice pongal or idli.',
  },
  {
    id: 'STU-104',
    name: 'Diya Nair',
    grade: 'Grade 8',
    mealPlan: 'Breakfast & Lunch',
    allergy: null,
    safeguardNote: 'Standard balanced school meal plan.',
  },
  {
    id: 'STU-105',
    name: 'Rohan Kulkarni',
    grade: 'Grade 5',
    mealPlan: 'Lunch only',
    allergy: null,
    safeguardNote: 'Standard balanced school meal plan.',
  },
  {
    id: 'STU-106',
    name: 'Meera Iyer',
    grade: 'Grade 7',
    mealPlan: 'Breakfast & Lunch',
    allergy: null,
    safeguardNote: 'Vegetarian preference noted.',
  },
  {
    id: 'STU-107',
    name: 'Vikram Patel',
    grade: 'Grade 9',
    mealPlan: 'Lunch only',
    allergy: null,
    safeguardNote: 'Standard balanced school meal plan.',
  },
  {
    id: 'STU-108',
    name: 'Sana Fatima',
    grade: 'Grade 10',
    mealPlan: 'Breakfast & Lunch',
    allergy: null,
    safeguardNote: 'Standard balanced school meal plan.',
  },
];

const INITIAL_INVENTORY: InventoryItem[] = [
  {
    id: 'INV-01',
    name: 'Eggs (Fresh)',
    category: 'Protein',
    quantity: 120,
    minStock: 90,
    unit: 'piece',
    unitCost: 7,
    daysUntilExpiry: 0,
  },
  {
    id: 'INV-02',
    name: 'Milk (Toned)',
    category: 'Dairy',
    quantity: 18,
    minStock: 15,
    unit: 'L',
    unitCost: 56,
    daysUntilExpiry: 1,
  },
  {
    id: 'INV-03',
    name: 'Spinach (Palak)',
    category: 'Produce',
    quantity: 4,
    minStock: 6,
    unit: 'kg',
    unitCost: 45,
    daysUntilExpiry: 2,
  },
  {
    id: 'INV-04',
    name: 'Bananas (Robusta)',
    category: 'Fruit',
    quantity: 14,
    minStock: 10,
    unit: 'kg',
    unitCost: 50,
    daysUntilExpiry: 3,
  },
  {
    id: 'INV-05',
    name: 'Paneer (Fresh)',
    category: 'Dairy',
    quantity: 5,
    minStock: 4,
    unit: 'kg',
    unitCost: 340,
    daysUntilExpiry: 4,
  },
  {
    id: 'INV-06',
    name: 'Tomatoes',
    category: 'Produce',
    quantity: 9,
    minStock: 8,
    unit: 'kg',
    unitCost: 40,
    daysUntilExpiry: 5,
  },
  {
    id: 'INV-07',
    name: 'Toor Dal',
    category: 'Pulses',
    quantity: 6,
    minStock: 12,
    unit: 'kg',
    unitCost: 145,
    daysUntilExpiry: 120,
  },
  {
    id: 'INV-08',
    name: 'Sona Masoori Rice',
    category: 'Grains',
    quantity: 18,
    minStock: 25,
    unit: 'kg',
    unitCost: 62,
    daysUntilExpiry: 150,
  },
  {
    id: 'INV-09',
    name: 'Whole Wheat Atta',
    category: 'Grains',
    quantity: 35,
    minStock: 20,
    unit: 'kg',
    unitCost: 48,
    daysUntilExpiry: 90,
  },
  {
    id: 'INV-10',
    name: 'Cooking Oil (Sunflower)',
    category: 'Pantry',
    quantity: 22,
    minStock: 12,
    unit: 'L',
    unitCost: 135,
    daysUntilExpiry: 180,
  },
];

const INITIAL_MENUS: MenuDay[] = [
  {
    id: 'MENU-MON',
    day: 'Monday',
    breakfast: 'Ragi Idli & Sambar',
    breakfastServings: 180,
    lunch: 'Egg Fried Rice & Curd',
    lunchServings: 320,
    usesExpiring: ['Eggs (Fresh)'],
    allergenNote: 'Dairy-free alt: Tamarind Rice for lactose-intolerant students.',
  },
  {
    id: 'MENU-TUE',
    day: 'Tuesday',
    breakfast: 'Milk Poha & Bananas',
    breakfastServings: 190,
    lunch: 'Palak Paneer & Phulka',
    lunchServings: 310,
    usesExpiring: ['Milk (Toned)', 'Spinach (Palak)', 'Bananas (Robusta)'],
    allergenNote: 'Dairy & Gluten alt: Plain Dal Khichdi tray prepared.',
  },
  {
    id: 'MENU-WED',
    day: 'Wednesday',
    breakfast: 'Rava Upma & Chutney',
    breakfastServings: 175,
    lunch: 'Dal Tadka, Rice & Veg Salad',
    lunchServings: 340,
    usesExpiring: ['Tomatoes'],
    allergenNote: 'Peanut-free chutney served (roasted chana dal base).',
  },
  {
    id: 'MENU-THU',
    day: 'Thursday',
    breakfast: 'Boiled Eggs & Toast',
    breakfastServings: 185,
    lunch: 'Vegetable Pulao & Raita',
    lunchServings: 330,
    usesExpiring: ['Eggs (Fresh)'],
    allergenNote: 'Gluten-free alt: Rice Pongal for breakfast.',
  },
  {
    id: 'MENU-FRI',
    day: 'Friday',
    breakfast: 'Oats Porridge & Fruit',
    breakfastServings: 165,
    lunch: 'Chole, Jeera Rice & Banana',
    lunchServings: 325,
    usesExpiring: ['Bananas (Robusta)'],
    allergenNote: 'All allergen safeguards cleared for this menu.',
  },
];

const INITIAL_ORDERS: PurchaseOrder[] = [
  {
    id: 'PO-DEMO-104',
    vendor: 'Sri Sai Agro Supplies',
    itemsSummary: 'Toor Dal (25 kg), Sona Masoori Rice (50 kg)',
    amount: 6725,
    status: 'Pending',
    eta: 'In 2 days',
  },
  {
    id: 'PO-DEMO-105',
    vendor: 'FreshLeaf Farms',
    itemsSummary: 'Spinach (10 kg), Tomatoes (15 kg), Milk (20 L)',
    amount: 2170,
    status: 'In Transit',
    eta: 'Tomorrow',
  },
];

const INITIAL_WASTE: WasteEntry[] = [
  {
    id: 'W-01',
    day: 'Monday',
    meal: 'Egg Fried Rice (Lunch)',
    prepared: 320,
    wasted: 14,
    reason: 'Over-production',
    estCost: 560,
  },
  {
    id: 'W-02',
    day: 'Tuesday',
    meal: 'Milk Poha (Breakfast)',
    prepared: 190,
    wasted: 4,
    reason: 'Leftover tray',
    estCost: 28,
  },
  {
    id: 'W-03',
    day: 'Wednesday',
    meal: 'Palak Paneer (Lunch)',
    prepared: 310,
    wasted: 11,
    reason: 'Plate waste',
    estCost: 495,
  },
];

const TAB_EXPLAINERS: Record<DemoTab, string> = {
  overview:
    'Get an instant morning snapshot of student allergy counts, ingredients expiring soon, stock readiness, and food waste efficiency.',
  students:
    'Keep allergy safeguards visible to kitchen staff before prep starts so high-risk students always get safe meal alternatives.',
  inventory:
    'Flag stock expiring within 48 hours and low-stock staples early. Try clicking "Plan in Menu" or "Mark Reordered" below.',
  menus:
    'Build weekly breakfast and lunch schedules that automatically prioritize near-expiry stock while highlighting allergen swaps.',
  orders:
    'Track open supplier orders and school procurement spend in ₹. Click "Mark Received" to see live KPIs update.',
  waste:
    'Log leftover trays and plate waste in seconds to measure waste rate against your 5% school target.',
};

function expiryBadge(days: number): { label: string; className: string } {
  if (days <= 0) {
    return {
      label: 'Expires today',
      className: 'bg-rose-50 text-rose-800 ring-1 ring-rose-200',
    };
  }
  if (days === 1) {
    return {
      label: 'Expires tomorrow',
      className: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
    };
  }
  if (days <= 7) {
    return {
      label: `In ${days} days`,
      className: 'bg-sky-50 text-sky-800 ring-1 ring-sky-200',
    };
  }
  return {
    label: `${days}d shelf life`,
    className: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
  };
}

export default function InteractiveDemoPage() {
  const [activeTab, setActiveTab] = React.useState<DemoTab>('overview');
  const [students] = React.useState<Student[]>(() =>
    INITIAL_STUDENTS.map((s) => ({ ...s }))
  );
  const [inventory, setInventory] = React.useState<InventoryItem[]>(() =>
    INITIAL_INVENTORY.map((i) => ({ ...i }))
  );
  const [menus] = React.useState<MenuDay[]>(() =>
    INITIAL_MENUS.map((m) => ({ ...m, usesExpiring: [...m.usesExpiring] }))
  );
  const [orders, setOrders] = React.useState<PurchaseOrder[]>(() =>
    INITIAL_ORDERS.map((o) => ({ ...o }))
  );
  const [wasteLog, setWasteLog] = React.useState<WasteEntry[]>(() =>
    INITIAL_WASTE.map((w) => ({ ...w }))
  );

  // Filters
  const [studentSearch, setStudentSearch] = React.useState('');
  const [allergyOnly, setAllergyOnly] = React.useState(false);
  const [inventoryFilter, setInventoryFilter] = React.useState<
    'all' | 'expiring48' | 'low'
  >('all');

  // Quick waste logger
  const [wasteForm, setWasteForm] = React.useState({
    day: 'Thursday',
    meal: '',
    prepared: '200',
    wasted: '6',
    reason: 'Leftover tray' as WasteEntry['reason'],
  });
  const [wasteError, setWasteError] = React.useState('');

  const handleResetDemo = () => {
    setInventory(INITIAL_INVENTORY.map((i) => ({ ...i })));
    setOrders(INITIAL_ORDERS.map((o) => ({ ...o })));
    setWasteLog(INITIAL_WASTE.map((w) => ({ ...w })));
    setStudentSearch('');
    setAllergyOnly(false);
    setInventoryFilter('all');
    setWasteError('');
    setActiveTab('overview');
  };

  // Derived KPIs (always mathematically consistent)
  const allergyCount = students.filter((s) => Boolean(s.allergy)).length;
  const expiring48Items = inventory.filter((i) => i.daysUntilExpiry <= 1);
  const expiring7Items = inventory.filter((i) => i.daysUntilExpiry <= 7);
  const lowStockItems = inventory.filter((i) => i.quantity <= i.minStock);
  const healthyStockPct = Math.round(
    ((inventory.length - lowStockItems.length) / Math.max(inventory.length, 1)) * 100
  );
  const totalServings = menus.reduce(
    (sum, m) => sum + m.breakfastServings + m.lunchServings,
    0
  );
  const openOrdersCount = orders.filter((o) => o.status !== 'Received').length;
  const procurementSpend = orders.reduce((sum, o) => sum + o.amount, 0);
  const totalPrepared = wasteLog.reduce((sum, w) => sum + w.prepared, 0);
  const totalWasted = wasteLog.reduce((sum, w) => sum + w.wasted, 0);
  const wasteRate =
    totalPrepared > 0 ? Number(((totalWasted / totalPrepared) * 100).toFixed(1)) : 0;
  const totalWasteCost = wasteLog.reduce((sum, w) => sum + w.estCost, 0);

  const filteredStudents = React.useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return students.filter((s) => {
      if (allergyOnly && !s.allergy) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.grade.toLowerCase().includes(q) ||
        (s.allergy || '').toLowerCase().includes(q)
      );
    });
  }, [students, studentSearch, allergyOnly]);

  const filteredInventory = React.useMemo(() => {
    return inventory.filter((item) => {
      if (inventoryFilter === 'expiring48') return item.daysUntilExpiry <= 1;
      if (inventoryFilter === 'low') return item.quantity <= item.minStock;
      return true;
    });
  }, [inventory, inventoryFilter]);

  const handleTogglePlanned = (id: string) => {
    setInventory((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, plannedForMenu: !item.plannedForMenu } : item
      )
    );
  };

  const handleToggleReordered = (id: string) => {
    setInventory((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, reordered: !item.reordered } : item
      )
    );
  };

  const handleMarkOrderReceived = (id: string) => {
    setOrders((prev) =>
      prev.map((order) =>
        order.id === id ? { ...order, status: 'Received', eta: 'Delivered' } : order
      )
    );
  };

  const handleAddWasteEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const mealName = wasteForm.meal.trim();
    const preparedNum = Number(wasteForm.prepared);
    const wastedNum = Number(wasteForm.wasted);
    if (mealName.length < 2) {
      setWasteError('Enter a meal name (at least 2 characters).');
      return;
    }
    if (!Number.isInteger(preparedNum) || preparedNum <= 0) {
      setWasteError('Prepared servings must be a positive whole number.');
      return;
    }
    if (!Number.isInteger(wastedNum) || wastedNum < 0 || wastedNum > preparedNum) {
      setWasteError('Wasted servings must be between 0 and prepared servings.');
      return;
    }

    setWasteError('');
    setWasteLog((prev) => [
      {
        id: `W-${Date.now()}`,
        day: wasteForm.day,
        meal: mealName,
        prepared: preparedNum,
        wasted: wastedNum,
        reason: wasteForm.reason,
        estCost: Math.round(wastedNum * 40),
      },
      ...prev,
    ]);
    setWasteForm((prev) => ({ ...prev, meal: '' }));
  };

  const tabs: { key: DemoTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: 'overview', label: 'Overview', icon: Sparkles },
    { key: 'students', label: 'Students & Allergies', icon: Users },
    { key: 'inventory', label: 'Inventory & Expiry', icon: Package },
    { key: 'menus', label: 'Menu Calendar', icon: Calendar },
    { key: 'orders', label: 'Purchase Orders', icon: ShoppingCart },
    { key: 'waste', label: 'Food Waste', icon: Trash2 },
  ];

  return (
    <div className="min-h-[100dvh] bg-[#f4f7f6] text-slate-900">
      {/* Sticky Interactive Demo Banner */}
      <div className="sticky top-0 z-40 border-b border-emerald-700/40 bg-gradient-to-r from-slate-950 via-emerald-950 to-slate-950 text-white shadow-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2 text-xs">
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-0.5 font-semibold text-emerald-200">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Interactive Demo
            </span>
            <span className="truncate text-slate-200">
              Sample school data · No login required · Changes stay in your browser
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-slate-100 transition hover:bg-white/20"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset Demo
            </button>
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-slate-100 transition hover:bg-white/20"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to Home
            </Link>
            <Link
              href="/onboarding"
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
            >
              Onboard Your School
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
        {/* Hero Workspace Header */}
        <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-emerald-950 to-slate-900 p-6 text-white shadow-lg sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-300">
                <Building2 className="h-4 w-4" aria-hidden="true" />
                <span>Greenfield Public School (Demo Sandbox)</span>
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                Explore NutriKitchen OS
              </h1>
              <p className="max-w-2xl text-xs leading-relaxed text-slate-300 sm:text-sm">
                Click through the tabs below to see how schools manage student allergies,
                near-expiry stock, weekly menus, vendor orders, and food waste in one place.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
              >
                Staff Sign In
              </Link>
              <Link
                href="/onboarding"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
              >
                Request School Access
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  'inline-flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition sm:text-sm',
                  isActive
                    ? 'border-emerald-700 bg-emerald-700 text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/60'
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Plain-English Tab Guide */}
        <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs leading-relaxed text-emerald-950 sm:text-sm">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
          <span>{TAB_EXPLAINERS[activeTab]}</span>
        </div>

        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {expiring48Items.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 shadow-sm">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
                  <div className="space-y-0.5">
                    <p className="text-xs font-bold sm:text-sm">
                      Use Today or Tomorrow — {expiring48Items.length} Fresh Ingredients Expiring Within 48 Hours
                    </p>
                    <p className="text-xs text-amber-900">
                      {expiring48Items
                        .map((i) => `${i.name} (${i.quantity} ${i.unit})`)
                        .join(' · ')}
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  onClick={() => {
                    setInventoryFilter('expiring48');
                    setActiveTab('inventory');
                  }}
                  className="h-8 bg-amber-700 px-3 text-xs font-semibold text-white hover:bg-amber-800"
                >
                  Inspect Expiring Stock
                </Button>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <button
                type="button"
                onClick={() => setActiveTab('students')}
                className="text-left transition hover:-translate-y-0.5"
              >
                <Card className="h-full rounded-2xl border-slate-200 bg-white shadow-sm hover:border-emerald-300">
                  <CardContent className="p-5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Registered Students
                      </span>
                      <Users className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                    </div>
                    <p className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900">
                      {students.length}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {allergyCount} with allergy safeguards →
                    </p>
                  </CardContent>
                </Card>
              </button>

              <button
                type="button"
                onClick={() => {
                  setInventoryFilter('all');
                  setActiveTab('inventory');
                }}
                className="text-left transition hover:-translate-y-0.5"
              >
                <Card className="h-full rounded-2xl border-slate-200 bg-white shadow-sm hover:border-emerald-300">
                  <CardContent className="p-5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Inventory Items
                      </span>
                      <Package className="h-4 w-4 text-sky-700" aria-hidden="true" />
                    </div>
                    <p className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900">
                      {inventory.length}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {lowStockItems.length} low stock · {expiring7Items.length} expiring in 7d →
                    </p>
                  </CardContent>
                </Card>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('menus')}
                className="text-left transition hover:-translate-y-0.5"
              >
                <Card className="h-full rounded-2xl border-slate-200 bg-white shadow-sm hover:border-emerald-300">
                  <CardContent className="p-5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Weekly Servings
                      </span>
                      <Calendar className="h-4 w-4 text-violet-700" aria-hidden="true" />
                    </div>
                    <p className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900">
                      {totalServings.toLocaleString('en-IN')}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {menus.length} school days scheduled →
                    </p>
                  </CardContent>
                </Card>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('orders')}
                className="text-left transition hover:-translate-y-0.5"
              >
                <Card className="h-full rounded-2xl border-slate-200 bg-white shadow-sm hover:border-emerald-300">
                  <CardContent className="p-5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Procurement Spend
                      </span>
                      <ShoppingCart className="h-4 w-4 text-amber-700" aria-hidden="true" />
                    </div>
                    <p className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900">
                      ₹{procurementSpend.toLocaleString('en-IN')}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {openOrdersCount} open PO{openOrdersCount === 1 ? '' : 's'} →
                    </p>
                  </CardContent>
                </Card>
              </button>
            </div>

            {/* Readiness & Efficiency Bars */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Card className="rounded-2xl border-slate-200 bg-white shadow-sm">
                <CardContent className="space-y-3 p-5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-slate-900">
                      Inventory Stock Readiness
                    </h2>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200">
                      {healthyStockPct}% Healthy
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-all"
                      style={{ width: `${healthyStockPct}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-600">
                    {lowStockItems.length} of {inventory.length} ingredients are at or below
                    minimum stock levels and need reordering soon.
                  </p>
                </CardContent>
              </Card>

              <Card className="rounded-2xl border-slate-200 bg-white shadow-sm">
                <CardContent className="space-y-3 p-5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-slate-900">
                      Kitchen Waste Efficiency
                    </h2>
                    <span
                      className={cn(
                        'rounded-full px-2.5 py-0.5 text-xs font-bold ring-1',
                        wasteRate <= 5
                          ? 'bg-emerald-50 text-emerald-800 ring-emerald-200'
                          : 'bg-rose-50 text-rose-800 ring-rose-200'
                      )}
                    >
                      {wasteRate}% Waste Rate
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all',
                        wasteRate <= 5 ? 'bg-emerald-600' : 'bg-rose-600'
                      )}
                      style={{ width: `${Math.min(100, wasteRate * 10)}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-600">
                    Target is under 5% waste ({totalWasted} of {totalPrepared} servings wasted,
                    est. ₹{totalWasteCost.toLocaleString('en-IN')}).
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* STUDENTS & ALLERGIES TAB */}
        {activeTab === 'students' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-full max-w-sm">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Search name, grade, or allergy..."
                  className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <button
                type="button"
                onClick={() => setAllergyOnly((v) => !v)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition',
                  allergyOnly
                    ? 'border-rose-300 bg-rose-50 text-rose-800'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                )}
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {allergyOnly
                  ? `Showing Allergy Safeguards (${allergyCount})`
                  : `Filter Allergy Safeguards (${allergyCount})`}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {filteredStudents.map((student) => (
                <Card
                  key={student.id}
                  className={cn(
                    'rounded-2xl bg-white shadow-sm',
                    student.allergy ? 'border-rose-200' : 'border-slate-200'
                  )}
                >
                  <CardContent className="space-y-2 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{student.name}</p>
                        <p className="text-xs text-slate-500">
                          {student.id} · {student.grade} · {student.mealPlan}
                        </p>
                      </div>
                      {student.allergy ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-800 ring-1 ring-rose-200">
                          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          {student.allergy}
                        </span>
                      ) : (
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-800 ring-1 ring-emerald-200">
                          No Allergy
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600">{student.safeguardNote}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* INVENTORY & EXPIRY TAB */}
        {activeTab === 'inventory' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { key: 'all', label: `All Items (${inventory.length})` },
                  { key: 'expiring48', label: `Expiring ≤ 48h (${expiring48Items.length})` },
                  { key: 'low', label: `Low Stock (${lowStockItems.length})` },
                ] as const
              ).map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setInventoryFilter(key)}
                  className={cn(
                    'rounded-lg px-3 py-1.5 text-xs font-semibold transition',
                    inventoryFilter === key
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {filteredInventory.map((item) => {
                const isLow = item.quantity <= item.minStock;
                const badge = expiryBadge(item.daysUntilExpiry);
                return (
                  <Card
                    key={item.id}
                    className={cn(
                      'rounded-2xl bg-white shadow-sm',
                      item.daysUntilExpiry <= 1
                        ? 'border-amber-300'
                        : isLow
                        ? 'border-rose-200'
                        : 'border-slate-200'
                    )}
                  >
                    <CardContent className="space-y-3 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-slate-900">{item.name}</p>
                          <p className="text-xs text-slate-500">
                            {item.category} · ₹{item.unitCost.toLocaleString('en-IN')}/{item.unit}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <span className={cn('rounded-full px-2.5 py-0.5 text-[10px] font-semibold', badge.className)}>
                            {badge.label}
                          </span>
                          {isLow && (
                            <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[10px] font-semibold text-rose-800 ring-1 ring-rose-200">
                              Low Stock
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold tabular-nums text-slate-800">
                          On hand: {item.quantity} {item.unit}{' '}
                          <span className="font-normal text-slate-500">
                            (min {item.minStock} {item.unit})
                          </span>
                        </span>

                        <div className="flex flex-wrap gap-1.5">
                          {item.daysUntilExpiry <= 7 && (
                            <button
                              type="button"
                              onClick={() => handleTogglePlanned(item.id)}
                              className={cn(
                                'rounded-lg px-2.5 py-1 text-[11px] font-semibold transition',
                                item.plannedForMenu
                                  ? 'bg-emerald-700 text-white'
                                  : 'border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                              )}
                            >
                              {item.plannedForMenu ? 'Planned ✓' : 'Plan in Menu'}
                            </button>
                          )}
                          {isLow && (
                            <button
                              type="button"
                              onClick={() => handleToggleReordered(item.id)}
                              className={cn(
                                'rounded-lg px-2.5 py-1 text-[11px] font-semibold transition',
                                item.reordered
                                  ? 'bg-slate-900 text-white'
                                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                              )}
                            >
                              {item.reordered ? 'Reordered ✓' : 'Mark Reordered'}
                            </button>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        )}

        {/* MENU CALENDAR TAB */}
        {activeTab === 'menus' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {menus.map((menu) => (
              <Card key={menu.id} className="rounded-2xl border-slate-200 bg-white shadow-sm">
                <CardContent className="space-y-3 p-5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-slate-900">{menu.day}</h2>
                    <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-violet-800 ring-1 ring-violet-200">
                      {menu.breakfastServings + menu.lunchServings} servings
                    </span>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="rounded-xl bg-slate-50 p-3">
                      <div className="flex items-center justify-between font-semibold text-slate-700">
                        <span className="inline-flex items-center gap-1.5">
                          <Utensils className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                          Breakfast
                        </span>
                        <span className="tabular-nums text-slate-500">
                          {menu.breakfastServings}
                        </span>
                      </div>
                      <p className="mt-1 font-medium text-slate-900">{menu.breakfast}</p>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-3">
                      <div className="flex items-center justify-between font-semibold text-slate-700">
                        <span className="inline-flex items-center gap-1.5">
                          <Utensils className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
                          Lunch
                        </span>
                        <span className="tabular-nums text-slate-500">
                          {menu.lunchServings}
                        </span>
                      </div>
                      <p className="mt-1 font-medium text-slate-900">{menu.lunch}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {menu.usesExpiring.map((ing) => (
                      <span
                        key={ing}
                        className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-900 ring-1 ring-amber-200"
                      >
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        Uses {ing}
                      </span>
                    ))}
                  </div>

                  <p className="flex items-start gap-1.5 text-[11px] text-slate-600">
                    <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
                    <span>{menu.allergenNote}</span>
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* PURCHASE ORDERS TAB */}
        {activeTab === 'orders' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {orders.map((order) => (
              <Card key={order.id} className="rounded-2xl border-slate-200 bg-white shadow-sm">
                <CardContent className="space-y-3 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{order.id}</p>
                      <p className="text-xs font-medium text-slate-600">{order.vendor}</p>
                    </div>
                    <span
                      className={cn(
                        'rounded-full px-2.5 py-0.5 text-[10px] font-bold ring-1',
                        order.status === 'Received'
                          ? 'bg-emerald-50 text-emerald-800 ring-emerald-200'
                          : order.status === 'In Transit'
                          ? 'bg-sky-50 text-sky-800 ring-sky-200'
                          : 'bg-amber-50 text-amber-800 ring-amber-200'
                      )}
                    >
                      {order.status}
                    </span>
                  </div>

                  <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700">
                    {order.itemsSummary}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="text-xs">
                      <span className="font-extrabold tabular-nums text-slate-900">
                        ₹{order.amount.toLocaleString('en-IN')}
                      </span>
                      <span className="ml-2 text-slate-500">ETA: {order.eta}</span>
                    </div>

                    {order.status !== 'Received' ? (
                      <Button
                        type="button"
                        onClick={() => handleMarkOrderReceived(order.id)}
                        className="h-8 bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800"
                      >
                        Mark Received
                      </Button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Added to stock
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* FOOD WASTE TAB */}
        {activeTab === 'waste' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card className="rounded-2xl border-slate-200 bg-white shadow-sm lg:col-span-1">
              <CardContent className="space-y-3 p-5">
                <div className="flex items-center gap-2">
                  <Leaf className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  <h2 className="text-sm font-bold text-slate-900">Log Sample Waste</h2>
                </div>
                <p className="text-xs text-slate-500">
                  Test how logging a leftover meal updates your school&apos;s waste rate live.
                </p>

                <form onSubmit={handleAddWasteEntry} className="space-y-3">
                  <div className="space-y-1">
                    <label htmlFor="demo-waste-day" className="block text-xs font-semibold text-slate-700">
                      Day
                    </label>
                    <select
                      id="demo-waste-day"
                      value={wasteForm.day}
                      onChange={(e) => setWasteForm((p) => ({ ...p, day: e.target.value }))}
                      className="h-9 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs outline-none focus:border-emerald-500"
                    >
                      <option>Monday</option>
                      <option>Tuesday</option>
                      <option>Wednesday</option>
                      <option>Thursday</option>
                      <option>Friday</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="demo-waste-meal" className="block text-xs font-semibold text-slate-700">
                      Meal Name
                    </label>
                    <input
                      id="demo-waste-meal"
                      type="text"
                      value={wasteForm.meal}
                      onChange={(e) => setWasteForm((p) => ({ ...p, meal: e.target.value }))}
                      placeholder="e.g. Vegetable Pulao (Lunch)"
                      className="h-9 w-full rounded-xl border border-slate-300 px-3 text-xs outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label htmlFor="demo-waste-prep" className="block text-xs font-semibold text-slate-700">
                        Prepared
                      </label>
                      <input
                        id="demo-waste-prep"
                        type="number"
                        min={1}
                        value={wasteForm.prepared}
                        onChange={(e) =>
                          setWasteForm((p) => ({ ...p, prepared: e.target.value }))
                        }
                        className="h-9 w-full rounded-xl border border-slate-300 px-3 text-xs outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="demo-waste-qty" className="block text-xs font-semibold text-slate-700">
                        Wasted
                      </label>
                      <input
                        id="demo-waste-qty"
                        type="number"
                        min={0}
                        value={wasteForm.wasted}
                        onChange={(e) =>
                          setWasteForm((p) => ({ ...p, wasted: e.target.value }))
                        }
                        className="h-9 w-full rounded-xl border border-slate-300 px-3 text-xs outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="demo-waste-reason" className="block text-xs font-semibold text-slate-700">
                      Reason
                    </label>
                    <select
                      id="demo-waste-reason"
                      value={wasteForm.reason}
                      onChange={(e) =>
                        setWasteForm((p) => ({
                          ...p,
                          reason: e.target.value as WasteEntry['reason'],
                        }))
                      }
                      className="h-9 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs outline-none focus:border-emerald-500"
                    >
                      <option value="Over-production">Over-production</option>
                      <option value="Leftover tray">Leftover tray</option>
                      <option value="Plate waste">Plate waste</option>
                    </select>
                  </div>

                  {wasteError && (
                    <p role="alert" className="text-xs font-medium text-rose-700">
                      {wasteError}
                    </p>
                  )}

                  <Button
                    type="submit"
                    className="h-9 w-full gap-1.5 bg-emerald-700 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add Test Log
                  </Button>
                </form>
              </CardContent>
            </Card>

            <div className="space-y-3 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs">
                <span>
                  Current Waste Rate:{' '}
                  <strong className={wasteRate <= 5 ? 'text-emerald-700' : 'text-rose-700'}>
                    {wasteRate}%
                  </strong>{' '}
                  ({totalWasted} of {totalPrepared} servings)
                </span>
                <span className="font-semibold text-slate-700">
                  Est. Loss: ₹{totalWasteCost.toLocaleString('en-IN')}
                </span>
              </div>

              {wasteLog.map((entry) => {
                const entryPct = Number(
                  ((entry.wasted / Math.max(entry.prepared, 1)) * 100).toFixed(1)
                );
                return (
                  <Card key={entry.id} className="rounded-2xl border-slate-200 bg-white shadow-sm">
                    <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          {entry.meal} · <span className="font-medium text-slate-500">{entry.day}</span>
                        </p>
                        <p className="text-xs text-slate-600">
                          {entry.wasted} wasted out of {entry.prepared} prepared · {entry.reason}
                        </p>
                      </div>
                      <div className="text-right">
                        <span
                          className={cn(
                            'rounded-full px-2.5 py-0.5 text-[10px] font-bold ring-1',
                            entryPct <= 5
                              ? 'bg-emerald-50 text-emerald-800 ring-emerald-200'
                              : 'bg-amber-50 text-amber-800 ring-amber-200'
                          )}
                        >
                          {entryPct}%
                        </span>
                        <p className="mt-1 text-xs font-semibold tabular-nums text-slate-700">
                          ₹{entry.estCost.toLocaleString('en-IN')}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        )}

        {/* Bottom Conversion Strip */}
        <Card className="rounded-3xl border-emerald-200 bg-gradient-to-r from-emerald-950 via-slate-900 to-emerald-950 text-white shadow-md">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-6">
            <div className="space-y-1">
              <h2 className="text-lg font-bold">Ready to run this for your real school?</h2>
              <p className="text-xs text-slate-300 sm:text-sm">
                Submit a quick onboarding request and we&apos;ll provision your dedicated multi-staff workspace.
              </p>
            </div>
            <Link
              href="/onboarding"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 sm:text-sm"
            >
              Onboard Your School
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}