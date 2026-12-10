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
} from 'lucide-react';
import { apiClient } from '@/lib/api/client';
import { useRole } from '@/lib/auth/roles';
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

interface MenuItemEntry {
  foodItem: string;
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

function toDateKey(dateInput: string | Date): string {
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

export default function MenusPage() {
  const { hasPermission } = useRole();
  const canManage = hasPermission('manage_menus');

  const [viewMode, setViewMode] = React.useState<ViewMode>('week');
  const [anchorDate, setAnchorDate] = React.useState<Date>(() => new Date());
  const [selectedDayKey, setSelectedDayKey] = React.useState<string>(() =>
    localToDateKey(new Date())
  );

  const [menus, setMenus] = React.useState<MenuRecord[]>([]);
  const [nutritionByMenu, setNutritionByMenu] = React.useState<Record<string, NutrientSummary>>({});
  const [foodItems, setFoodItems] = React.useState<FoodItemRecord[]>([]);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [error, setError] = React.useState<string | null>(null);
  const [actionBusyId, setActionBusyId] = React.useState<string | null>(null);

  // Create modal state
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [formDate, setFormDate] = React.useState<string>(() => localToDateKey(new Date()));
  const [formMealType, setFormMealType] = React.useState<MealType>('Lunch');
  const [formServings, setFormServings] = React.useState<number>(120);
  const [formItems, setFormItems] = React.useState<Array<{ foodItem: string; servingSize: number }>>([]);
  const [submitting, setSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  // Compute date range for current view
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

  // Fetch food items once for dropdowns & display names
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

  // Load menus for active range + fetch nutrition for each menu
  const loadMenus = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // Fetch in pages of 100 so full year views don't truncate
      let page = 1;
      let allMenus: MenuRecord[] = [];
      let totalPages = 1;

      while (page <= totalPages && page <= 10) {
        const res = await apiClient<MenuRecord[]>(
          `/menus?dateFrom=${rangeStart}&dateTo=${rangeEnd}&limit=100&page=${page}`
        );
        const batch = Array.isArray(res.data) ? res.data : [];
        allMenus = allMenus.concat(batch);
        totalPages = res.meta?.totalPages ?? 1;
        page += 1;
      }

      setMenus(allMenus);

      // Fetch per-serving nutrition for each menu in parallel
      const entries = await Promise.all(
        allMenus.map(async (m) => {
          try {
            const nutRes = await apiClient<{ perServing?: NutrientSummary }>(
              `/menus/${m._id}/nutrition`
            );
            return [m._id, nutRes.data?.perServing ?? ZERO_NUTRITION] as const;
          } catch {
            return [m._id, ZERO_NUTRITION] as const;
          }
        })
      );

      const nutMap: Record<string, NutrientSummary> = {};
      for (const [id, nut] of entries) {
        nutMap[id] = nut;
      }
      setNutritionByMenu(nutMap);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load meal plans');
    } finally {
      setLoading(false);
    }
  }, [rangeStart, rangeEnd]);

  React.useEffect(() => {
    loadMenus();
  }, [loadMenus]);

  // Group menus by YYYY-MM-DD and aggregate daily nutrition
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
      nutByDay[key].carbohydrates = round1(nutByDay[key].carbohydrates + (n.carbohydrates || 0));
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

  // Navigation handlers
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

