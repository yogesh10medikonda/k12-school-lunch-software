// src/app/menus/page.tsx
'use client';

import * as React from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  UtensilsCrossed,
  Flame,
  CheckCircle2,
  Send,
  Trash2,
  X,
  Loader2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { apiClient } from '@/lib/api/client';
import { useRole } from '@/lib/auth/roles';
import { logProductEvent } from '@/lib/analytics';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

type MealType = 'Breakfast' | 'Lunch' | 'Snack';
type MenuStatus = 'Draft' | 'Published' | 'Completed';
type ViewMode = 'week' | 'month' | 'year';

interface NutrientSummary {
  calories: number;
  protein: number;
  carbohydrates: number;
  fats: number;
  fibre: number;
}

interface PopulatedFoodItemRef {
  _id?: string;
  name?: string;
  servingUnit?: string;
}

interface MenuItemEntry {
  foodItem: string | PopulatedFoodItemRef;
  servingSize: number;
}

interface MenuRecord {
  _id: string;
  date: string;
  mealType: MealType;
  expectedServings: number;
  status: MenuStatus;
  items: MenuItemEntry[];
}

interface FoodItemRecord {
  _id: string;
  name: string;
  servingSize: number;
  servingUnit: string;
  calories: number;
  protein: number;
  carbohydrates: number;
  fats: number;
  fibre: number;
}

interface FormFoodRow {
  localKey: string;
  foodItem: string;
  servingSize: string;
}

const ZERO_NUTRITION: NutrientSummary = {
  calories: 0,
  protein: 0,
  carbohydrates: 0,
  fats: 0,
  fibre: 0,
};

const MEAL_ORDER: MealType[] = ['Breakfast', 'Lunch', 'Snack'];

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const NUTRITION_CONCURRENCY = 8;

let rowKeySeq = 0;
function nextRowKey(): string {
  rowKeySeq += 1;
  return `mrow-${Date.now()}-${rowKeySeq}`;
}

function getFoodItemId(ref: string | PopulatedFoodItemRef): string {
  return typeof ref === 'string' ? ref : ref?._id ?? '';
}

function toDateKey(dateInput: string | Date): string {
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
    return dateInput;
  }
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function localToDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDisplayDateKey(key: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return key;
  const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function startOfWeek(d: Date): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = copy.getDay();
  const diff = day === 0 ? -6 : 1 - day; // Monday start
  copy.setDate(copy.getDate() + diff);
  return copy;
}

function addDays(d: Date, days: number): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  copy.setDate(copy.getDate() + days);
  return copy;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

async function runWithConcurrency<T, R>(
  list: T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(list.length);
  let cursor = 0;

  async function next() {
    while (cursor < list.length) {
      const current = cursor;
      cursor += 1;
      results[current] = await worker(list[current]);
    }
  }

  const workers = Array.from({ length: Math.min(limit, list.length) }, () => next());
  await Promise.all(workers);
  return results;
}

