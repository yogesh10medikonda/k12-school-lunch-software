import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  Flame,
  PackageCheck,
  Plus,
  Search,
  Send,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Radius, Spacing, Theme } from '@/constants/theme';
import { listIngredients } from '@/features/inventory/api';
import type { Ingredient } from '@/features/inventory/types';
import {
  completeMenu,
  createMenu,
  deleteMenu,
  duplicateMenu,
  getDailyMenus,
  getMenuById,
  getMenuNutrition,
  getMenuRequirements,
  getWeeklyMenus,
  listFoodItems,
  listMenus,
  publishMenu,
  updateMenu,
} from '@/features/menus/api';
import { menuFormSchema } from '@/features/menus/schemas';
import {
  MEAL_TYPES,
  MENU_STATUSES,
  type CalendarMenuEntry,
  type FoodItemOption,
  type MealType,
  type MenuInput,
  type MenuNutritionResponse,
  type MenuRecord,
  type MenuRequirementsResponse,
  type MenuStatus,
} from '@/features/menus/types';
import { AppApiError } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/AuthContext';
import { formatDateKey, formatDisplayDate } from '@/lib/date';

type ViewMode = 'weekly' | 'daily' | 'all';
type StatusFilter = 'all' | MenuStatus;

interface DisplayMenuRow {
  _id: string;
  dateKey: string;
  mealType: MealType;
  status: MenuStatus;
  expectedServings: number;
  foodNames: string[];
  itemCount: number;
}

interface FormIngredientRow {
  localKey: string;
  ingredientId: string;
  ingredientName: string;
  quantityPerServing: string;
  unit: string;
}

interface FormMenuItemRow {
  localKey: string;
  foodItemId: string;
  foodItemName: string;
  servingSize: string;
  ingredients: FormIngredientRow[];
}

type PickerTarget =
  | { kind: 'food'; itemIndex: number }
  | { kind: 'ingredient'; itemIndex: number; ingIndex: number }
  | null;

let localSeq = 0;
function nextKey(prefix: string): string {
  localSeq += 1;
  return `${prefix}-${Date.now()}-${localSeq}`;
}

function addDays(d: Date, days: number): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  copy.setDate(copy.getDate() + days);
  return copy;
}

function startOfWeek(d: Date): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = copy.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return copy;
}

function toMenuDateKey(value: string): string {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value.trim());
  if (match) return match[1];
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return formatDateKey(d);
}

function flattenCalendarEntries(
  dateKey: string,
  grouped: Record<MealType, CalendarMenuEntry[]>
): DisplayMenuRow[] {
  const rows: DisplayMenuRow[] = [];
  for (const meal of MEAL_TYPES) {
    const entries = grouped[meal] ?? [];
    for (const entry of entries) {
      rows.push({
        _id: entry._id,
        dateKey,
        mealType: entry.mealType,
        status: entry.status,
        expectedServings: entry.expectedServings,
        foodNames: entry.foodItems ?? [],
        itemCount: entry.foodItems?.length ?? 0,
      });
    }
  }
  return rows;
}

function formatNum(n: number | undefined | null): string {
  const safe = typeof n === 'number' && Number.isFinite(n) ? n : 0;
  return safe.toLocaleString('en-IN');
}