  // Lifecycle actions
  const handleStatusAction = async (menuId: string, action: 'publish' | 'complete') => {
    setActionBusyId(menuId);
    try {
      await apiClient(`/menus/${menuId}/${action}`, { method: 'POST' });
      await loadMenus();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : `Failed to ${action} menu`);
    } finally {
      setActionBusyId(null);
    }
  };

  const handleDeleteMenu = async (menuId: string) => {
    if (!confirm('Delete this draft meal plan?')) return;
    setActionBusyId(menuId);
    try {
      await apiClient(`/menus/${menuId}`, { method: 'DELETE' });
      await loadMenus();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to delete menu');
    } finally {
      setActionBusyId(null);
    }
  };

  // Modal helpers
  const openCreateModal = (prefillDate?: string) => {
    setFormDate(prefillDate || selectedDayKey || localToDateKey(new Date()));
    setFormMealType('Lunch');
    setFormServings(120);
    setFormItems(
      foodItems.length > 0
        ? [{ foodItem: foodItems[0]._id, servingSize: foodItems[0].servingSize || 100 }]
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
      { foodItem: first._id, servingSize: first.servingSize || 100 },
    ]);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    try {
      await apiClient('/menus', {
        method: 'POST',
        body: JSON.stringify({
          date: formDate,
          mealType: formMealType,
          expectedServings: Number(formServings),
          items: formItems.filter((i) => i.foodItem && i.servingSize > 0),
        }),
      });
      setIsModalOpen(false);
      setSelectedDayKey(formDate);
      await loadMenus();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Could not create meal plan');
    } finally {
      setSubmitting(false);
    }
  };

  const statusBadge = (status: MenuStatus) => {
    if (status === 'Published')
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (status === 'Completed')
      return 'bg-slate-100 text-slate-700 border-slate-200';
    return 'bg-amber-50 text-amber-700 border-amber-200';
  };

  // Week days array (Mon-Sun)
  const weekDays = React.useMemo(() => {
    const ws = startOfWeek(anchorDate);
    return Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  }, [anchorDate]);

  // Month grid cells (padded to Monday start)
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

  // Year monthly rollups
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Menu Management & Nutrition Calendar
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            View weekly, monthly, and yearly meal plans with daily per-student nutrition totals.
          </p>
        </div>

        {canManage && (
          <Button leftIcon={<Plus className="w-4 h-4" />} onClick={() => openCreateModal()}>
            Create Meal Plan
          </Button>
        )}
      </div>

      {/* Calendar Controls Bar */}
      <Card>
        <CardContent className="p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
          {/* View Switcher */}
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
            {(['week', 'month', 'year'] as ViewMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md capitalize transition ${
                  viewMode === mode
                    ? 'bg-emerald-700 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          {/* Date Navigation */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrev}
              className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700"
              aria-label="Previous period"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="min-w-[190px] text-center font-semibold text-sm text-slate-900 flex items-center justify-center gap-1.5">
              <CalendarIcon className="w-4 h-4 text-emerald-700" />
              <span>{headerLabel}</span>
            </div>
            <button
              type="button"
              onClick={handleNext}
              className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700"
              aria-label="Next period"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleToday}
              className="ml-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700"
            >
              Today
            </button>
          </div>

          {/* Summary pill */}
          <div className="text-xs text-slate-500">
            Showing <span className="font-semibold text-slate-900">{menus.length}</span> meal plans
          </div>
        </CardContent>
      </Card>

      {/* Error banner */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Loading state */}
      {loading ? (
        <Card>
          <CardContent className="p-12 flex flex-col items-center justify-center text-slate-500 gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-emerald-700" />
            <span className="text-sm">Loading meal plans and nutrition totals...</span>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* ================= WEEK VIEW ================= */}
          {viewMode === 'week' && (
            <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
              {weekDays.map((dayObj) => {
                const dayKey = localToDateKey(dayObj);
                const dayMenus = menusByDay[dayKey] ?? [];
                const nut = dailyNutrition[dayKey] ?? ZERO_NUTRITION;
                const isToday = dayKey === localToDateKey(new Date());

                return (
                  <Card
                    key={dayKey}
                    className={`flex flex-col justify-between ${
                      isToday ? 'ring-2 ring-emerald-600' : ''
                    }`}
                  >
                    <CardContent className="p-3 space-y-3">
                      {/* Day Header */}
                      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                        <div>
                          <div className="text-[11px] font-medium uppercase text-slate-400">
                            {dayObj.toLocaleDateString('en-IN', { weekday: 'short' })}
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
                            className="p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-emerald-700"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      {/* Meals list */}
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
                                className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 space-y-1.5"
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-xs font-semibold text-slate-900">
                                    {m.mealType}
                                  </span>
                                  <span
                                    className={`text-[10px] px-1.5 py-0.5 rounded border font-medium ${statusBadge(
                                      m.status
                                    )}`}
                                  >
                                    {m.status}
                                  </span>
                                </div>

                                <div className="text-[11px] text-slate-500">
                                  {m.expectedServings} servings • {m.items.length} item
                                  {m.items.length === 1 ? '' : 's'}
                                </div>

                                {m.items.length > 0 && (
                                  <ul className="text-[11px] text-slate-700 space-y-0.5">
                                    {m.items.map((it, idx) => {
                                      const fi = foodItemMap.get(String(it.foodItem));
                                      return (
                                        <li key={idx} className="truncate">
                                          • {fi ? fi.name : 'Food item'} ({it.servingSize}g)
                                        </li>
                                      );
                                    })}
                                  </ul>
                                )}

                                <div className="text-[11px] font-medium text-emerald-800 pt-1">
                                  {Math.round(mNut.calories)} kcal • {mNut.protein}g P
                                </div>

                                {canManage && (
                                  <div className="flex items-center gap-1 pt-1 border-t border-slate-200/70">
                                    {m.status === 'Draft' && (
                                      <>
                                        <button
                                          type="button"
                                          disabled={actionBusyId === m._id}
                                          onClick={() => handleStatusAction(m._id, 'publish')}
                                          className="flex-1 inline-flex items-center justify-center gap-1 text-[11px] py-1 rounded bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-50"
                                        >
                                          <Send className="w-3 h-3" /> Publish
                                        </button>
                                        <button
                                          type="button"
                                          disabled={actionBusyId === m._id}
                                          onClick={() => handleDeleteMenu(m._id)}
                                          className="p-1 rounded text-slate-400 hover:text-red-600 hover:bg-red-50"
                                          title="Delete draft"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </>
                                    )}
                                    {m.status === 'Published' && (
                                      <button
                                        type="button"
                                        disabled={actionBusyId === m._id}
                                        onClick={() => handleStatusAction(m._id, 'complete')}
                                        className="flex-1 inline-flex items-center justify-center gap-1 text-[11px] py-1 rounded bg-slate-800 text-white hover:bg-slate-900 disabled:opacity-50"
                                      >
                                        <CheckCircle2 className="w-3 h-3" /> Complete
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

                    {/* Daily Nutrition Footer */}
                    <div className="bg-emerald-50/70 border-t border-emerald-100 p-2.5 rounded-b-xl">
                      <div className="flex items-center justify-between text-xs font-bold text-emerald-900">
                        <span className="flex items-center gap-1">
                          <Flame className="w-3.5 h-3.5 text-orange-500" />
                          Daily Total
                        </span>
                        <span>{Math.round(nut.calories)} kcal</span>
                      </div>
                      <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 mt-1.5 text-[10px] text-slate-700">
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
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Calendar Grid */}
              <Card className="lg:col-span-2">
                <CardContent className="p-4">
                  <div className="grid grid-cols-7 text-center text-xs font-semibold text-slate-500 pb-2 border-b border-slate-100">
                    {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                      <div key={d}>{d}</div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-1.5 mt-2">
                    {monthGridCells.map((cellDate, idx) => {
                      if (!cellDate) {
                        return <div key={`empty-${idx}`} className="h-24 rounded-lg bg-slate-50/50" />;
                      }
                      const key = localToDateKey(cellDate);
                      const dayMenus = menusByDay[key] ?? [];
                      const nut = dailyNutrition[key] ?? ZERO_NUTRITION;
                      const isSelected = key === selectedDayKey;

                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setSelectedDayKey(key)}
                          className={`h-24 p-2 rounded-lg border text-left flex flex-col justify-between transition ${
                            isSelected
                              ? 'border-emerald-600 bg-emerald-50/60 ring-1 ring-emerald-600'
                              : 'border-slate-200 hover:border-emerald-400 bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between w-full">
                            <span className="text-xs font-bold text-slate-800">
                              {cellDate.getDate()}
                            </span>
                            {dayMenus.length > 0 && (
                              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-800 font-medium">
                                {dayMenus.length}
                              </span>
                            )}
                          </div>

                          {dayMenus.length > 0 ? (
                            <div className="space-y-0.5 w-full">
                              <div className="text-[10px] truncate text-slate-600">
                                {dayMenus.map((m) => m.mealType[0]).join(' • ')}
                              </div>
                              <div className="text-[11px] font-semibold text-emerald-800">
                                {Math.round(nut.calories)} kcal
                              </div>
                            </div>
                          ) : (
                            <span className="text-[10px] text-slate-300">—</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>

              {/* Selected Day Nutrition & Meals Drawer */}
              <Card>
                <CardContent className="p-4 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                      <div className="text-xs text-slate-500">Selected Day</div>
                      <div className="text-base font-bold text-slate-900">{selectedDayKey}</div>
                    </div>
                    {canManage && (
                      <Button
                        size="sm"
                        leftIcon={<Plus className="w-3.5 h-3.5" />}
                        onClick={() => openCreateModal(selectedDayKey)}
                      >
                        Add Meal
                      </Button>
                    )}
                  </div>

                  {/* Daily Nutrition Summary Box */}
                  <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-3.5 space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-emerald-900">
                      Daily Nutrition Per Student
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="bg-white rounded-lg p-2 border border-emerald-100">
                        <div className="text-slate-500">Calories</div>
                        <div className="text-sm font-bold text-slate-900">
                          {Math.round(selectedDayNut.calories)} kcal
                        </div>
                      </div>
                      <div className="bg-white rounded-lg p-2 border border-emerald-100">
                        <div className="text-slate-500">Protein</div>
                        <div className="text-sm font-bold text-slate-900">
                          {selectedDayNut.protein} g
                        </div>
                      </div>
                      <div className="bg-white rounded-lg p-2 border border-emerald-100">
                        <div className="text-slate-500">Carbohydrates</div>
                        <div className="text-sm font-bold text-slate-900">
                          {selectedDayNut.carbohydrates} g
                        </div>
                      </div>
                      <div className="bg-white rounded-lg p-2 border border-emerald-100">
                        <div className="text-slate-500">Fats / Fibre</div>
                        <div className="text-sm font-bold text-slate-900">
                          {selectedDayNut.fats}g / {selectedDayNut.fibre}g
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Meals for Selected Day */}
                  {selectedDayMenus.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400">
                      No meals scheduled for {selectedDayKey}.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {selectedDayMenus.map((m) => (
                        <div
                          key={m._id}
                          className="rounded-lg border border-slate-200 p-3 space-y-1.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-sm text-slate-900">
                              {m.mealType}
                            </span>
                            <span
                              className={`text-[11px] px-2 py-0.5 rounded border font-medium ${statusBadge(
                                m.status
                              )}`}
                            >
                              {m.status}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500">
                            {m.expectedServings} servings
                          </div>
                          {m.items.map((it, i) => {
                            const fi = foodItemMap.get(String(it.foodItem));
                            return (
                              <div key={i} className="text-xs text-slate-700">
                                • {fi ? fi.name : 'Food Item'} — {it.servingSize}g
                              </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* ================= YEAR VIEW ================= */}
          {viewMode === 'year' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {yearSummary.map((m) => (
                <Card
                  key={m.name}
                  className="hover:border-emerald-400 transition cursor-pointer"
                  onClick={() => {
                    setAnchorDate(new Date(anchorDate.getFullYear(), m.monthIdx, 1));
                    setViewMode('month');
                  }}
                >
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-slate-900">{m.name}</h3>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium">
                        {m.mealCount} meals
                      </span>
                    </div>

                    <div className="text-xs text-slate-500">
                      {m.plannedDays} active menu day{m.plannedDays === 1 ? '' : 's'}
                    </div>

                    <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100 space-y-1">
                      <div className="text-[11px] font-semibold text-slate-600">
                        Avg Daily Nutrition
                      </div>
                      <div className="flex items-center justify-between text-xs font-bold text-emerald-800">
                        <span>Calories</span>
                        <span>{m.avgDaily.calories} kcal</span>
                      </div>
                      <div className="grid grid-cols-2 gap-1 text-[11px] text-slate-600 pt-1">
                        <span>Protein: {m.avgDaily.protein}g</span>
                        <span>Carbs: {m.avgDaily.carbohydrates}g</span>
                        <span>Fats: {m.avgDaily.fats}g</span>
                        <span>Fibre: {m.avgDaily.fibre}g</span>
                      </div>
                    </div>

                    <div className="text-[11px] font-medium text-emerald-700 flex items-center gap-1">
                      <UtensilsCrossed className="w-3 h-3" /> Click to open month calendar →
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      {/* ================= CREATE MEAL PLAN MODAL ================= */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full shadow-xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h2 className="font-bold text-slate-900">Create Meal Plan</h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-5 space-y-4">
              {formError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Meal Type</label>
                  <select
                    value={formMealType}
                    onChange={(e) => setFormMealType(e.target.value as MealType)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {MEAL_ORDER.map((mt) => (
                      <option key={mt} value={mt}>
                        {mt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Expected Servings
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100000}
                    required
                    value={formServings}
                    onChange={(e) => setFormServings(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Food Items */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-700">
                    Menu Food Items (for Nutrition Calculation)
                  </label>
                  {foodItems.length > 0 && (
                    <button
                      type="button"
                      onClick={handleAddFormItem}
                      className="text-xs font-medium text-emerald-700 hover:underline"
                    >
                      + Add Food Item
                    </button>
                  )}
                </div>

                {foodItems.length === 0 ? (
                  <p className="text-xs text-slate-500 bg-slate-50 p-3 rounded-lg border border-slate-200">
                    No food items found in Nutrition database yet. You can still save the meal plan
                    now and add food items later.
                  </p>
                ) : formItems.length === 0 ? (
                  <p className="text-xs text-slate-400">No items added yet.</p>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {formItems.map((row, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <select
                          value={row.foodItem}
                          onChange={(e) => {
                            const val = e.target.value;
                            const fi = foodItemMap.get(val);
                            setFormItems((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? {
                                      foodItem: val,
                                      servingSize: fi?.servingSize || item.servingSize,
                                    }
                                  : item
                              )
                            );
                          }}
                          className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        >
                          {foodItems.map((fi) => (
                            <option key={fi._id} value={fi._id}>
                              {fi.name} ({fi.calories} kcal / {fi.servingSize}
                              {fi.servingUnit})
                            </option>
                          ))}
                        </select>

                        <input
                          type="number"
                          min={1}
                          step="any"
                          value={row.servingSize}
                          onChange={(e) =>
                            setFormItems((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, servingSize: Number(e.target.value) }
                                  : item
                              )
                            )
                          }
                          className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                          placeholder="grams"
                        />

                        <button
                          type="button"
                          onClick={() =>
                            setFormItems((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1.5 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsModalOpen(false)}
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
    </div>
  );
}