export default function MenusPage() {
  const { hasPermission, activeRole } = useRole();
  const canManage = hasPermission('manage_menus');

  const [viewMode, setViewMode] = React.useState<ViewMode>('week');
  const [anchorDate, setAnchorDate] = React.useState<Date>(() => new Date());
  const [selectedDayKey, setSelectedDayKey] = React.useState<string>(() =>
    localToDateKey(new Date())
  );
  // Hydration-safe "today" highlight (set post-mount so UTC/IST New Day never diffs)
  const [todayKey, setTodayKey] = React.useState('');

  React.useEffect(() => {
    setTodayKey(localToDateKey(new Date()));
  }, []);

  const [menus, setMenus] = React.useState<MenuRecord[]>([]);
  const [nutritionByMenu, setNutritionByMenu] = React.useState<Record<string, NutrientSummary>>({});
  const [foodItems, setFoodItems] = React.useState<FoodItemRecord[]>([]);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [refreshing, setRefreshing] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);
  const [actionBusyId, setActionBusyId] = React.useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<MenuRecord | null>(null);

  // Create modal state
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [formDate, setFormDate] = React.useState<string>(() => localToDateKey(new Date()));
  const [formMealType, setFormMealType] = React.useState<MealType>('Lunch');
  const [formServings, setFormServings] = React.useState<string>('120');
  const [formItems, setFormItems] = React.useState<FormFoodRow[]>([]);
  const [submitting, setSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const requestSeqRef = React.useRef(0);
  const cancelDeleteBtnRef = React.useRef<HTMLButtonElement | null>(null);

  React.useEffect(() => {
    if (!isModalOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) {
        setIsModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen, submitting]);

  React.useEffect(() => {
    if (!deleteTarget) return;
    cancelDeleteBtnRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !actionBusyId) {
        setDeleteTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteTarget, actionBusyId]);

  const { rangeStart, rangeEnd, headerLabel } = React.useMemo(() => {
    if (viewMode === 'week') {
      const ws = startOfWeek(anchorDate);
      const we = addDays(ws, 6);
      const label = `${ws.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} – ${we.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;
      return {
        rangeStart: localToDateKey(ws),
        rangeEnd: localToDateKey(we),
        headerLabel: label,
      };
    }
    if (viewMode === 'month') {
      const ms = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1);
      const me = new Date(anchorDate.getFullYear(), anchorDate.getMonth() + 1, 0);
      return {
        rangeStart: localToDateKey(ms),
        rangeEnd: localToDateKey(me),
        headerLabel: `${MONTH_NAMES[anchorDate.getMonth()]} ${anchorDate.getFullYear()}`,
      };
    }
    const ys = new Date(anchorDate.getFullYear(), 0, 1);
    const ye = new Date(anchorDate.getFullYear(), 11, 31);
    return {
      rangeStart: localToDateKey(ys),
      rangeEnd: localToDateKey(ye),
      headerLabel: `Academic Year ${anchorDate.getFullYear()}`,
    };
  }, [viewMode, anchorDate]);

  React.useEffect(() => {
    let active = true;
    apiClient<FoodItemRecord[]>('/nutrition/food-items?limit=100')
      .then((res) => {
        if (active && Array.isArray(res.data)) {
          setFoodItems(res.data);
        }
      })
      .catch(() => {
        // Non-blocking if food-items endpoint has no records yet
      });
    return () => {
      active = false;
    };
  }, []);

  const foodItemMap = React.useMemo(() => {
    const map = new Map<string, FoodItemRecord>();
    for (const fi of foodItems) {
      map.set(fi._id, fi);
    }
    return map;
  }, [foodItems]);

  const loadMenus = React.useCallback(
    async (silent = false) => {
      const seq = ++requestSeqRef.current;
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError(null);

      try {
        let page = 1;
        let allMenus: MenuRecord[] = [];
        let totalPages = 1;

        while (page <= totalPages && page <= 10) {
          const res = await apiClient<MenuRecord[]>(
            `/menus?dateFrom=${rangeStart}&dateTo=${rangeEnd}&limit=100&page=${page}`
          );
          if (seq !== requestSeqRef.current) return;
          const batch = Array.isArray(res.data) ? res.data : [];
          allMenus = allMenus.concat(batch);
          totalPages = res.meta?.totalPages ?? 1;
          page += 1;
        }

        const entries = await runWithConcurrency(
          allMenus,
          NUTRITION_CONCURRENCY,
          async (m) => {
            try {
              const nutRes = await apiClient<{ perServing?: NutrientSummary }>(
                `/menus/${m._id}/nutrition`
              );
              return [m._id, nutRes.data?.perServing ?? ZERO_NUTRITION] as const;
            } catch {
              return [m._id, ZERO_NUTRITION] as const;
            }
          }
        );

        if (seq !== requestSeqRef.current) return;

        const nutMap: Record<string, NutrientSummary> = {};
        for (const [id, nut] of entries) {
          nutMap[id] = nut;
        }

        setMenus(allMenus);
        setNutritionByMenu(nutMap);
      } catch (err: unknown) {
        if (seq !== requestSeqRef.current) return;
        setError(err instanceof Error ? err.message : 'Failed to load meal plans');
      } finally {
        if (seq === requestSeqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [rangeStart, rangeEnd]
  );

  React.useEffect(() => {
    loadMenus(false);
  }, [loadMenus]);

  const { menusByDay, dailyNutrition } = React.useMemo(() => {
    const byDay: Record<string, MenuRecord[]> = {};
    const nutByDay: Record<string, NutrientSummary> = {};

    for (const m of menus) {
      const key = toDateKey(m.date);
      if (!byDay[key]) byDay[key] = [];
      byDay[key].push(m);

      const n = nutritionByMenu[m._id] ?? ZERO_NUTRITION;
      if (!nutByDay[key]) {
        nutByDay[key] = { ...ZERO_NUTRITION };
      }
      nutByDay[key].calories = round1(nutByDay[key].calories + (n.calories || 0));
      nutByDay[key].protein = round1(nutByDay[key].protein + (n.protein || 0));
      nutByDay[key].carbohydrates = round1(
        nutByDay[key].carbohydrates + (n.carbohydrates || 0)
      );
      nutByDay[key].fats = round1(nutByDay[key].fats + (n.fats || 0));
      nutByDay[key].fibre = round1(nutByDay[key].fibre + (n.fibre || 0));
    }

    for (const key of Object.keys(byDay)) {
      byDay[key].sort(
        (a, b) => MEAL_ORDER.indexOf(a.mealType) - MEAL_ORDER.indexOf(b.mealType)
      );
    }

    return { menusByDay: byDay, dailyNutrition: nutByDay };
  }, [menus, nutritionByMenu]);

  const handlePrev = () => {
    if (viewMode === 'week') setAnchorDate((d) => addDays(d, -7));
    else if (viewMode === 'month')
      setAnchorDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1));
    else setAnchorDate((d) => new Date(d.getFullYear() - 1, 0, 1));
  };

  const handleNext = () => {
    if (viewMode === 'week') setAnchorDate((d) => addDays(d, 7));
    else if (viewMode === 'month')
      setAnchorDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1));
    else setAnchorDate((d) => new Date(d.getFullYear() + 1, 0, 1));
  };

  const handleToday = () => {
    const now = new Date();
    setAnchorDate(now);
    setSelectedDayKey(localToDateKey(now));
  };

  const handleStatusAction = async (menuId: string, action: 'publish' | 'complete') => {
    setActionBusyId(menuId);
    setError(null);
    try {
      await apiClient(`/menus/${menuId}/${action}`, { method: 'POST' });
      await loadMenus(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : `Failed to ${action} menu`);
    } finally {
      setActionBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const menuId = deleteTarget._id;
    setActionBusyId(menuId);
    setError(null);
    try {
      await apiClient(`/menus/${menuId}`, { method: 'DELETE' });
      setDeleteTarget(null);
      await loadMenus(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete menu');
      setDeleteTarget(null);
    } finally {
      setActionBusyId(null);
    }
  };

  const openCreateModal = (prefillDate?: string) => {
    setFormDate(prefillDate || selectedDayKey || localToDateKey(new Date()));
    setFormMealType('Lunch');
    setFormServings('120');
    setFormItems(
      foodItems.length > 0
        ? [
            {
              localKey: nextRowKey(),
              foodItem: foodItems[0]._id,
              servingSize: String(foodItems[0].servingSize || 100),
            },
          ]
        : []
    );
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleAddFormItem = () => {
    if (foodItems.length === 0) return;
    const first = foodItems[0];
    setFormItems((prev) => [
      ...prev,
      {
        localKey: nextRowKey(),
        foodItem: first._id,
        servingSize: String(first.servingSize || 100),
      },
    ]);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedServings = Math.trunc(Number(formServings));
    if (!Number.isFinite(parsedServings) || parsedServings < 1 || parsedServings > 100000) {
      setFormError('Expected servings must be between 1 and 1,00,000.');
      return;
    }

    const cleanedItems = formItems
      .map((row) => ({
        foodItem: row.foodItem,
        servingSize: Number(row.servingSize),
      }))
      .filter((row) => row.foodItem && Number.isFinite(row.servingSize) && row.servingSize > 0);

    setSubmitting(true);
    setFormError(null);
    try {
      await apiClient('/menus', {
        method: 'POST',
        body: JSON.stringify({
          date: formDate,
          mealType: formMealType,
          expectedServings: parsedServings,
          items: cleanedItems,
        }),
      });
      void logProductEvent('first_menu_created', {
        role: activeRole,
        path: '/menus',
        meta: {
          meal_type: formMealType,
          item_count: cleanedItems.length,
        },
      });
      setIsModalOpen(false);
      setSelectedDayKey(formDate);
      await loadMenus(true);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Could not create meal plan');
    } finally {
      setSubmitting(false);
    }
  };

  const statusBadge = (status: MenuStatus) => {
    if (status === 'Published') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (status === 'Completed') return 'bg-slate-100 text-slate-700 border-slate-200';
    return 'bg-amber-50 text-amber-800 border-amber-200';
  };

  const weekDays = React.useMemo(() => {
    const ws = startOfWeek(anchorDate);
    return Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  }, [anchorDate]);

  const monthGridCells = React.useMemo(() => {
    const year = anchorDate.getFullYear();
    const month = anchorDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const totalDays = new Date(year, month + 1, 0).getDate();
    const startOffset = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1;

    const cells: Array<Date | null> = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= totalDays; d++) cells.push(new Date(year, month, d));
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [anchorDate]);

  const yearSummary = React.useMemo(() => {
    const year = anchorDate.getFullYear();
    return MONTH_NAMES.map((name, monthIdx) => {
      const prefix = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
      const monthMenus = menus.filter((m) => toDateKey(m.date).startsWith(prefix));
      const daysWithMenus = new Set(monthMenus.map((m) => toDateKey(m.date)));

      let totalCal = 0;
      let totalPro = 0;
      let totalCarb = 0;
      let totalFat = 0;
      let totalFibre = 0;

      for (const dayKey of daysWithMenus) {
        const dn = dailyNutrition[dayKey] ?? ZERO_NUTRITION;
        totalCal += dn.calories;
        totalPro += dn.protein;
        totalCarb += dn.carbohydrates;
        totalFat += dn.fats;
        totalFibre += dn.fibre;
      }

      const dayCount = daysWithMenus.size || 1;
      return {
        monthIdx,
        name,
        mealCount: monthMenus.length,
        plannedDays: daysWithMenus.size,
        avgDaily: {
          calories: daysWithMenus.size ? Math.round(totalCal / dayCount) : 0,
          protein: daysWithMenus.size ? round1(totalPro / dayCount) : 0,
          carbohydrates: daysWithMenus.size ? round1(totalCarb / dayCount) : 0,
          fats: daysWithMenus.size ? round1(totalFat / dayCount) : 0,
          fibre: daysWithMenus.size ? round1(totalFibre / dayCount) : 0,
        },
      };
    });
  }, [anchorDate, menus, dailyNutrition]);

  const selectedDayMenus = menusByDay[selectedDayKey] ?? [];
  const selectedDayNut = dailyNutrition[selectedDayKey] ?? ZERO_NUTRITION;

  const openMonthFromYear = (monthIdx: number) => {
    const target = new Date(anchorDate.getFullYear(), monthIdx, 1);
    setAnchorDate(target);
    const targetPrefix = `${anchorDate.getFullYear()}-${String(monthIdx + 1).padStart(2, '0')}`;
    if (!selectedDayKey.startsWith(targetPrefix)) {
      setSelectedDayKey(`${targetPrefix}-01`);
    }
    setViewMode('month');
  };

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
          className="pointer-events-none absolute inset-0 opacity-20 nk-dot-overlay"
        />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-200 backdrop-blur-sm">
              <UtensilsCrossed className="h-3 w-3 shrink-0" aria-hidden="true" />
              Meal Planning &amp; Nutrition
            </span>
            <h1 className="break-words text-[clamp(1.4rem,3vw,2rem)] font-extrabold tracking-tight">
              Menu Management &amp; Nutrition Calendar
            </h1>
            <p className="max-w-2xl break-words text-xs text-slate-300 sm:text-sm">
              View weekly, monthly, and yearly meal plans with daily per-student nutrition totals.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => loadMenus(true)}
              disabled={loading || refreshing}
              aria-label="Refresh meal plans"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 disabled:opacity-60 motion-reduce:transition-none sm:text-sm"
            >
              <RefreshCw
                className={`h-4 w-4 shrink-0 ${
                  refreshing ? 'animate-spin motion-reduce:animate-none' : ''
                }`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>

            {canManage && (
              <Button
                type="button"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={() => openCreateModal()}
                className="bg-emerald-500 font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200 motion-reduce:transition-none"
              >
                Create Meal Plan
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Calendar Controls Bar */}
      <div className="rounded-2xl border border-slate-200/90 bg-white/90 p-3.5 shadow-sm backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Calendar view mode"
            className="inline-flex flex-wrap gap-1.5"
          >
            {(['week', 'month', 'year'] as ViewMode[]).map((mode) => {
              const isActive = viewMode === mode;
              return (
                <button
                  key={mode}
                  id={`menu-tab-${mode}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls="menu-calendar-panel"
                  onClick={() => setViewMode(mode)}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold capitalize transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1 motion-reduce:transition-none sm:text-sm ${
                    isActive
                      ? 'bg-gradient-to-r from-emerald-700 to-teal-700 text-white shadow-md shadow-emerald-700/20'
                      : 'bg-slate-100/80 text-slate-700 hover:bg-emerald-50 hover:text-emerald-800'
                  }`}
                >
                  {mode}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePrev}
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 motion-reduce:transition-none"
              aria-label="Previous period"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="flex min-w-[175px] items-center justify-center gap-1.5 px-1 text-center text-sm font-bold text-slate-900">
              <CalendarIcon className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <span className="break-words">{headerLabel}</span>
            </div>
            <button
              type="button"
              onClick={handleNext}
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 motion-reduce:transition-none"
              aria-label="Next period"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleToday}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 motion-reduce:transition-none"
            >
              Today
            </button>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 px-3 py-1 text-xs font-medium tabular-nums text-emerald-900">
            Showing{' '}
            <span className="font-bold text-emerald-950">
              {menus.length.toLocaleString('en-IN')}
            </span>{' '}
            meal plan{menus.length === 1 ? '' : 's'}
          </div>
        </div>
      </div>

      {/* Error banner */}
      {error && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          <div className="flex min-w-0 items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
            <span className="break-words">{error}</span>
          </div>
          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => setError(null)}
            className="rounded-lg p-1 text-rose-500 hover:bg-rose-100 hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      <div
        id="menu-calendar-panel"
        role="tabpanel"
        aria-labelledby={`menu-tab-${viewMode}`}
      >
        {loading ? (
          <Card className="rounded-3xl border-slate-200/90 shadow-sm">
            <CardContent
              aria-live="polite"
              className="flex flex-col items-center justify-center gap-2 p-12 text-slate-500"
            >
              <Loader2
                className="h-6 w-6 animate-spin text-emerald-700 motion-reduce:animate-none"
                aria-hidden="true"
              />
              <span className="text-sm">Loading meal plans and nutrition totals...</span>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* ================= WEEK VIEW ================= */}
            {viewMode === 'week' && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-7">
                {weekDays.map((dayObj) => {
                  const dayKey = localToDateKey(dayObj);
                  const dayMenus = menusByDay[dayKey] ?? [];
                  const nut = dailyNutrition[dayKey] ?? ZERO_NUTRITION;
                  const isToday = Boolean(todayKey) && dayKey === todayKey;

                  return (
                    <Card
                      key={dayKey}
                      className={`flex min-w-0 flex-col justify-between overflow-hidden rounded-3xl border-slate-200/90 bg-white/95 shadow-sm transition hover:shadow-md motion-reduce:transition-none ${
                        isToday ? 'border-emerald-400 ring-2 ring-emerald-500/80' : ''
                      }`}
                    >
                      <CardContent className="space-y-3 p-3.5">
                        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                                {dayObj.toLocaleDateString('en-IN', { weekday: 'short' })}
                              </span>
                              {isToday && (
                                <span className="rounded-full bg-emerald-600 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                                  Today
                                </span>
                              )}
                            </div>
                            <div className="text-sm font-bold text-slate-900">
                              {dayObj.toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                              })}
                            </div>
                          </div>
                          {canManage && (
                            <button
                              type="button"
                              onClick={() => openCreateModal(dayKey)}
                              title="Add meal to this day"
                              aria-label={`Add meal for ${dayKey}`}
                              className="shrink-0 rounded-lg p-1.5 text-slate-500 transition hover:bg-emerald-50 hover:text-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 motion-reduce:transition-none"
                            >
                              <Plus className="h-4 w-4" aria-hidden="true" />
                            </button>
                          )}
                        </div>

                        {dayMenus.length === 0 ? (
                          <div className="py-6 text-center text-xs text-slate-400">
                            No meals planned
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {dayMenus.map((m) => {
                              const mNut = nutritionByMenu[m._id] ?? ZERO_NUTRITION;
                              return (
                                <div
                                  key={m._id}
                                  className="min-w-0 space-y-1.5 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-2.5"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-1">
                                    <span className="text-xs font-bold text-slate-900">
                                      {m.mealType}
                                    </span>
                                    <span
                                      className={`whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusBadge(
                                        m.status
                                      )}`}
                                    >
                                      {m.status}
                                    </span>
                                  </div>

                                  <div className="text-[11px] tabular-nums text-slate-500">
                                    {m.expectedServings.toLocaleString('en-IN')} servings •{' '}
                                    {m.items.length} item{m.items.length === 1 ? '' : 's'}
                                  </div>

                                  {m.items.length > 0 && (
                                    <ul className="space-y-0.5 text-[11px] text-slate-700">
                                      {m.items.map((it, idx) => {
                                        const fiId = getFoodItemId(it.foodItem);
                                        const fi = foodItemMap.get(fiId);
                                        const fallbackName =
                                          typeof it.foodItem === 'object'
                                            ? it.foodItem?.name
                                            : undefined;
                                        const unit =
                                          fi?.servingUnit ||
                                          (typeof it.foodItem === 'object'
                                            ? it.foodItem?.servingUnit
                                            : undefined) ||
                                          'g';
                                        return (
                                          <li key={`${fiId}-${idx}`} className="truncate">
                                            • {fi?.name || fallbackName || 'Food item'} (
                                            {it.servingSize}
                                            {unit})
                                          </li>
                                        );
                                      })}
                                    </ul>
                                  )}

                                  <div className="pt-1 font-mono text-[11px] font-semibold tabular-nums text-emerald-800">
                                    {Math.round(mNut.calories).toLocaleString('en-IN')} kcal •{' '}
                                    {mNut.protein}g P
                                  </div>

                                  {canManage && (
                                    <div className="flex items-center gap-1 border-t border-slate-200/70 pt-1.5">
                                      {m.status === 'Draft' && (
                                        <>
                                          <button
                                            type="button"
                                            disabled={actionBusyId === m._id}
                                            onClick={() => handleStatusAction(m._id, 'publish')}
                                            className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-700 py-1 text-[11px] font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:opacity-50 motion-reduce:transition-none"
                                          >
                                            <Send className="h-3 w-3 shrink-0" aria-hidden="true" />
                                            Publish
                                          </button>
                                          <button
                                            type="button"
                                            disabled={actionBusyId === m._id}
                                            onClick={() => setDeleteTarget(m)}
                                            className="rounded-lg p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 motion-reduce:transition-none"
                                            title="Delete draft"
                                            aria-label={`Delete draft ${m.mealType} menu`}
                                          >
                                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                          </button>
                                        </>
                                      )}
                                      {m.status === 'Published' && (
                                        <button
                                          type="button"
                                          disabled={actionBusyId === m._id}
                                          onClick={() => handleStatusAction(m._id, 'complete')}
                                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-slate-800 py-1 text-[11px] font-semibold text-white transition hover:bg-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-600 disabled:opacity-50 motion-reduce:transition-none"
                                        >
                                          <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                                          Complete
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </CardContent>

                      <div className="border-t border-emerald-100 bg-gradient-to-r from-emerald-50/90 to-teal-50/60 p-3">
                        <div className="flex items-center justify-between gap-1 text-xs font-bold text-emerald-950">
                          <span className="flex items-center gap-1">
                            <Flame className="h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
                            Daily Total
                          </span>
                          <span className="whitespace-nowrap font-mono tabular-nums">
                            {Math.round(nut.calories).toLocaleString('en-IN')} kcal
                          </span>
                        </div>
                        <div className="mt-1.5 grid grid-cols-2 gap-x-2 gap-y-0.5 text-[10px] font-medium tabular-nums text-slate-700">
                          <span>Protein: {nut.protein}g</span>
                          <span>Carbs: {nut.carbohydrates}g</span>
                          <span>Fats: {nut.fats}g</span>
                          <span>Fibre: {nut.fibre}g</span>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}

            {/* ================= MONTH VIEW ================= */}
            {viewMode === 'month' && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <Card className="overflow-hidden rounded-3xl border-slate-200/90 bg-white/95 shadow-sm lg:col-span-2">
                  <CardContent className="nk-table-scroll p-4 sm:p-5">
                    <div className="min-w-[460px]">
                      <div className="grid grid-cols-7 border-b border-slate-100 pb-2 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
                        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                          <div key={d}>{d}</div>
                        ))}
                      </div>
                      <div className="mt-2 grid grid-cols-7 gap-1.5">
                        {monthGridCells.map((cellDate, idx) => {
                          if (!cellDate) {
                            return (
                              <div
                                key={`empty-${idx}`}
                                className="min-h-[5.5rem] rounded-2xl bg-slate-50/50"
                              />
                            );
                          }
                          const key = localToDateKey(cellDate);
                          const dayMenus = menusByDay[key] ?? [];
                          const nut = dailyNutrition[key] ?? ZERO_NUTRITION;
                          const isSelected = key === selectedDayKey;
                          const isToday = Boolean(todayKey) && key === todayKey;

                          return (
                            <button
                              key={key}
                              type="button"
                              onClick={() => setSelectedDayKey(key)}
                              aria-pressed={isSelected}
                              className={`flex min-h-[5.5rem] flex-col justify-between rounded-2xl border p-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 motion-reduce:transition-none ${
                                isSelected
                                  ? 'border-emerald-600 bg-emerald-50/80 ring-2 ring-emerald-500/50'
                                  : isToday
                                    ? 'border-emerald-300 bg-emerald-50/30 hover:border-emerald-500'
                                    : 'border-slate-200/90 bg-white hover:border-emerald-400 hover:bg-emerald-50/20'
                              }`}
                            >
                              <div className="flex w-full items-center justify-between gap-1">
                                <span
                                  className={`text-xs font-bold tabular-nums ${
                                    isToday ? 'text-emerald-800' : 'text-slate-800'
                                  }`}
                                >
                                  {cellDate.getDate()}
                                </span>
                                {dayMenus.length > 0 && (
                                  <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-emerald-800">
                                    {dayMenus.length}
                                  </span>
                                )}
                              </div>

                              {dayMenus.length > 0 ? (
                                <div className="w-full space-y-0.5">
                                  <div className="truncate text-[10px] font-medium text-slate-600">
                                    {dayMenus.map((m) => m.mealType[0]).join(' • ')}
                                  </div>
                                  <div className="font-mono text-[11px] font-bold tabular-nums text-emerald-800">
                                    {Math.round(nut.calories).toLocaleString('en-IN')} kcal
                                  </div>
                                </div>
                              ) : (
                                <span className="text-[10px] text-slate-300">—</span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Selected Day Nutrition & Meals Drawer */}
                <Card className="min-w-0 rounded-3xl border-slate-200/90 bg-white/95 shadow-sm">
                  <CardContent className="space-y-4 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                          Selected Day
                        </div>
                        <div className="break-words text-base font-bold text-slate-900">
                          {formatDisplayDateKey(selectedDayKey)}
                        </div>
                      </div>
                      {canManage && (
                        <Button
                          type="button"
                          size="sm"
                          leftIcon={<Plus className="h-3.5 w-3.5" />}
                          onClick={() => openCreateModal(selectedDayKey)}
                        >
                          Add Meal
                        </Button>
                      )}
                    </div>

                    <div className="space-y-2.5 rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/90 to-teal-50/50 p-4">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-900">
                        <Flame className="h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
                        Daily Nutrition Per Student
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="min-w-0 rounded-xl border border-emerald-100 bg-white p-2.5">
                          <div className="text-slate-500">Calories</div>
                          <div className="font-mono text-sm font-bold tabular-nums text-slate-900">
                            {Math.round(selectedDayNut.calories).toLocaleString('en-IN')} kcal
                          </div>
                        </div>
                        <div className="min-w-0 rounded-xl border border-emerald-100 bg-white p-2.5">
                          <div className="text-slate-500">Protein</div>
                          <div className="font-mono text-sm font-bold tabular-nums text-slate-900">
                            {selectedDayNut.protein} g
                          </div>
                        </div>
                        <div className="min-w-0 rounded-xl border border-emerald-100 bg-white p-2.5">
                          <div className="text-slate-500">Carbohydrates</div>
                          <div className="font-mono text-sm font-bold tabular-nums text-slate-900">
                            {selectedDayNut.carbohydrates} g
                          </div>
                        </div>
                        <div className="min-w-0 rounded-xl border border-emerald-100 bg-white p-2.5">
                          <div className="text-slate-500">Fats / Fibre</div>
                          <div className="font-mono text-sm font-bold tabular-nums text-slate-900">
                            {selectedDayNut.fats}g / {selectedDayNut.fibre}g
                          </div>
                        </div>
                      </div>
                    </div>

                    {selectedDayMenus.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                        No meals scheduled for {formatDisplayDateKey(selectedDayKey)}.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {selectedDayMenus.map((m) => {
                          const mNut = nutritionByMenu[m._id] ?? ZERO_NUTRITION;
                          return (
                            <div
                              key={m._id}
                              className="min-w-0 space-y-1.5 rounded-2xl border border-slate-200/90 bg-slate-50/60 p-3.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-sm font-bold text-slate-900">
                                  {m.mealType}
                                </span>
                                <span
                                  className={`whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusBadge(
                                    m.status
                                  )}`}
                                >
                                  {m.status}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                                <span className="font-medium text-slate-500">
                                  {m.expectedServings.toLocaleString('en-IN')} servings
                                </span>
                                <span className="font-mono font-semibold text-emerald-800">
                                  {Math.round(mNut.calories).toLocaleString('en-IN')} kcal •{' '}
                                  {mNut.protein}g P
                                </span>
                              </div>
                              {m.items.map((it, i) => {
                                const fiId = getFoodItemId(it.foodItem);
                                const fi = foodItemMap.get(fiId);
                                const fallbackName =
                                  typeof it.foodItem === 'object' ? it.foodItem?.name : undefined;
                                const unit =
                                  fi?.servingUnit ||
                                  (typeof it.foodItem === 'object'
                                    ? it.foodItem?.servingUnit
                                    : undefined) ||
                                  'g';
                                return (
                                  <div
                                    key={`${fiId}-${i}`}
                                    className="break-words text-xs text-slate-700"
                                  >
                                    • {fi?.name || fallbackName || 'Food Item'} —{' '}
                                    {it.servingSize}
                                    {unit}
                                  </div>
                                );
                              })}

                              {canManage && (
                                <div className="flex items-center gap-1.5 border-t border-slate-200/70 pt-2">
                                  {m.status === 'Draft' && (
                                    <>
                                      <button
                                        type="button"
                                        disabled={actionBusyId === m._id}
                                        onClick={() => handleStatusAction(m._id, 'publish')}
                                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-700 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:opacity-50 motion-reduce:transition-none"
                                      >
                                        <Send className="h-3 w-3 shrink-0" aria-hidden="true" />
                                        Publish
                                      </button>
                                      <button
                                        type="button"
                                        disabled={actionBusyId === m._id}
                                        onClick={() => setDeleteTarget(m)}
                                        aria-label={`Delete draft ${m.mealType} menu`}
                                        className="rounded-lg border border-rose-200 bg-white p-1.5 text-rose-600 transition hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 motion-reduce:transition-none"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                      </button>
                                    </>
                                  )}
                                  {m.status === 'Published' && (
                                    <button
                                      type="button"
                                      disabled={actionBusyId === m._id}
                                      onClick={() => handleStatusAction(m._id, 'complete')}
                                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-slate-800 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-600 disabled:opacity-50 motion-reduce:transition-none"
                                    >
                                      <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                                      Complete
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            )}

            {/* ================= YEAR VIEW ================= */}
            {viewMode === 'year' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {yearSummary.map((m) => (
                  <button
                    key={m.name}
                    type="button"
                    onClick={() => openMonthFromYear(m.monthIdx)}
                    className="group min-w-0 rounded-3xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
                  >
                    <Card className="h-full rounded-3xl border-slate-200/90 bg-white/95 shadow-sm transition group-hover:border-emerald-400 group-hover:shadow-md motion-reduce:transition-none">
                      <CardContent className="space-y-3 p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-base font-bold text-slate-900">{m.name}</h3>
                          <span className="whitespace-nowrap rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-emerald-900">
                            {m.mealCount.toLocaleString('en-IN')} meal
                            {m.mealCount === 1 ? '' : 's'}
                          </span>
                        </div>

                        <div className="text-xs tabular-nums text-slate-500">
                          {m.plannedDays} active menu day{m.plannedDays === 1 ? '' : 's'}
                        </div>

                        <div className="space-y-1.5 rounded-2xl border border-slate-100 bg-slate-50/90 p-3">
                          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                            Avg Daily Nutrition
                          </div>
                          <div className="flex items-center justify-between gap-2 text-xs font-bold text-emerald-800">
                            <span>Calories</span>
                            <span className="whitespace-nowrap font-mono tabular-nums">
                              {m.avgDaily.calories.toLocaleString('en-IN')} kcal
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-1 pt-1 text-[11px] tabular-nums text-slate-600">
                            <span>Protein: {m.avgDaily.protein}g</span>
                            <span>Carbs: {m.avgDaily.carbohydrates}g</span>
                            <span>Fats: {m.avgDaily.fats}g</span>
                            <span>Fibre: {m.avgDaily.fibre}g</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
                          <UtensilsCrossed className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>Open month calendar →</span>
                        </div>
                      </CardContent>
                    </Card>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* ================= CREATE MEAL PLAN MODAL ================= */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onClick={() => {
            if (!submitting) setIsModalOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-meal-plan-title"
            className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
              <h2 id="create-meal-plan-title" className="text-base font-bold text-slate-900">
                Create Meal Plan
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                disabled={submitting}
                aria-label="Close modal"
                className="rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 motion-reduce:transition-none"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={handleCreateSubmit}
              className="flex-1 space-y-4 overflow-y-auto p-6"
            >
              {formError && (
                <div
                  role="alert"
                  className="break-words rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700"
                >
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="menu-form-date"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Date
                  </label>
                  <input
                    id="menu-form-date"
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="menu-form-type"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Meal Type
                  </label>
                  <select
                    id="menu-form-type"
                    value={formMealType}
                    onChange={(e) => setFormMealType(e.target.value as MealType)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  >
                    {MEAL_ORDER.map((mt) => (
                      <option key={mt} value={mt}>
                        {mt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="menu-form-servings"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Expected Servings
                  </label>
                  <input
                    id="menu-form-servings"
                    type="number"
                    min={1}
                    max={100000}
                    required
                    value={formServings}
                    onChange={(e) => setFormServings(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    Menu Food Items (for Nutrition Calculation)
                  </span>
                  {foodItems.length > 0 && (
                    <button
                      type="button"
                      onClick={handleAddFormItem}
                      className="rounded-sm text-xs font-semibold text-emerald-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                    >
                      + Add Food Item
                    </button>
                  )}
                </div>

                {foodItems.length === 0 ? (
                  <p className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-500">
                    No food items found in Nutrition database yet. You can still save the meal plan now and add food items later.
                  </p>
                ) : formItems.length === 0 ? (
                  <p className="text-xs text-slate-400">No items added yet.</p>
                ) : (
                  <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
                    {formItems.map((row, idx) => {
                      const selectedFi = foodItemMap.get(row.foodItem);
                      return (
                        <div
                          key={row.localKey}
                          className="flex flex-wrap items-center gap-2 sm:flex-nowrap"
                        >
                          <label htmlFor={`menu-fi-${row.localKey}`} className="sr-only">
                            Food item {idx + 1}
                          </label>
                          <select
                            id={`menu-fi-${row.localKey}`}
                            value={row.foodItem}
                            onChange={(e) => {
                              const val = e.target.value;
                              const fi = foodItemMap.get(val);
                              setFormItems((prev) =>
                                prev.map((item) =>
                                  item.localKey === row.localKey
                                    ? {
                                        ...item,
                                        foodItem: val,
                                        servingSize: fi
                                          ? String(fi.servingSize)
                                          : item.servingSize,
                                      }
                                    : item
                                )
                              );
                            }}
                            className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                          >
                            {foodItems.map((fi) => (
                              <option key={fi._id} value={fi._id}>
                                {fi.name} ({fi.calories} kcal / {fi.servingSize}
                                {fi.servingUnit})
                              </option>
                            ))}
                          </select>

                          <label htmlFor={`menu-sz-${row.localKey}`} className="sr-only">
                            Serving size for item {idx + 1} ({selectedFi?.servingUnit || 'g'})
                          </label>
                          <input
                            id={`menu-sz-${row.localKey}`}
                            type="number"
                            min={1}
                            step="any"
                            value={row.servingSize}
                            onChange={(e) =>
                              setFormItems((prev) =>
                                prev.map((item) =>
                                  item.localKey === row.localKey
                                    ? { ...item, servingSize: e.target.value }
                                    : item
                                )
                              )
                            }
                            className="w-24 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs tabular-nums text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                            placeholder={selectedFi?.servingUnit || 'g'}
                          />

                          <button
                            type="button"
                            onClick={() =>
                              setFormItems((prev) =>
                                prev.filter((item) => item.localKey !== row.localKey)
                              )
                            }
                            aria-label={`Remove food item ${idx + 1}`}
                            className="shrink-0 rounded-xl p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 motion-reduce:transition-none"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsModalOpen(false)}
                  disabled={submitting}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? 'Saving...' : 'Save Meal Plan'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= DELETE DRAFT CONFIRMATION MODAL ================= */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onClick={() => {
            if (!actionBusyId) setDeleteTarget(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="menu-delete-title"
            className="w-full max-w-md space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <h2 id="menu-delete-title" className="text-base font-bold text-slate-900">
                Delete Draft Meal Plan?
              </h2>
              <p className="text-sm text-slate-600">
                This will permanently remove the{' '}
                <span className="font-semibold text-slate-900">
                  {deleteTarget.mealType}
                </span>{' '}
                draft on{' '}
                <span className="font-semibold text-slate-900">
                  {formatDisplayDateKey(toDateKey(deleteTarget.date))}
                </span>
                .
              </p>
            </div>
            <div className="flex flex-wrap justify-end gap-2.5 pt-1">
              <Button
                ref={cancelDeleteBtnRef}
                type="button"
                variant="outline"
                disabled={Boolean(actionBusyId)}
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={Boolean(actionBusyId)}
                onClick={handleConfirmDelete}
              >
                {actionBusyId === deleteTarget._id ? 'Deleting...' : 'Delete'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