export default function MenusScreen() {
  const { hasPermission } = useAuth();
  const canView = hasPermission('view_menus');
  const canManage = hasPermission('manage_menus');
  const canPublish = hasPermission('publish_menus');

  const [viewMode, setViewMode] = useState<ViewMode>('weekly');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());

  const [rows, setRows] = useState<DisplayMenuRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Catalog options for form pickers
  const [foodItems, setFoodItems] = useState<FoodItemOption[]>([]);
  const [ingredientsCatalog, setIngredientsCatalog] = useState<Ingredient[]>([]);

  // Requirements Modal
  const [reqModalOpen, setReqModalOpen] = useState(false);
  const [reqLoading, setReqLoading] = useState(false);
  const [reqError, setReqError] = useState<string | null>(null);
  const [reqData, setReqData] = useState<MenuRequirementsResponse | null>(null);
  const [reqTitle, setReqTitle] = useState('');

  // Nutrition Modal
  const [nutModalOpen, setNutModalOpen] = useState(false);
  const [nutLoading, setNutLoading] = useState(false);
  const [nutError, setNutError] = useState<string | null>(null);
  const [nutData, setNutData] = useState<MenuNutritionResponse | null>(null);
  const [nutTitle, setNutTitle] = useState('');

  // Create / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingMenu, setEditingMenu] = useState<MenuRecord | null>(null);
  const [formDate, setFormDate] = useState(() => formatDateKey(new Date()));
  const [formMealType, setFormMealType] = useState<MealType>('Lunch');
  const [formServings, setFormServings] = useState('100');
  const [formConfirmPublished, setFormConfirmPublished] = useState(false);
  const [formItems, setFormItems] = useState<FormMenuItemRow[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formLoadingDetail, setFormLoadingDetail] = useState(false);

  // Searchable Picker Modal for FoodItems & Ingredients
  const [pickerTarget, setPickerTarget] = useState<PickerTarget>(null);
  const [pickerSearch, setPickerSearch] = useState('');

  const mountedRef = useRef(true);

  const weekStartKey = useMemo(
    () => formatDateKey(startOfWeek(anchorDate)),
    [anchorDate]
  );
  const dailyDateKey = useMemo(() => formatDateKey(anchorDate), [anchorDate]);

  const loadMenusData = useCallback(
    async (isRefresh = false) => {
      if (!canView) {
        setLoading(false);
        return;
      }
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setLoadError(null);

      try {
        if (viewMode === 'weekly') {
          const res = await getWeeklyMenus(weekStartKey);
          if (!mountedRef.current) return;
          const days = res.data?.days ?? [];
          const flattened = days.flatMap((day) =>
            flattenCalendarEntries(day.date, day.menus)
          );
          setRows(flattened);
        } else if (viewMode === 'daily') {
          const res = await getDailyMenus(dailyDateKey);
          if (!mountedRef.current) return;
          const grouped = res.data?.menus ?? {
            Breakfast: [],
            Lunch: [],
            Snack: [],
          };
          setRows(flattenCalendarEntries(dailyDateKey, grouped));
        } else {
          const res = await listMenus({ limit: 100 });
          if (!mountedRef.current) return;
          const list = Array.isArray(res.data) ? res.data : [];
          setRows(
            list.map((m) => ({
              _id: m._id,
              dateKey: toMenuDateKey(m.date),
              mealType: m.mealType,
              status: m.status,
              expectedServings: m.expectedServings,
              foodNames: (m.items ?? [])
                .map((it) =>
                  typeof it.foodItem === 'object' ? it.foodItem?.name : undefined
                )
                .filter((n): n is string => Boolean(n)),
              itemCount: m.items?.length ?? 0,
            }))
          );
        }
      } catch (err) {
        if (!mountedRef.current) return;
        setLoadError(
          err instanceof AppApiError || err instanceof Error
            ? err.message
            : 'Failed to load menus.'
        );
      } finally {
        if (mountedRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [canView, viewMode, weekStartKey, dailyDateKey]
  );

  useEffect(() => {
    mountedRef.current = true;
    void loadMenusData(false);
    return () => {
      mountedRef.current = false;
    };
  }, [loadMenusData]);

  const ensureCatalogsLoaded = useCallback(async () => {
    if (foodItems.length > 0 && ingredientsCatalog.length > 0) return;
    const [foodRes, ingRes] = await Promise.allSettled([
      listFoodItems(),
      listIngredients({ limit: 100 }),
    ]);
    if (foodRes.status === 'fulfilled' && Array.isArray(foodRes.value.data)) {
      setFoodItems(foodRes.value.data);
    }
    if (ingRes.status === 'fulfilled' && Array.isArray(ingRes.value.data)) {
      setIngredientsCatalog(ingRes.value.data);
    }
  }, [foodItems.length, ingredientsCatalog.length]);

  const filteredRows = useMemo(() => {
    if (statusFilter === 'all') return rows;
    return rows.filter((r) => r.status === statusFilter);
  }, [rows, statusFilter]);

  const stepPeriod = (dir: -1 | 1) => {
    const delta = viewMode === 'weekly' ? dir * 7 : dir;
    setAnchorDate((prev) => addDays(prev, delta));
  };

  // -------------------------------------------------------------------------
  // Detail Modals: Requirements & Nutrition
  // -------------------------------------------------------------------------

  const openRequirements = async (row: DisplayMenuRow) => {
    setReqTitle(`${row.mealType} • ${formatDisplayDate(row.dateKey)}`);
    setReqData(null);
    setReqError(null);
    setReqModalOpen(true);
    setReqLoading(true);
    try {
      const res = await getMenuRequirements(row._id);
      setReqData(res.data);
    } catch (err) {
      setReqError(
        err instanceof AppApiError || err instanceof Error
          ? err.message
          : 'Failed to load ingredient requirements.'
      );
    } finally {
      setReqLoading(false);
    }
  };

  const openNutrition = async (row: DisplayMenuRow) => {
    setNutTitle(`${row.mealType} • ${formatDisplayDate(row.dateKey)}`);
    setNutData(null);
    setNutError(null);
    setNutModalOpen(true);
    setNutLoading(true);
    try {
      const res = await getMenuNutrition(row._id);
      setNutData(res.data);
    } catch (err) {
      setNutError(
        err instanceof AppApiError || err instanceof Error
          ? err.message
          : 'Failed to load menu nutrition.'
      );
    } finally {
      setNutLoading(false);
    }
  };

  // -------------------------------------------------------------------------
  // Create / Edit Menu Modal
  // -------------------------------------------------------------------------

  const openCreateModal = () => {
    setEditingMenu(null);
    setFormDate(viewMode === 'daily' ? dailyDateKey : formatDateKey(new Date()));
    setFormMealType('Lunch');
    setFormServings('100');
    setFormConfirmPublished(false);
    setFormItems([]);
    setFormError(null);
    setFormOpen(true);
    void ensureCatalogsLoaded();
  };

  const openEditModal = async (row: DisplayMenuRow) => {
    if (row.status === 'Completed') {
      Alert.alert('Read-Only Menu', 'Completed menus cannot be edited.');
      return;
    }

    setFormError(null);
    setFormConfirmPublished(false);
    setFormOpen(true);
    setFormLoadingDetail(true);

    try {
      const [, menuRes] = await Promise.all([
        ensureCatalogsLoaded(),
        getMenuById(row._id),
      ]);
      const full = menuRes.data;
      setEditingMenu(full);
      setFormDate(toMenuDateKey(full.date));
      setFormMealType(full.mealType);
      setFormServings(String(full.expectedServings));
      setFormItems(
        (full.items ?? []).map((it) => {
          const foodObj = typeof it.foodItem === 'object' ? it.foodItem : null;
          const foodId = foodObj?._id ?? String(it.foodItem ?? '');
          return {
            localKey: nextKey('item'),
            foodItemId: foodId,
            foodItemName: foodObj?.name || 'Selected Food Item',
            servingSize: String(it.servingSize),
            ingredients: (it.ingredients ?? []).map((line) => {
              const ingObj =
                typeof line.ingredient === 'object' ? line.ingredient : null;
              return {
                localKey: nextKey('ing'),
                ingredientId: ingObj?._id ?? String(line.ingredient ?? ''),
                ingredientName: ingObj?.name || 'Selected Ingredient',
                quantityPerServing: String(line.quantityPerServing),
                unit: line.unit || ingObj?.unit || 'g',
              };
            }),
          };
        })
      );
    } catch (err) {
      setFormError(
        err instanceof AppApiError || err instanceof Error
          ? err.message
          : 'Failed to load menu details.'
      );
    } finally {
      setFormLoadingDetail(false);
    }
  };

  const addMenuItemRow = () => {
    setFormItems((prev) => [
      ...prev,
      {
        localKey: nextKey('item'),
        foodItemId: '',
        foodItemName: '',
        servingSize: '150',
        ingredients: [],
      },
    ]);
  };

  const removeMenuItemRow = (itemIndex: number) => {
    setFormItems((prev) => prev.filter((_, idx) => idx !== itemIndex));
  };

  const addIngredientLine = (itemIndex: number) => {
    setFormItems((prev) =>
      prev.map((item, idx) =>
        idx === itemIndex
          ? {
              ...item,
              ingredients: [
                ...item.ingredients,
                {
                  localKey: nextKey('ing'),
                  ingredientId: '',
                  ingredientName: '',
                  quantityPerServing: '10',
                  unit: 'g',
                },
              ],
            }
          : item
      )
    );
  };

  const removeIngredientLine = (itemIndex: number, ingIndex: number) => {
    setFormItems((prev) =>
      prev.map((item, idx) =>
        idx === itemIndex
          ? {
              ...item,
              ingredients: item.ingredients.filter((_, i) => i !== ingIndex),
            }
          : item
      )
    );
  };

  const handleSaveMenu = async () => {
    if (formSubmitting) return;
    setFormError(null);

    const payloadCandidate: MenuInput = {
      date: formDate.trim(),
      mealType: formMealType,
      expectedServings: Number(formServings),
      items: formItems.map((it) => ({
        foodItem: it.foodItemId,
        servingSize: Number(it.servingSize),
        ingredients: it.ingredients.map((l) => ({
          ingredient: l.ingredientId,
          quantityPerServing: Number(l.quantityPerServing),
          unit: l.unit.trim(),
        })),
      })),
      ...(editingMenu?.status === 'Published'
        ? { confirmPublishedEdit: formConfirmPublished }
        : {}),
    };

    const parsed = menuFormSchema.safeParse(payloadCandidate);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Invalid menu details.');
      return;
    }

    if (editingMenu?.status === 'Published' && !formConfirmPublished) {
      setFormError(
        'Enable "Confirm editing Published menu" before saving changes.'
      );
      return;
    }

    setFormSubmitting(true);
    try {
      if (editingMenu) {
        await updateMenu(editingMenu._id, parsed.data);
        setActionMessage(
          `Updated ${parsed.data.mealType} menu for ${formatDisplayDate(parsed.data.date)}.`
        );
      } else {
        await createMenu(parsed.data);
        setActionMessage(
          `Created ${parsed.data.mealType} menu for ${formatDisplayDate(parsed.data.date)}.`
        );
      }
      setFormOpen(false);
      await loadMenusData(true);
    } catch (err) {
      setFormError(
        err instanceof AppApiError || err instanceof Error
          ? err.message
          : 'Could not save menu.'
      );
    } finally {
      setFormSubmitting(false);
    }
  };

  // -------------------------------------------------------------------------
  // Quick Actions: Duplicate / Publish / Complete / Delete
  // -------------------------------------------------------------------------

  const handleDuplicate = async (row: DisplayMenuRow) => {
    if (busyId) return;
    setBusyId(row._id);
    setLoadError(null);
    try {
      await duplicateMenu(row._id);
      setActionMessage(`Duplicated ${row.mealType} menu as Draft.`);
      await loadMenusData(true);
    } catch (err) {
      setLoadError(
        err instanceof AppApiError || err instanceof Error
          ? err.message
          : 'Could not duplicate menu.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handlePublish = async (row: DisplayMenuRow) => {
    if (busyId) return;
    setBusyId(row._id);
    setLoadError(null);
    try {
      await publishMenu(row._id);
      setActionMessage(
        `Published ${row.mealType} menu (${formatDisplayDate(row.dateKey)}).`
      );
      await loadMenusData(true);
    } catch (err) {
      setLoadError(
        err instanceof AppApiError || err instanceof Error
          ? err.message
          : 'Could not publish menu.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleComplete = (row: DisplayMenuRow) => {
    Alert.alert(
      'Mark Menu Completed',
      `Mark ${row.mealType} on ${formatDisplayDate(row.dateKey)} as Completed? Completed menus cannot be edited or deleted.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Complete',
          onPress: () => {
            void (async () => {
              setBusyId(row._id);
              setLoadError(null);
              try {
                await completeMenu(row._id);
                setActionMessage(`Completed ${row.mealType} menu.`);
                await loadMenusData(true);
              } catch (err) {
                setLoadError(
                  err instanceof AppApiError || err instanceof Error
                    ? err.message
                    : 'Could not complete menu.'
                );
              } finally {
                setBusyId(null);
              }
            })();
          },
        },
      ]
    );
  };

  const handleDelete = (row: DisplayMenuRow) => {
    Alert.alert(
      'Delete Menu',
      `Delete ${row.mealType} menu for ${formatDisplayDate(row.dateKey)}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setBusyId(row._id);
              setLoadError(null);
              try {
                await deleteMenu(row._id);
                setActionMessage(`Deleted ${row.mealType} menu.`);
                await loadMenusData(true);
              } catch (err) {
                setLoadError(
                  err instanceof AppApiError || err instanceof Error
                    ? err.message
                    : 'Could not delete menu.'
                );
              } finally {
                setBusyId(null);
              }
            })();
          },
        },
      ]
    );
  };

  // -------------------------------------------------------------------------
  // Render helpers
  // -------------------------------------------------------------------------

  const renderMenuCard = ({ item }: { item: DisplayMenuRow }) => {
    const isPublished = item.status === 'Published';
    const isCompleted = item.status === 'Completed';
    const isDraft = item.status === 'Draft';
    const isBusy = busyId === item._id;

    return (
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <View style={styles.cardTitleGroup}>
            <Text style={styles.cardTitle}>
              {item.mealType} • {formatDisplayDate(item.dateKey)}
            </Text>
            <Text style={styles.cardSubtitle}>
              {formatNum(item.expectedServings)} servings •{' '}
              {item.foodNames.length > 0
                ? item.foodNames.join(', ')
                : `${item.itemCount} ${item.itemCount === 1 ? 'item' : 'items'}`}
            </Text>
          </View>

          <View
            style={[
              styles.pill,
              isPublished
                ? styles.pillMint
                : isCompleted
                  ? styles.pillSky
                  : styles.pillWarning,
            ]}
          >
            <Text
              style={[
                styles.pillText,
                isPublished
                  ? styles.pillTextMint
                  : isCompleted
                    ? styles.pillTextSky
                    : styles.pillTextWarning,
              ]}
            >
              {item.status}
            </Text>
          </View>
        </View>

        <View style={styles.cardActions}>
          <Pressable
            onPress={() => void openRequirements(item)}
            style={styles.secondaryChipBtn}
          >
            <PackageCheck size={13} color={Theme.mint} />
            <Text style={styles.secondaryChipText}>Stock Req</Text>
          </Pressable>

          <Pressable
            onPress={() => void openNutrition(item)}
            style={styles.secondaryChipBtn}
          >
            <Flame size={13} color={Theme.warning} />
            <Text style={styles.secondaryChipText}>Nutrition</Text>
          </Pressable>

          {canManage && !isCompleted ? (
            <Pressable
              onPress={() => void openEditModal(item)}
              style={styles.iconBtn}
              accessibilityLabel="Edit menu"
            >
              <Edit3 size={14} color={Theme.textSecondary} />
            </Pressable>
          ) : null}

          {canManage ? (
            <Pressable
              onPress={() => void handleDuplicate(item)}
              disabled={isBusy}
              style={styles.iconBtn}
              accessibilityLabel="Duplicate menu"
            >
              <Copy size={14} color={Theme.textSecondary} />
            </Pressable>
          ) : null}

          {canPublish && isDraft ? (
            <Pressable
              onPress={() => void handlePublish(item)}
              disabled={isBusy}
              style={styles.mintActionBtn}
            >
              <Send size={12} color={Theme.onMint} />
              <Text style={styles.mintActionText}>Publish</Text>
            </Pressable>
          ) : null}

          {canPublish && isPublished ? (
            <Pressable
              onPress={() => handleComplete(item)}
              disabled={isBusy}
              style={styles.skyActionBtn}
            >
              <CheckCircle2 size={12} color={Theme.sky} />
              <Text style={styles.skyActionText}>Complete</Text>
            </Pressable>
          ) : null}

          {canManage && !isCompleted ? (
            <Pressable
              onPress={() => handleDelete(item)}
              disabled={isBusy}
              style={styles.dangerIconBtn}
              accessibilityLabel="Delete menu"
            >
              <Trash2 size={14} color={Theme.danger} />
            </Pressable>
          ) : null}
        </View>
      </View>
    );
  };

  const periodLabel = useMemo(() => {
    if (viewMode === 'weekly') {
      const start = startOfWeek(anchorDate);
      const end = addDays(start, 6);
      return `${formatDisplayDate(formatDateKey(start))} – ${formatDisplayDate(
        formatDateKey(end)
      )}`;
    }
    if (viewMode === 'daily') {
      return formatDisplayDate(dailyDateKey);
    }
    return 'All Planned Menus';
  }, [viewMode, anchorDate, dailyDateKey]);

  const listHeader = (
    <View style={styles.headerContainer}>
      <View style={styles.topRow}>
        <View style={styles.flex}>
          <Text style={styles.eyebrow}>MEAL CALENDAR</Text>
          <Text style={styles.screenTitle}>Weekly Menus</Text>
        </View>

        {canManage ? (
          <Pressable
            onPress={openCreateModal}
            style={({ pressed }) => [
              styles.addButton,
              pressed ? styles.addButtonPressed : null,
            ]}
          >
            <Plus size={16} color={Theme.onMint} />
            <Text style={styles.addButtonText}>New Menu</Text>
          </Pressable>
        ) : null}
      </View>

      {/* View Mode Segmented Control */}
      <View style={styles.segmentRow}>
        {(['weekly', 'daily', 'all'] as ViewMode[]).map((mode) => {
          const active = viewMode === mode;
          return (
            <Pressable
              key={mode}
              onPress={() => setViewMode(mode)}
              style={[styles.segmentBtn, active ? styles.segmentBtnActive : null]}
            >
              <Text
                style={[
                  styles.segmentText,
                  active ? styles.segmentTextActive : null,
                ]}
              >
                {mode === 'weekly'
                  ? 'Weekly'
                  : mode === 'daily'
                    ? 'Daily'
                    : 'All'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Prev / Today / Next Period Bar */}
      {viewMode !== 'all' ? (
        <View style={styles.periodBar}>
          <Pressable
            onPress={() => stepPeriod(-1)}
            style={styles.navIconBtn}
            accessibilityLabel="Previous period"
          >
            <ChevronLeft size={16} color={Theme.text} />
          </Pressable>

          <View style={styles.periodCenter}>
            <Calendar size={14} color={Theme.mint} />
            <Text style={styles.periodText} numberOfLines={1}>
              {periodLabel}
            </Text>
          </View>

          <Pressable
            onPress={() => setAnchorDate(new Date())}
            style={styles.todayBtn}
          >
            <Text style={styles.todayBtnText}>Today</Text>
          </Pressable>

          <Pressable
            onPress={() => stepPeriod(1)}
            style={styles.navIconBtn}
            accessibilityLabel="Next period"
          >
            <ChevronRight size={16} color={Theme.text} />
          </Pressable>
        </View>
      ) : null}

      {/* Status Filter Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsRow}
      >
        {(['all', ...MENU_STATUSES] as StatusFilter[]).map((status) => {
          const active = statusFilter === status;
          return (
            <Pressable
              key={status}
              onPress={() => setStatusFilter(status)}
              style={[styles.chip, active ? styles.chipActive : null]}
            >
              <Text
                style={[styles.chipText, active ? styles.chipTextActive : null]}
              >
                {status === 'all' ? 'All Statuses' : status}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {actionMessage ? (
        <View style={styles.successBanner}>
          <Text style={styles.successBannerText}>{actionMessage}</Text>
          <Pressable onPress={() => setActionMessage(null)} hitSlop={8}>
            <X size={14} color={Theme.mint} />
          </Pressable>
        </View>
      ) : null}

      {loadError ? (
        <View style={styles.errorBanner} accessibilityRole="alert">
          <AlertCircle size={16} color={Theme.danger} />
          <Text style={styles.errorBannerText}>{loadError}</Text>
          <Pressable
            onPress={() => void loadMenusData(false)}
            style={styles.retryChip}
          >
            <Text style={styles.retryChipText}>Retry</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );

  if (!canView) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.centeredEmpty}>
          <AlertTriangle size={28} color={Theme.warning} />
          <Text style={styles.emptyTitle}>Menus Access Restricted</Text>
          <Text style={styles.emptySubtitle}>
            Your current role does not have permission to view school menus.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <FlatList
        data={loading ? [] : filteredRows}
        keyExtractor={(item) => item._id}
        renderItem={renderMenuCard}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          loading ? (
            <View style={styles.centeredEmpty}>
              <ActivityIndicator size="large" color={Theme.mint} />
              <Text style={styles.emptySubtitle}>Loading menus…</Text>
            </View>
          ) : (
            <View style={styles.centeredEmpty}>
              <UtensilsCrossed size={28} color={Theme.textMuted} />
              <Text style={styles.emptyTitle}>No menus scheduled</Text>
              <Text style={styles.emptySubtitle}>
                {statusFilter !== 'all'
                  ? 'Try switching status filters or navigating to another week.'
                  : 'Tap "New Menu" to plan Breakfast, Lunch, or Snack.'}
              </Text>
              {canManage ? (
                <Pressable onPress={openCreateModal} style={styles.addButton}>
                  <Plus size={16} color={Theme.onMint} />
                  <Text style={styles.addButtonText}>Create Menu</Text>
                </Pressable>
              ) : null}
            </View>
          )
        }
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadMenusData(true)}
            tintColor={Theme.mint}
            colors={[Theme.mint]}
            progressBackgroundColor={Theme.surface}
          />
        }
      />

      {/* Requirements Modal */}
      <Modal
        visible={reqModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setReqModalOpen(false)}
      >
        <SafeAreaView style={styles.modalBackdrop}>
          <View style={styles.modalInner}>
            <View style={styles.modalHeader}>
              <View style={styles.flex}>
                <Text style={styles.modalTitle}>Ingredient Requirements</Text>
                <Text style={styles.cardSubtitle}>{reqTitle}</Text>
              </View>
              <Pressable onPress={() => setReqModalOpen(false)} hitSlop={8}>
                <X size={20} color={Theme.textSecondary} />
              </Pressable>
            </View>

            {reqLoading ? (
              <View style={styles.centeredEmpty}>
                <ActivityIndicator size="large" color={Theme.mint} />
              </View>
            ) : reqError ? (
              <View style={styles.errorBanner}>
                <AlertCircle size={16} color={Theme.danger} />
                <Text style={styles.errorBannerText}>{reqError}</Text>
              </View>
            ) : reqData ? (
              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.modalListContent}
              >
                <View style={styles.summaryStrip}>
                  <View style={styles.summaryCell}>
                    <Text style={styles.summaryNum}>
                      {reqData.summary.totalIngredients}
                    </Text>
                    <Text style={styles.summaryLabel}>Ingredients</Text>
                  </View>
                  <View style={styles.summaryDivider} />
                  <View style={styles.summaryCell}>
                    <Text
                      style={[
                        styles.summaryNum,
                        {
                          color:
                            reqData.summary.insufficientCount > 0
                              ? Theme.danger
                              : Theme.mint,
                        },
                      ]}
                    >
                      {reqData.summary.insufficientCount}
                    </Text>
                    <Text style={styles.summaryLabel}>Shortages</Text>
                  </View>
                </View>

                {reqData.requirements.length === 0 ? (
                  <Text style={styles.emptySubtitle}>
                    No ingredient lines attached to this menu yet.
                  </Text>
                ) : (
                  reqData.requirements.map((r) => (
                    <View key={r.ingredientId} style={styles.reqRow}>
                      <View style={styles.flex}>
                        <Text style={styles.reqName}>{r.name}</Text>
                        <Text style={styles.reqMeta}>
                          Need {formatNum(r.required)} {r.unit ?? ''} • Stock{' '}
                          {formatNum(r.available)} {r.unit ?? ''}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.pill,
                          r.sufficient ? styles.pillMint : styles.pillDanger,
                        ]}
                      >
                        <Text
                          style={[
                            styles.pillText,
                            r.sufficient
                              ? styles.pillTextMint
                              : styles.pillTextDanger,
                          ]}
                        >
                          {r.sufficient
                            ? 'Sufficient'
                            : `Missing ${formatNum(r.missing)}`}
                        </Text>
                      </View>
                    </View>
                  ))
                )}
              </ScrollView>
            ) : null}
          </View>
        </SafeAreaView>
      </Modal>

      {/* Nutrition Modal */}
      <Modal
        visible={nutModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setNutModalOpen(false)}
      >
        <SafeAreaView style={styles.modalBackdrop}>
          <View style={styles.modalInner}>
            <View style={styles.modalHeader}>
              <View style={styles.flex}>
                <Text style={styles.modalTitle}>Menu Nutrition</Text>
                <Text style={styles.cardSubtitle}>{nutTitle}</Text>
              </View>
              <Pressable onPress={() => setNutModalOpen(false)} hitSlop={8}>
                <X size={20} color={Theme.textSecondary} />
              </Pressable>
            </View>

            {nutLoading ? (
              <View style={styles.centeredEmpty}>
                <ActivityIndicator size="large" color={Theme.mint} />
              </View>
            ) : nutError ? (
              <View style={styles.errorBanner}>
                <AlertCircle size={16} color={Theme.danger} />
                <Text style={styles.errorBannerText}>{nutError}</Text>
              </View>
            ) : nutData ? (
              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.modalListContent}
              >
                <Text style={styles.sectionLabel}>PER SERVING (1 STUDENT)</Text>
                <View style={styles.nutrientGrid}>
                  {[
                    { label: 'Calories', val: `${formatNum(nutData.perServing.calories)} kcal` },
                    { label: 'Protein', val: `${formatNum(nutData.perServing.protein)} g` },
                    { label: 'Carbs', val: `${formatNum(nutData.perServing.carbohydrates)} g` },
                    { label: 'Fats', val: `${formatNum(nutData.perServing.fats)} g` },
                    { label: 'Fibre', val: `${formatNum(nutData.perServing.fibre)} g` },
                  ].map((n) => (
                    <View key={n.label} style={styles.nutrientBox}>
                      <Text style={styles.metricLabel}>{n.label}</Text>
                      <Text style={styles.metricValue}>{n.val}</Text>
                    </View>
                  ))}
                </View>

                <Text style={styles.sectionLabel}>TOTAL MENU BATCH</Text>
                <View style={styles.nutrientGrid}>
                  {[
                    { label: 'Calories', val: `${formatNum(nutData.total.calories)} kcal` },
                    { label: 'Protein', val: `${formatNum(nutData.total.protein)} g` },
                    { label: 'Carbs', val: `${formatNum(nutData.total.carbohydrates)} g` },
                    { label: 'Fats', val: `${formatNum(nutData.total.fats)} g` },
                    { label: 'Fibre', val: `${formatNum(nutData.total.fibre)} g` },
                  ].map((n) => (
                    <View key={n.label} style={styles.nutrientBox}>
                      <Text style={styles.metricLabel}>{n.label}</Text>
                      <Text style={styles.metricValue}>{n.val}</Text>
                    </View>
                  ))}
                </View>
              </ScrollView>
            ) : null}
          </View>
        </SafeAreaView>
      </Modal>

      {/* Create / Edit Menu Modal */}
      <Modal
        visible={formOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setFormOpen(false)}
      >
        <SafeAreaView style={styles.modalBackdrop}>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <ScrollView
              contentContainerStyle={styles.modalScroll}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.modalCard}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>
                    {editingMenu ? 'Edit Menu' : 'Create Menu'}
                  </Text>
                  <Pressable onPress={() => setFormOpen(false)} hitSlop={8}>
                    <X size={20} color={Theme.textSecondary} />
                  </Pressable>
                </View>

                {formLoadingDetail ? (
                  <View style={styles.centeredEmpty}>
                    <ActivityIndicator size="large" color={Theme.mint} />
                  </View>
                ) : (
                  <>
                    {formError ? (
                      <View style={styles.errorBanner}>
                        <AlertCircle size={16} color={Theme.danger} />
                        <Text style={styles.errorBannerText}>{formError}</Text>
                      </View>
                    ) : null}

                    {editingMenu?.status === 'Published' ? (
                      <View style={styles.confirmRow}>
                        <View style={styles.flex}>
                          <Text style={styles.fieldLabel}>
                            Confirm editing Published menu
                          </Text>
                          <Text style={styles.cardSubtitle}>
                            Required by backend to modify a Published menu.
                          </Text>
                        </View>
                        <Switch
                          value={formConfirmPublished}
                          onValueChange={setFormConfirmPublished}
                          trackColor={{
                            false: Theme.border,
                            true: Theme.mintBorder,
                          }}
                          thumbColor={
                            formConfirmPublished ? Theme.mint : Theme.textMuted
                          }
                        />
                      </View>
                    ) : null}

                    <View style={styles.twoColRow}>
                      <View style={[styles.fieldGroup, styles.flex]}>
                        <Text style={styles.fieldLabel}>Date (YYYY-MM-DD)</Text>
                        <TextInput
                          style={styles.fieldInput}
                          value={formDate}
                          onChangeText={setFormDate}
                          placeholder="2027-01-01"
                          placeholderTextColor={Theme.textMuted}
                        />
                      </View>
                      <View style={[styles.fieldGroup, styles.flex]}>
                        <Text style={styles.fieldLabel}>Expected Servings</Text>
                        <TextInput
                          style={styles.fieldInput}
                          value={formServings}
                          onChangeText={setFormServings}
                          keyboardType="numeric"
                          placeholder="100"
                          placeholderTextColor={Theme.textMuted}
                        />
                      </View>
                    </View>

                    <View style={styles.fieldGroup}>
                      <Text style={styles.fieldLabel}>Meal Type</Text>
                      <View style={styles.segmentRow}>
                        {MEAL_TYPES.map((meal) => {
                          const active = formMealType === meal;
                          return (
                            <Pressable
                              key={meal}
                              onPress={() => setFormMealType(meal)}
                              style={[
                                styles.segmentBtn,
                                active ? styles.segmentBtnActive : null,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.segmentText,
                                  active ? styles.segmentTextActive : null,
                                ]}
                              >
                                {meal}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>

                    <View style={styles.itemsHeader}>
                      <Text style={styles.fieldLabel}>
                        Menu Food Items ({formItems.length})
                      </Text>
                      <Pressable
                        onPress={addMenuItemRow}
                        style={styles.secondaryChipBtn}
                      >
                        <Plus size={13} color={Theme.mint} />
                        <Text style={styles.secondaryChipText}>Add Food</Text>
                      </Pressable>
                    </View>

                    {formItems.map((it, itemIdx) => (
                      <View key={it.localKey} style={styles.nestedCard}>
                        <View style={styles.nestedHeader}>
                          <Pressable
                            onPress={() => {
                              setPickerSearch('');
                              setPickerTarget({ kind: 'food', itemIndex: itemIdx });
                            }}
                            style={[styles.pickerBtn, styles.flex]}
                          >
                            <Text
                              style={
                                it.foodItemId
                                  ? styles.pickerBtnText
                                  : styles.pickerPlaceholder
                              }
                              numberOfLines={1}
                            >
                              {it.foodItemName || 'Tap to choose food item…'}
                            </Text>
                          </Pressable>

                          <Pressable
                            onPress={() => removeMenuItemRow(itemIdx)}
                            style={styles.dangerIconBtn}
                          >
                            <Trash2 size={13} color={Theme.danger} />
                          </Pressable>
                        </View>

                        <View style={styles.twoColRow}>
                          <View style={[styles.fieldGroup, styles.flex]}>
                            <Text style={styles.fieldLabel}>Serving Size (g/ml)</Text>
                            <TextInput
                              style={styles.fieldInput}
                              value={it.servingSize}
                              onChangeText={(txt) =>
                                setFormItems((prev) =>
                                  prev.map((row, idx) =>
                                    idx === itemIdx
                                      ? { ...row, servingSize: txt }
                                      : row
                                  )
                                )
                              }
                              keyboardType="numeric"
                            />
                          </View>
                          <View style={styles.ingAddWrap}>
                            <Pressable
                              onPress={() => addIngredientLine(itemIdx)}
                              style={styles.secondaryChipBtn}
                            >
                              <Plus size={12} color={Theme.mint} />
                              <Text style={styles.secondaryChipText}>
                                + Ingredient
                              </Text>
                            </Pressable>
                          </View>
                        </View>

                        {it.ingredients.map((line, ingIdx) => (
                          <View key={line.localKey} style={styles.ingRow}>
                            <Pressable
                              onPress={() => {
                                setPickerSearch('');
                                setPickerTarget({
                                  kind: 'ingredient',
                                  itemIndex: itemIdx,
                                  ingIndex: ingIdx,
                                });
                              }}
                              style={[styles.pickerBtn, styles.flex]}
                            >
                              <Text
                                style={
                                  line.ingredientId
                                    ? styles.pickerBtnText
                                    : styles.pickerPlaceholder
                                }
                                numberOfLines={1}
                              >
                                {line.ingredientName || 'Ingredient…'}
                              </Text>
                            </Pressable>
                            <TextInput
                              style={[styles.fieldInput, styles.qtySmallInput]}
                              value={line.quantityPerServing}
                              onChangeText={(txt) =>
                                setFormItems((prev) =>
                                  prev.map((row, idx) =>
                                    idx === itemIdx
                                      ? {
                                          ...row,
                                          ingredients: row.ingredients.map(
                                            (l, j) =>
                                              j === ingIdx
                                                ? { ...l, quantityPerServing: txt }
                                                : l
                                          ),
                                        }
                                      : row
                                  )
                                )
                              }
                              keyboardType="numeric"
                              placeholder="Qty"
                              placeholderTextColor={Theme.textMuted}
                            />
                            <TextInput
                              style={[styles.fieldInput, styles.unitSmallInput]}
                              value={line.unit}
                              onChangeText={(txt) =>
                                setFormItems((prev) =>
                                  prev.map((row, idx) =>
                                    idx === itemIdx
                                      ? {
                                          ...row,
                                          ingredients: row.ingredients.map(
                                            (l, j) =>
                                              j === ingIdx ? { ...l, unit: txt } : l
                                          ),
                                        }
                                      : row
                                  )
                                )
                              }
                              placeholder="g"
                              placeholderTextColor={Theme.textMuted}
                            />
                            <Pressable
                              onPress={() => removeIngredientLine(itemIdx, ingIdx)}
                              hitSlop={6}
                            >
                              <X size={15} color={Theme.danger} />
                            </Pressable>
                          </View>
                        ))}
                      </View>
                    ))}

                    <Pressable
                      onPress={handleSaveMenu}
                      disabled={formSubmitting}
                      style={[
                        styles.primaryBtn,
                        formSubmitting ? styles.disabled : null,
                      ]}
                    >
                      {formSubmitting ? (
                        <ActivityIndicator size="small" color={Theme.onMint} />
                      ) : (
                        <Text style={styles.primaryBtnText}>
                          {editingMenu ? 'Save Changes' : 'Create Draft Menu'}
                        </Text>
                      )}
                    </Pressable>
                  </>
                )}
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      {/* Searchable FoodItem / Ingredient Picker Modal */}
      <Modal
        visible={pickerTarget !== null}
        animationType="fade"
        transparent
        onRequestClose={() => setPickerTarget(null)}
      >
        <SafeAreaView style={styles.modalBackdrop}>
          <View style={styles.modalInner}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {pickerTarget?.kind === 'food'
                  ? 'Select Food Item'
                  : 'Select Ingredient'}
              </Text>
              <Pressable onPress={() => setPickerTarget(null)} hitSlop={8}>
                <X size={20} color={Theme.textSecondary} />
              </Pressable>
            </View>

            <View style={styles.searchBar}>
              <Search size={16} color={Theme.textMuted} />
              <TextInput
                style={styles.searchInput}
                value={pickerSearch}
                onChangeText={setPickerSearch}
                placeholder="Search…"
                placeholderTextColor={Theme.textMuted}
                autoCapitalize="none"
              />
            </View>

            {pickerTarget?.kind === 'food' ? (
              <FlatList
                data={foodItems.filter((f) =>
                  f.name.toLowerCase().includes(pickerSearch.trim().toLowerCase())
                )}
                keyExtractor={(f) => f._id}
                renderItem={({ item: f }) => (
                  <Pressable
                    onPress={() => {
                      const idx = pickerTarget.itemIndex;
                      setFormItems((prev) =>
                        prev.map((row, i) =>
                          i === idx
                            ? {
                                ...row,
                                foodItemId: f._id,
                                foodItemName: f.name,
                                servingSize: String(f.servingSize || 150),
                              }
                            : row
                        )
                      );
                      setPickerTarget(null);
                    }}
                    style={styles.pickerOptionRow}
                  >
                    <Text style={styles.pickerOptionName}>{f.name}</Text>
                    <Text style={styles.pickerOptionMeta}>
                      {f.servingSize} {f.servingUnit}
                    </Text>
                  </Pressable>
                )}
              />
            ) : (
              <FlatList
                data={ingredientsCatalog.filter((ing) =>
                  ing.name
                    .toLowerCase()
                    .includes(pickerSearch.trim().toLowerCase())
                )}
                keyExtractor={(ing) => ing._id}
                renderItem={({ item: ing }) => (
                  <Pressable
                    onPress={() => {
                      if (pickerTarget?.kind !== 'ingredient') return;
                      const { itemIndex, ingIndex } = pickerTarget;
                      setFormItems((prev) =>
                        prev.map((row, i) =>
                          i === itemIndex
                            ? {
                                ...row,
                                ingredients: row.ingredients.map((l, j) =>
                                  j === ingIndex
                                    ? {
                                        ...l,
                                        ingredientId: ing._id,
                                        ingredientName: ing.name,
                                        unit: ing.unit,
                                      }
                                    : l
                                ),
                              }
                            : row
                        )
                      );
                      setPickerTarget(null);
                    }}
                    style={styles.pickerOptionRow}
                  >
                    <Text style={styles.pickerOptionName}>{ing.name}</Text>
                    <Text style={styles.pickerOptionMeta}>
                      {formatNum(ing.quantity)} {ing.unit}
                    </Text>
                  </Pressable>
                )}
              />
            )}
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Theme.background,
  },
  flex: {
    flex: 1,
  },
  listContent: {
    padding: Spacing.three,
    paddingBottom: Spacing.five,
    gap: 12,
  },
  headerContainer: {
    gap: 12,
    marginBottom: 4,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  eyebrow: {
    color: Theme.mint,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  screenTitle: {
    color: Theme.text,
    fontSize: 24,
    fontWeight: '700',
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Theme.mint,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  addButtonPressed: {
    backgroundColor: Theme.mintPressed,
  },
  addButtonText: {
    color: Theme.onMint,
    fontSize: 13,
    fontWeight: '700',
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    paddingVertical: 10,
  },
  segmentBtnActive: {
    backgroundColor: Theme.mintMuted,
    borderColor: Theme.mintBorder,
  },
  segmentText: {
    color: Theme.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  segmentTextActive: {
    color: Theme.mint,
    fontWeight: '700',
  },
  periodBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    padding: 8,
  },
  navIconBtn: {
    width: 32,
    height: 32,
    borderRadius: Radius.sm,
    backgroundColor: Theme.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodCenter: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  periodText: {
    color: Theme.text,
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 1,
  },
  todayBtn: {
    backgroundColor: Theme.mintMuted,
    borderWidth: 1,
    borderColor: Theme.mintBorder,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  todayBtnText: {
    color: Theme.mint,
    fontSize: 11,
    fontWeight: '700',
  },
  chipsRow: {
    gap: 8,
  },
  chip: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  chipActive: {
    backgroundColor: Theme.mintMuted,
    borderColor: Theme.mintBorder,
  },
  chipText: {
    color: Theme.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  chipTextActive: {
    color: Theme.mint,
    fontWeight: '700',
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: Theme.mintMuted,
    borderWidth: 1,
    borderColor: Theme.mintBorder,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  successBannerText: {
    flex: 1,
    color: Theme.mint,
    fontSize: 13,
    fontWeight: '600',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Theme.dangerBg,
    borderWidth: 1,
    borderColor: Theme.dangerBorder,
    borderRadius: Radius.md,
    padding: 12,
  },
  errorBannerText: {
    flex: 1,
    color: Theme.danger,
    fontSize: 12,
    lineHeight: 17,
  },
  retryChip: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.dangerBorder,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  retryChipText: {
    color: Theme.text,
    fontSize: 12,
    fontWeight: '700',
  },
  card: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    padding: 14,
    gap: 12,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardTitleGroup: {
    flex: 1,
    gap: 3,
  },
  cardTitle: {
    color: Theme.text,
    fontSize: 15,
    fontWeight: '700',
  },
  cardSubtitle: {
    color: Theme.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  pill: {
    borderWidth: 1,
    borderRadius: Radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  pillMint: {
    backgroundColor: Theme.mintMuted,
    borderColor: Theme.mintBorder,
  },
  pillWarning: {
    backgroundColor: Theme.warningBg,
    borderColor: Theme.warningBorder,
  },
  pillSky: {
    backgroundColor: Theme.skyBg,
    borderColor: Theme.skyBorder,
  },
  pillDanger: {
    backgroundColor: Theme.dangerBg,
    borderColor: Theme.dangerBorder,
  },
  pillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  pillTextMint: {
    color: Theme.mint,
  },
  pillTextWarning: {
    color: Theme.warning,
  },
  pillTextSky: {
    color: Theme.sky,
  },
  pillTextDanger: {
    color: Theme.danger,
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  secondaryChipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Theme.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  secondaryChipText: {
    color: Theme.text,
    fontSize: 12,
    fontWeight: '600',
  },
  iconBtn: {
    width: 30,
    height: 30,
    borderRadius: Radius.sm,
    backgroundColor: Theme.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerIconBtn: {
    width: 30,
    height: 30,
    borderRadius: Radius.sm,
    backgroundColor: Theme.dangerBg,
    borderWidth: 1,
    borderColor: Theme.dangerBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mintActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Theme.mint,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  mintActionText: {
    color: Theme.onMint,
    fontSize: 12,
    fontWeight: '700',
  },
  skyActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Theme.skyBg,
    borderWidth: 1,
    borderColor: Theme.skyBorder,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  skyActionText: {
    color: Theme.sky,
    fontSize: 12,
    fontWeight: '700',
  },
  centeredEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.five,
    paddingHorizontal: Spacing.three,
    gap: 10,
  },
  emptyTitle: {
    color: Theme.text,
    fontSize: 16,
    fontWeight: '700',
  },
  emptySubtitle: {
    color: Theme.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: Theme.background,
  },
  modalInner: {
    flex: 1,
    padding: Spacing.three,
    gap: 14,
  },
  modalScroll: {
    flexGrow: 1,
    padding: Spacing.three,
  },
  modalCard: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.xl,
    padding: Spacing.three,
    gap: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  modalTitle: {
    color: Theme.text,
    fontSize: 18,
    fontWeight: '700',
  },
  modalListContent: {
    gap: 10,
    paddingBottom: Spacing.four,
  },
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    paddingVertical: 12,
  },
  summaryCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  summaryNum: {
    color: Theme.text,
    fontSize: 18,
    fontWeight: '700',
  },
  summaryLabel: {
    color: Theme.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  summaryDivider: {
    width: 1,
    height: 28,
    backgroundColor: Theme.border,
  },
  reqRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    padding: 12,
  },
  reqName: {
    color: Theme.text,
    fontSize: 14,
    fontWeight: '700',
  },
  reqMeta: {
    color: Theme.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  sectionLabel: {
    color: Theme.mint,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    marginTop: 6,
  },
  nutrientGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  nutrientBox: {
    width: '48%',
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    padding: 12,
    gap: 4,
  },
  metricLabel: {
    color: Theme.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  metricValue: {
    color: Theme.text,
    fontSize: 16,
    fontWeight: '700',
  },
  confirmRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Theme.warningBg,
    borderWidth: 1,
    borderColor: Theme.warningBorder,
    borderRadius: Radius.md,
    padding: 12,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    color: Theme.text,
    fontSize: 12,
    fontWeight: '600',
  },
  fieldInput: {
    backgroundColor: Theme.background,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: Theme.text,
    fontSize: 14,
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 10,
  },
  itemsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  nestedCard: {
    backgroundColor: Theme.background,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    padding: 12,
    gap: 10,
  },
  nestedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pickerBtn: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  pickerBtnText: {
    color: Theme.text,
    fontSize: 13,
    fontWeight: '600',
  },
  pickerPlaceholder: {
    color: Theme.textMuted,
    fontSize: 13,
  },
  ingAddWrap: {
    justifyContent: 'flex-end',
  },
  ingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  qtySmallInput: {
    width: 64,
    paddingHorizontal: 8,
    textAlign: 'center',
  },
  unitSmallInput: {
    width: 52,
    paddingHorizontal: 8,
    textAlign: 'center',
  },
  primaryBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Theme.mint,
    borderRadius: Radius.md,
    minHeight: 48,
    marginTop: 4,
  },
  primaryBtnText: {
    color: Theme.onMint,
    fontSize: 15,
    fontWeight: '700',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    minHeight: 44,
  },
  searchInput: {
    flex: 1,
    color: Theme.text,
    fontSize: 14,
    paddingVertical: 10,
  },
  pickerOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: Theme.border,
  },
  pickerOptionName: {
    color: Theme.text,
    fontSize: 14,
    fontWeight: '600',
  },
  pickerOptionMeta: {
    color: Theme.textSecondary,
    fontSize: 12,
  },
  disabled: {
    opacity: 0.65,
  },
});
