import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  TrendingDown,
  TrendingUp,
  Utensils,
  X,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Radius, Spacing, Theme } from '@/constants/theme';
import {
  createFoodWaste,
  deleteFoodWaste,
  getFoodWasteAnalytics,
  listFoodItemOptions,
  listFoodWaste,
} from '@/features/food-waste/api';
import {
  type RawFoodWasteForm,
  validateFoodWasteForm,
} from '@/features/food-waste/schemas';
import {
  type FoodItemOption,
  type FoodWasteAnalytics,
  type FoodWasteEntry,
  WASTE_MEAL_TYPES,
  type WasteMealType,
  WASTE_REASONS,
  type WasteReason,
  WASTE_UNITS,
  type WasteUnit,
} from '@/features/food-waste/types';
import { AppApiError } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/AuthContext';
import { formatDateKey, formatDateTime, formatDisplayDate } from '@/lib/date';

const ANALYTICS_WINDOWS = [7, 30, 90] as const;
type AnalyticsWindow = (typeof ANALYTICS_WINDOWS)[number];

function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return '0';
  return n.toLocaleString('en-IN', { maximumFractionDigits: 1 });
}

function formatInr(n: number): string {
  if (!Number.isFinite(n)) return '\u20B90';
  return `\u20B9${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

function getWasteRateTone(rate: number) {
  if (rate <= 5) {
    return { color: Theme.mint, bg: Theme.mintMuted, border: Theme.mintBorder };
  }
  if (rate <= 10) {
    return { color: Theme.warning, bg: Theme.warningBg, border: Theme.warningBorder };
  }
  return { color: Theme.danger, bg: Theme.dangerBg, border: Theme.dangerBorder };
}

function getReasonTone(reason: string) {
  switch (reason) {
    case 'Spoilage / Expired':
    case 'Quality Issue':
      return { color: Theme.danger, bg: Theme.dangerBg, border: Theme.dangerBorder };
    case 'Overproduction':
      return { color: Theme.warning, bg: Theme.warningBg, border: Theme.warningBorder };
    case 'Plate Waste':
      return { color: Theme.sky, bg: Theme.skyBg, border: Theme.skyBorder };
    case 'Preparation Trim':
      return { color: Theme.violet, bg: Theme.violetBg, border: Theme.violetBorder };
    default:
      return {
        color: Theme.textSecondary,
        bg: Theme.neutralBg,
        border: Theme.neutralBorder,
      };
  }
}

function makeEmptyForm(): RawFoodWasteForm {
  return {
    date: formatDateKey(new Date()),
    mealType: 'Lunch',
    foodName: '',
    foodItem: null,
    preparedQty: '',
    servedQty: '',
    wastedQty: '',
    unit: 'g',
    reason: 'Overproduction',
    estimatedCost: '',
    notes: '',
  };
}

export default function FoodWasteScreen() {
  const { user, hasPermission } = useAuth();

  const canView = hasPermission('view_food_waste');
  const canRecord = hasPermission('record_food_waste');
  const canViewNutrition = hasPermission('view_nutrition');
  // Matches backend DELETE /api/food-waste/:id permit('Administrator') (+ Super Admin)
  const canDelete = user?.role === 'Administrator' || user?.role === 'Super Admin';

  const [days, setDays] = useState<AnalyticsWindow>(30);
  const [mealFilter, setMealFilter] = useState<'ALL' | WasteMealType>('ALL');
  const [reasonFilter, setReasonFilter] = useState<'ALL' | WasteReason>('ALL');
  const [search, setSearch] = useState('');

  const [entries, setEntries] = useState<FoodWasteEntry[]>([]);
  const [analytics, setAnalytics] = useState<FoodWasteAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Create modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<RawFoodWasteForm>(makeEmptyForm);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Optional food item picker (loaded only when user has view_nutrition)
  const [foodItems, setFoodItems] = useState<FoodItemOption[]>([]);
  const [pickedFoodName, setPickedFoodName] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');

  const loadData = useCallback(
    async (opts?: { isRefresh?: boolean }) => {
      if (!canView) {
        setLoading(false);
        setRefreshing(false);
        return;
      }

      if (opts?.isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      const listParams =
        mealFilter === 'ALL' ? { limit: 150 } : { mealType: mealFilter, limit: 150 };

      const [listRes, analyticsRes] = await Promise.allSettled([
        listFoodWaste(listParams),
        getFoodWasteAnalytics(days),
      ]);

      const errors: string[] = [];
      if (listRes.status === 'fulfilled') {
        setEntries(Array.isArray(listRes.value.data) ? listRes.value.data : []);
      } else {
        const msg =
          listRes.reason instanceof AppApiError
            ? listRes.reason.message
            : 'Could not load waste entries.';
        errors.push(msg);
      }

      if (analyticsRes.status === 'fulfilled') {
        setAnalytics(analyticsRes.value.data ?? null);
      } else {
        const msg =
          analyticsRes.reason instanceof AppApiError
            ? analyticsRes.reason.message
            : 'Could not load waste analytics.';
        errors.push(msg);
      }

      if (errors.length > 0) {
        setError(errors.join(' '));
      }

      setLoading(false);
      setRefreshing(false);
    },
    [canView, days, mealFilter]
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!canRecord || !canViewNutrition) return;
    let mounted = true;
    listFoodItemOptions()
      .then((res) => {
        if (mounted && Array.isArray(res.data)) {
          setFoodItems(res.data);
        }
      })
      .catch(() => {
        // Optional helper picker; manual food name entry remains available
      });
    return () => {
      mounted = false;
    };
  }, [canRecord, canViewNutrition]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((item) => {
      if (reasonFilter !== 'ALL' && item.reason !== reasonFilter) return false;
      if (!q) return true;
      return (
        item.foodName.toLowerCase().includes(q) ||
        item.reason.toLowerCase().includes(q) ||
        item.mealType.toLowerCase().includes(q) ||
        (item.notes ?? '').toLowerCase().includes(q)
      );
    });
  }, [entries, reasonFilter, search]);

  const filteredPickerItems = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return foodItems;
    return foodItems.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        (f.category ?? '').toLowerCase().includes(q)
    );
  }, [foodItems, pickerSearch]);

  const openLogModal = () => {
    setForm(makeEmptyForm());
    setPickedFoodName(null);
    setFormErrors({});
    setSubmitError(null);
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    setFormErrors({});
    setSubmitError(null);
    const check = validateFoodWasteForm(form);
    if (!check.ok) {
      setFormErrors(check.errors);
      return;
    }

    setSubmitting(true);
    try {
      await createFoodWaste(check.data);
      setModalOpen(false);
      await loadData({ isRefresh: true });
    } catch (err) {
      setSubmitError(
        err instanceof AppApiError
          ? err.message
          : 'Failed to log food waste entry. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = (entry: FoodWasteEntry) => {
    Alert.alert(
      'Delete waste entry',
      `Remove "${entry.foodName}" (${formatNumber(entry.wastedQty)} ${entry.unit}) logged on ${formatDisplayDate(entry.date)}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setDeletingId(entry._id);
              setError(null);
              try {
                await deleteFoodWaste(entry._id);
                await loadData({ isRefresh: true });
              } catch (err) {
                setError(
                  err instanceof AppApiError
                    ? err.message
                    : 'Could not delete food waste entry.'
                );
              } finally {
                setDeletingId(null);
              }
            })();
          },
        },
      ]
    );
  };

  const fillServedRemainder = () => {
    const prep = Number(form.preparedQty);
    const wast = Number(form.wastedQty);
    if (!Number.isFinite(prep) || !Number.isFinite(wast) || prep <= 0 || wast < 0) return;
    const rem = Math.max(0, Number((prep - wast).toFixed(2)));
    setForm((prev) => ({ ...prev, servedQty: String(rem) }));
    setFormErrors((prev) => ({ ...prev, servedQty: '', wastedQty: '' }));
  };

  if (!canView) {
    return (
      <SafeAreaView style={styles.safe} edges={['bottom', 'left', 'right']}>
        <View style={styles.hairline} />
        <View style={styles.restrictedWrap}>
          <View style={styles.restrictedCard}>
            <ShieldAlert size={30} color={Theme.warning} />
            <Text style={styles.restrictedTitle}>Access Restricted</Text>
            <Text style={styles.restrictedBody}>
              Food Waste Logs are available to Administrators and Kitchen Staff.
              Your current role ({user?.role ?? 'Staff'}) does not include{' '}
              view_food_waste permission.
            </Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const summary = analytics?.summary;
  const wasteTone = getWasteRateTone(summary?.wasteRate ?? 0);
  const maxReasonQty = Math.max(
    ...(analytics?.byReason ?? []).map((r) => r.wastedQty),
    1
  );

  const prepPreview = Number(form.preparedQty);
  const servPreview = form.servedQty.trim() === '' ? 0 : Number(form.servedQty);
  const wastPreview = Number(form.wastedQty);
  const previewValid =
    Number.isFinite(prepPreview) &&
    Number.isFinite(servPreview) &&
    Number.isFinite(wastPreview) &&
    prepPreview > 0 &&
    wastPreview > 0;
  const remainderPreview = previewValid
    ? Number((prepPreview - servPreview - wastPreview).toFixed(2))
    : null;

  const listHeader = (
    <View style={styles.headerBlock}>
      {/* Top Action Row */}
      <View style={styles.topActionRow}>
        <View style={styles.topActionText}>
          <Text style={styles.subtitle}>
            Track meal waste against the 5% target
          </Text>
        </View>
        <View style={styles.topActionBtns}>
          <Pressable
            onPress={() => void loadData({ isRefresh: true })}
            style={styles.iconBtn}
            accessibilityLabel="Refresh food waste logs"
          >
            <RefreshCw size={16} color={Theme.textSecondary} />
          </Pressable>
          {canRecord ? (
            <Pressable onPress={openLogModal} style={styles.primaryBtn}>
              <Plus size={15} color={Theme.onMint} />
              <Text style={styles.primaryBtnText}>Log Waste</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Error Banner */}
      {error ? (
        <View style={styles.errorBanner}>
          <AlertCircle size={16} color={Theme.danger} />
          <Text style={styles.errorBannerText}>{error}</Text>
          <Pressable onPress={() => void loadData({ isRefresh: true })} hitSlop={8}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : null}

      {/* Analytics Window Selector */}
      <View style={styles.analyticsCard}>
        <View style={styles.analyticsHeader}>
          <Text style={styles.cardHeading}>Analytics Summary</Text>
          <View style={styles.windowRow}>
            {ANALYTICS_WINDOWS.map((w) => {
              const active = days === w;
              return (
                <Pressable
                  key={w}
                  onPress={() => setDays(w)}
                  style={[styles.windowPill, active && styles.windowPillActive]}
                >
                  <Text
                    style={[
                      styles.windowPillText,
                      active && styles.windowPillTextActive,
                    ]}
                  >
                    {w}d
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* 2x2 KPI Grid */}
        <View style={styles.kpiGrid}>
          <View
            style={[
              styles.kpiTile,
              { backgroundColor: wasteTone.bg, borderColor: wasteTone.border },
            ]}
          >
            <Text style={styles.kpiLabel}>Waste Rate</Text>
            <Text style={[styles.kpiValue, { color: wasteTone.color }]}>
              {(summary?.wasteRate ?? 0).toFixed(1)}%
            </Text>
            <Text style={styles.kpiSub}>
              {(summary?.wasteRate ?? 0) <= 5
                ? 'Within \u22645% target'
                : 'Above 5% target'}
            </Text>
          </View>

          <View style={styles.kpiTile}>
            <Text style={styles.kpiLabel}>Total Wasted</Text>
            <Text style={styles.kpiValue}>
              {formatNumber(summary?.totalWasted ?? 0)}
            </Text>
            <View style={styles.trendRow}>
              {(analytics?.comparison.wasteChangePct ?? 0) > 0 ? (
                <TrendingUp size={11} color={Theme.danger} />
              ) : (
                <TrendingDown size={11} color={Theme.mint} />
              )}
              <Text
                style={[
                  styles.kpiSub,
                  {
                    color:
                      (analytics?.comparison.wasteChangePct ?? 0) > 0
                        ? Theme.danger
                        : Theme.mint,
                  },
                ]}
              >
                {(analytics?.comparison.wasteChangePct ?? 0) > 0 ? '+' : ''}
                {analytics?.comparison.wasteChangePct ?? 0}% vs prev {days}d
              </Text>
            </View>
          </View>

          <View style={styles.kpiTile}>
            <Text style={styles.kpiLabel}>Estimated Cost</Text>
            <Text style={styles.kpiValue}>{formatInr(summary?.totalCost ?? 0)}</Text>
            <Text style={styles.kpiSub}>
              {summary?.entryCount ?? 0} log entries
            </Text>
          </View>

          <View style={styles.kpiTile}>
            <Text style={styles.kpiLabel}>Consumption Rate</Text>
            <Text style={styles.kpiValue}>
              {(summary?.consumptionRate ?? 0).toFixed(1)}%
            </Text>
            <Text style={styles.kpiSub}>
              {formatNumber(summary?.totalServed ?? 0)} served
            </Text>
          </View>
        </View>

        {/* Breakdown by Reason (pure RN bars) */}
        {(analytics?.byReason?.length ?? 0) > 0 ? (
          <View style={styles.breakdownSection}>
            <Text style={styles.breakdownTitle}>Waste by Reason</Text>
            {analytics!.byReason.map((item) => {
              const tone = getReasonTone(item.reason);
              const pct = Math.max(4, Math.round((item.wastedQty / maxReasonQty) * 100));
              return (
                <View key={item.reason} style={styles.barItem}>
                  <View style={styles.barTop}>
                    <Text style={styles.barLabel} numberOfLines={1}>
                      {item.reason}
                    </Text>
                    <Text style={styles.barMeta}>
                      {formatNumber(item.wastedQty)} ({item.count})
                      {item.cost > 0 ? ` · ${formatInr(item.cost)}` : ''}
                    </Text>
                  </View>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          width: `${pct}%` as `${number}%`,
                          backgroundColor: tone.color,
                        },
                      ]}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        ) : (
          <Text style={styles.emptyAnalyticsText}>
            No waste logs recorded in the last {days} days.
          </Text>
        )}

        {/* Meal Type Mini Row */}
        {(analytics?.byMealType?.length ?? 0) > 0 ? (
          <View style={styles.breakdownSection}>
            <Text style={styles.breakdownTitle}>By Meal Type</Text>
            <View style={styles.mealBreakdownRow}>
              {analytics!.byMealType.map((m) => {
                const rate = m.prepared > 0 ? (m.wasted / m.prepared) * 100 : 0;
                const mTone = getWasteRateTone(rate);
                return (
                  <View key={m.mealType} style={styles.mealMiniCard}>
                    <Text style={styles.mealMiniTitle}>{m.mealType}</Text>
                    <Text style={[styles.mealMiniRate, { color: mTone.color }]}>
                      {rate.toFixed(1)}%
                    </Text>
                    <Text style={styles.mealMiniSub}>
                      {formatNumber(m.wasted)} wasted
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* Top Wasted Foods */}
        {(analytics?.topWastedFoods?.length ?? 0) > 0 ? (
          <View style={styles.breakdownSection}>
            <Text style={styles.breakdownTitle}>Top Wasted Foods</Text>
            {analytics!.topWastedFoods.slice(0, 5).map((f) => (
              <View key={f.foodName} style={styles.topFoodRow}>
                <View style={styles.topFoodLeft}>
                  <Text style={styles.topFoodName} numberOfLines={1}>
                    {f.foodName}
                  </Text>
                  <Text style={styles.topFoodSub}>
                    {f.occurrences} {f.occurrences === 1 ? 'log' : 'logs'}
                  </Text>
                </View>
                <View style={styles.topFoodRight}>
                  <Text style={styles.topFoodQty}>
                    {formatNumber(f.wastedQty)} {f.unit}
                  </Text>
                  {f.cost > 0 ? (
                    <Text style={styles.topFoodCost}>{formatInr(f.cost)}</Text>
                  ) : null}
                </View>
              </View>
            ))}
          </View>
        ) : null}
      </View>

      {/* Search Bar */}
      <View style={styles.searchWrap}>
        <Search size={16} color={Theme.textMuted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search food name, reason, or notes..."
          placeholderTextColor={Theme.textMuted}
          style={styles.searchInput}
          returnKeyType="search"
        />
        {search ? (
          <Pressable onPress={() => setSearch('')} hitSlop={8}>
            <X size={16} color={Theme.textMuted} />
          </Pressable>
        ) : null}
      </View>

      {/* Meal Type Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsRow}
      >
        {(['ALL', ...WASTE_MEAL_TYPES] as const).map((meal) => {
          const active = mealFilter === meal;
          return (
            <Pressable
              key={meal}
              onPress={() => setMealFilter(meal)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {meal === 'ALL' ? 'All Meals' : meal}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Reason Filter Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsRow}
      >
        {(['ALL', ...WASTE_REASONS] as const).map((reason) => {
          const active = reasonFilter === reason;
          return (
            <Pressable
              key={reason}
              onPress={() => setReasonFilter(reason)}
              style={[styles.chipSm, active && styles.chipActive]}
            >
              <Text style={[styles.chipTextSm, active && styles.chipTextActive]}>
                {reason === 'ALL' ? 'All Reasons' : reason}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Text style={styles.listSectionLabel}>
        RECENT LOGS ({filteredEntries.length})
      </Text>
    </View>
  );

  const renderEntry = ({ item }: { item: FoodWasteEntry }) => {
    const entryRate =
      item.preparedQty > 0 ? (item.wastedQty / item.preparedQty) * 100 : 0;
    const rateTone = getWasteRateTone(entryRate);
    const reasonTone = getReasonTone(item.reason);
    const isDeleting = deletingId === item._id;

    return (
      <View style={styles.entryCard}>
        <View style={styles.entryTop}>
          <View style={styles.entryTitleWrap}>
            <Text style={styles.entryTitle} numberOfLines={1}>
              {item.foodName}
            </Text>
            <View style={styles.entryDateRow}>
              <Calendar size={11} color={Theme.textMuted} />
              <Text style={styles.entryDate}>{formatDisplayDate(item.date)}</Text>
            </View>
          </View>
          <View
            style={[
              styles.rateBadge,
              { backgroundColor: rateTone.bg, borderColor: rateTone.border },
            ]}
          >
            <Text style={[styles.rateBadgeText, { color: rateTone.color }]}>
              {entryRate.toFixed(1)}%
            </Text>
          </View>
        </View>

        <View style={styles.entryPills}>
          <View style={styles.mealPill}>
            <Utensils size={10} color={Theme.textSecondary} />
            <Text style={styles.mealPillText}>{item.mealType}</Text>
          </View>
          <View
            style={[
              styles.reasonPill,
              { backgroundColor: reasonTone.bg, borderColor: reasonTone.border },
            ]}
          >
            <Text style={[styles.reasonPillText, { color: reasonTone.color }]}>
              {item.reason}
            </Text>
          </View>
        </View>

        <View style={styles.qtyGrid}>
          <View style={styles.qtyCell}>
            <Text style={styles.qtyLabel}>Prepared</Text>
            <Text style={styles.qtyValue}>
              {formatNumber(item.preparedQty)} {item.unit}
            </Text>
          </View>
          <View style={styles.qtyCell}>
            <Text style={styles.qtyLabel}>Served</Text>
            <Text style={styles.qtyValue}>
              {formatNumber(item.servedQty)} {item.unit}
            </Text>
          </View>
          <View style={styles.qtyCell}>
            <Text style={styles.qtyLabel}>Wasted</Text>
            <Text style={[styles.qtyValue, { color: rateTone.color }]}>
              {formatNumber(item.wastedQty)} {item.unit}
            </Text>
          </View>
          <View style={styles.qtyCell}>
            <Text style={styles.qtyLabel}>Est. Cost</Text>
            <Text style={styles.qtyValue}>
              {item.estimatedCost > 0 ? formatInr(item.estimatedCost) : '\u2014'}
            </Text>
          </View>
        </View>

        {item.notes ? <Text style={styles.entryNotes}>{item.notes}</Text> : null}

        <View style={styles.entryFooter}>
          <Text style={styles.entryTimestamp}>
            {item.createdAt ? `Logged ${formatDateTime(item.createdAt)}` : 'Logged'}
          </Text>
          {canDelete ? (
            <Pressable
              onPress={() => handleDelete(item)}
              disabled={isDeleting}
              style={styles.deleteBtn}
              hitSlop={6}
            >
              {isDeleting ? (
                <ActivityIndicator size="small" color={Theme.danger} />
              ) : (
                <>
                  <Trash2 size={13} color={Theme.danger} />
                  <Text style={styles.deleteBtnText}>Delete</Text>
                </>
              )}
            </Pressable>
          ) : null}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['bottom', 'left', 'right']}>
      <View style={styles.hairline} />

      {loading && !refreshing ? (
        <View style={styles.centerLoader}>
          <ActivityIndicator size="large" color={Theme.mint} />
          <Text style={styles.loaderText}>Loading food waste logs...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredEntries}
          keyExtractor={(item) => item._id}
          renderItem={renderEntry}
          ListHeaderComponent={listHeader}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void loadData({ isRefresh: true })}
              tintColor={Theme.mint}
              colors={[Theme.mint]}
              progressBackgroundColor={Theme.surface}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <AlertTriangle size={24} color={Theme.textMuted} />
              <Text style={styles.emptyTitle}>No waste logs match</Text>
              <Text style={styles.emptyBody}>
                {search || mealFilter !== 'ALL' || reasonFilter !== 'ALL'
                  ? 'Try clearing your search or filter chips.'
                  : 'Tap Log Waste above to record daily meal waste.'}
              </Text>
            </View>
          }
        />
      )}

      {/* Log Waste Modal */}
      <Modal
        visible={modalOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setModalOpen(false)}
      >
        <SafeAreaView
          style={styles.modalSafe}
          edges={['top', 'bottom', 'left', 'right']}
        >
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Log Food Waste</Text>
            <Pressable
              onPress={() => setModalOpen(false)}
              style={styles.modalCloseBtn}
              hitSlop={8}
            >
              <X size={20} color={Theme.textSecondary} />
            </Pressable>
          </View>

          <KeyboardAvoidingView
            style={styles.modalFlex}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <ScrollView
              contentContainerStyle={styles.modalScroll}
              keyboardShouldPersistTaps="handled"
            >
              {submitError ? (
                <View style={styles.errorBanner}>
                  <AlertCircle size={16} color={Theme.danger} />
                  <Text style={styles.errorBannerText}>{submitError}</Text>
                </View>
              ) : null}

              {/* Date + Quick Chips */}
              <View style={styles.fieldGroup}>
                <View style={styles.fieldLabelRow}>
                  <Text style={styles.fieldLabel}>Date (YYYY-MM-DD)</Text>
                  <View style={styles.quickDateRow}>
                    <Pressable
                      onPress={() =>
                        setForm((p) => ({ ...p, date: formatDateKey(new Date()) }))
                      }
                      style={styles.quickLinkPill}
                    >
                      <Text style={styles.quickLinkText}>Today</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        const y = new Date();
                        y.setDate(y.getDate() - 1);
                        setForm((p) => ({ ...p, date: formatDateKey(y) }));
                      }}
                      style={styles.quickLinkPill}
                    >
                      <Text style={styles.quickLinkText}>Yesterday</Text>
                    </Pressable>
                  </View>
                </View>
                <TextInput
                  value={form.date}
                  onChangeText={(date) => setForm((p) => ({ ...p, date }))}
                  placeholder="2027-01-01"
                  placeholderTextColor={Theme.textMuted}
                  style={[styles.input, formErrors.date && styles.inputError]}
                  autoCapitalize="none"
                />
                {formErrors.date ? (
                  <Text style={styles.fieldError}>{formErrors.date}</Text>
                ) : null}
              </View>

              {/* Meal Type */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Meal Type</Text>
                <View style={styles.wrapChips}>
                  {WASTE_MEAL_TYPES.map((m) => {
                    const active = form.mealType === m;
                    return (
                      <Pressable
                        key={m}
                        onPress={() => setForm((p) => ({ ...p, mealType: m }))}
                        style={[styles.selectChip, active && styles.selectChipActive]}
                      >
                        <Text
                          style={[
                            styles.selectChipText,
                            active && styles.selectChipTextActive,
                          ]}
                        >
                          {m}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Food Name (+ optional picker when view_nutrition permitted) */}
              <View style={styles.fieldGroup}>
                <View style={styles.fieldLabelRow}>
                  <Text style={styles.fieldLabel}>Food Name</Text>
                  {foodItems.length > 0 ? (
                    <Pressable
                      onPress={() => {
                        setPickerSearch('');
                        setPickerOpen(true);
                      }}
                      style={styles.quickLinkPill}
                    >
                      <Text style={styles.quickLinkText}>Pick Food Item</Text>
                    </Pressable>
                  ) : null}
                </View>
                <TextInput
                  value={form.foodName}
                  onChangeText={(foodName) => {
                    setForm((p) => ({
                      ...p,
                      foodName,
                      foodItem:
                        pickedFoodName && foodName === pickedFoodName
                          ? p.foodItem
                          : null,
                    }));
                    if (pickedFoodName && foodName !== pickedFoodName) {
                      setPickedFoodName(null);
                    }
                  }}
                  placeholder="e.g., Vegetable Pulao"
                  placeholderTextColor={Theme.textMuted}
                  maxLength={120}
                  style={[styles.input, formErrors.foodName && styles.inputError]}
                />
                {pickedFoodName ? (
                  <Text style={styles.linkedHint}>
                    Linked to nutrition item: {pickedFoodName}
                  </Text>
                ) : null}
                {formErrors.foodName ? (
                  <Text style={styles.fieldError}>{formErrors.foodName}</Text>
                ) : null}
              </View>

              {/* Unit */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Unit</Text>
                <View style={styles.wrapChips}>
                  {WASTE_UNITS.map((u) => {
                    const active = form.unit === u;
                    return (
                      <Pressable
                        key={u}
                        onPress={() =>
                          setForm((p) => ({ ...p, unit: u as WasteUnit }))
                        }
                        style={[styles.selectChip, active && styles.selectChipActive]}
                      >
                        <Text
                          style={[
                            styles.selectChipText,
                            active && styles.selectChipTextActive,
                          ]}
                        >
                          {u}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Quantities */}
              <View style={styles.qtyInputRow}>
                <View style={styles.qtyInputCol}>
                  <Text style={styles.fieldLabel}>Prepared *</Text>
                  <TextInput
                    value={form.preparedQty}
                    onChangeText={(preparedQty) =>
                      setForm((p) => ({ ...p, preparedQty }))
                    }
                    placeholder="0"
                    placeholderTextColor={Theme.textMuted}
                    keyboardType="decimal-pad"
                    style={[
                      styles.input,
                      formErrors.preparedQty && styles.inputError,
                    ]}
                  />
                  {formErrors.preparedQty ? (
                    <Text style={styles.fieldError}>{formErrors.preparedQty}</Text>
                  ) : null}
                </View>

                <View style={styles.qtyInputCol}>
                  <Text style={styles.fieldLabel}>Served</Text>
                  <TextInput
                    value={form.servedQty}
                    onChangeText={(servedQty) =>
                      setForm((p) => ({ ...p, servedQty }))
                    }
                    placeholder="0"
                    placeholderTextColor={Theme.textMuted}
                    keyboardType="decimal-pad"
                    style={[
                      styles.input,
                      formErrors.servedQty && styles.inputError,
                    ]}
                  />
                  {formErrors.servedQty ? (
                    <Text style={styles.fieldError}>{formErrors.servedQty}</Text>
                  ) : null}
                </View>

                <View style={styles.qtyInputCol}>
                  <Text style={styles.fieldLabel}>Wasted *</Text>
                  <TextInput
                    value={form.wastedQty}
                    onChangeText={(wastedQty) =>
                      setForm((p) => ({ ...p, wastedQty }))
                    }
                    placeholder="0"
                    placeholderTextColor={Theme.textMuted}
                    keyboardType="decimal-pad"
                    style={[
                      styles.input,
                      formErrors.wastedQty && styles.inputError,
                    ]}
                  />
                  {formErrors.wastedQty ? (
                    <Text style={styles.fieldError}>{formErrors.wastedQty}</Text>
                  ) : null}
                </View>
              </View>

              <View style={styles.balanceRow}>
                <Text
                  style={[
                    styles.balanceHint,
                    remainderPreview !== null && remainderPreview < -0.001
                      ? { color: Theme.danger }
                      : null,
                  ]}
                >
                  {remainderPreview === null
                    ? 'Rule: Served + Wasted \u2264 Prepared'
                    : remainderPreview < -0.001
                    ? `Exceeds Prepared by ${Math.abs(remainderPreview)} ${form.unit}`
                    : `Unaccounted / leftover: ${Math.max(0, remainderPreview)} ${form.unit}`}
                </Text>
                <Pressable onPress={fillServedRemainder} style={styles.quickLinkPill}>
                  <Text style={styles.quickLinkText}>Auto-fill Served</Text>
                </Pressable>
              </View>

              {/* Reason */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Reason</Text>
                <View style={styles.wrapChips}>
                  {WASTE_REASONS.map((r) => {
                    const active = form.reason === r;
                    return (
                      <Pressable
                        key={r}
                        onPress={() => setForm((p) => ({ ...p, reason: r }))}
                        style={[styles.selectChip, active && styles.selectChipActive]}
                      >
                        <Text
                          style={[
                            styles.selectChipText,
                            active && styles.selectChipTextActive,
                          ]}
                        >
                          {r}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Estimated Cost */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Estimated Cost ({'\u20B9'}, optional)</Text>
                <TextInput
                  value={form.estimatedCost}
                  onChangeText={(estimatedCost) =>
                    setForm((p) => ({ ...p, estimatedCost }))
                  }
                  placeholder="0"
                  placeholderTextColor={Theme.textMuted}
                  keyboardType="decimal-pad"
                  style={[
                    styles.input,
                    formErrors.estimatedCost && styles.inputError,
                  ]}
                />
                {formErrors.estimatedCost ? (
                  <Text style={styles.fieldError}>{formErrors.estimatedCost}</Text>
                ) : null}
              </View>

              {/* Notes */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Notes (optional)</Text>
                <TextInput
                  value={form.notes}
                  onChangeText={(notes) => setForm((p) => ({ ...p, notes }))}
                  placeholder="e.g., Afternoon attendance dropped after rain"
                  placeholderTextColor={Theme.textMuted}
                  maxLength={300}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  style={[styles.input, styles.textarea]}
                />
                {formErrors.notes ? (
                  <Text style={styles.fieldError}>{formErrors.notes}</Text>
                ) : null}
              </View>

              <Pressable
                onPress={() => void handleSubmit()}
                disabled={submitting}
                style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color={Theme.onMint} />
                ) : (
                  <Text style={styles.submitBtnText}>Save Waste Entry</Text>
                )}
              </Pressable>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      {/* Optional Food Item Picker Modal */}
      <Modal
        visible={pickerOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setPickerOpen(false)}
      >
        <View style={styles.pickerOverlay}>
          <SafeAreaView style={styles.pickerSheet} edges={['top', 'bottom']}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Food Item</Text>
              <Pressable onPress={() => setPickerOpen(false)} hitSlop={8}>
                <X size={20} color={Theme.textSecondary} />
              </Pressable>
            </View>
            <View style={styles.pickerSearchWrap}>
              <Search size={15} color={Theme.textMuted} />
              <TextInput
                value={pickerSearch}
                onChangeText={setPickerSearch}
                placeholder="Search food items..."
                placeholderTextColor={Theme.textMuted}
                style={styles.searchInput}
                autoFocus
              />
            </View>
            <FlatList
              data={filteredPickerItems}
              keyExtractor={(item) => item._id}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.pickerList}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => {
                    setForm((p) => ({
                      ...p,
                      foodName: item.name,
                      foodItem: item._id,
                    }));
                    setPickedFoodName(item.name);
                    setPickerOpen(false);
                  }}
                  style={styles.pickerItem}
                >
                  <Text style={styles.pickerItemName}>{item.name}</Text>
                  {item.category ? (
                    <Text style={styles.pickerItemMeta}>{item.category}</Text>
                  ) : null}
                </Pressable>
              )}
              ListEmptyComponent={
                <Text style={styles.emptyAnalyticsText}>No matching food items.</Text>
              }
            />
          </SafeAreaView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Theme.background,
  },
  hairline: {
    height: 1,
    backgroundColor: Theme.border,
  },
  centerLoader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loaderText: {
    color: Theme.textSecondary,
    fontSize: 13,
  },
  listContent: {
    padding: Spacing.three,
    paddingBottom: Spacing.five,
    gap: 10,
  },
  headerBlock: {
    gap: 12,
    marginBottom: 4,
  },
  topActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  topActionText: {
    flex: 1,
    minWidth: 0,
  },
  subtitle: {
    color: Theme.textSecondary,
    fontSize: 12.5,
  },
  topActionBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Theme.border,
    backgroundColor: Theme.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Theme.mint,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    height: 36,
  },
  primaryBtnText: {
    color: Theme.onMint,
    fontSize: 12.5,
    fontWeight: '700',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Theme.dangerBg,
    borderWidth: 1,
    borderColor: Theme.dangerBorder,
    borderRadius: Radius.md,
    padding: 10,
  },
  errorBannerText: {
    flex: 1,
    color: Theme.danger,
    fontSize: 12,
  },
  retryText: {
    color: Theme.text,
    fontSize: 12,
    fontWeight: '700',
  },
  analyticsCard: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    padding: 14,
    gap: 12,
  },
  analyticsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardHeading: {
    color: Theme.text,
    fontSize: 14,
    fontWeight: '700',
  },
  windowRow: {
    flexDirection: 'row',
    gap: 6,
  },
  windowPill: {
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Theme.border,
    backgroundColor: Theme.surfaceElevated,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  windowPillActive: {
    backgroundColor: Theme.mintMuted,
    borderColor: Theme.mintBorder,
  },
  windowPillText: {
    color: Theme.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  windowPillTextActive: {
    color: Theme.mint,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  kpiTile: {
    width: '48.5%',
    flexGrow: 1,
    backgroundColor: Theme.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    padding: 10,
    gap: 3,
  },
  kpiLabel: {
    color: Theme.textMuted,
    fontSize: 10.5,
    fontWeight: '600',
  },
  kpiValue: {
    color: Theme.text,
    fontSize: 19,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  trendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  kpiSub: {
    color: Theme.textSecondary,
    fontSize: 10,
  },
  breakdownSection: {
    borderTopWidth: 1,
    borderTopColor: Theme.border,
    paddingTop: 10,
    gap: 8,
  },
  breakdownTitle: {
    color: Theme.textSecondary,
    fontSize: 11.5,
    fontWeight: '700',
  },
  barItem: {
    gap: 4,
  },
  barTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  barLabel: {
    color: Theme.text,
    fontSize: 11.5,
    fontWeight: '600',
    flex: 1,
  },
  barMeta: {
    color: Theme.textSecondary,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  barTrack: {
    height: 6,
    borderRadius: Radius.pill,
    backgroundColor: Theme.neutralBg,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: Radius.pill,
  },
  mealBreakdownRow: {
    flexDirection: 'row',
    gap: 8,
  },
  mealMiniCard: {
    flex: 1,
    backgroundColor: Theme.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    padding: 8,
    gap: 2,
  },
  mealMiniTitle: {
    color: Theme.textSecondary,
    fontSize: 10.5,
    fontWeight: '600',
  },
  mealMiniRate: {
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  mealMiniSub: {
    color: Theme.textMuted,
    fontSize: 10,
  },
  topFoodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 3,
  },
  topFoodLeft: {
    flex: 1,
    minWidth: 0,
  },
  topFoodName: {
    color: Theme.text,
    fontSize: 12,
    fontWeight: '600',
  },
  topFoodSub: {
    color: Theme.textMuted,
    fontSize: 10.5,
  },
  topFoodRight: {
    alignItems: 'flex-end',
  },
  topFoodQty: {
    color: Theme.text,
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  topFoodCost: {
    color: Theme.warning,
    fontSize: 10.5,
    fontVariant: ['tabular-nums'],
  },
  emptyAnalyticsText: {
    color: Theme.textMuted,
    fontSize: 12,
    textAlign: 'center',
    paddingVertical: 8,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: {
    flex: 1,
    color: Theme.text,
    fontSize: 13.5,
  },
  chipsRow: {
    gap: 8,
    paddingRight: 8,
  },
  chip: {
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Theme.border,
    backgroundColor: Theme.surface,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipSm: {
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Theme.border,
    backgroundColor: Theme.surface,
    paddingHorizontal: 10,
    paddingVertical: 5,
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
  chipTextSm: {
    color: Theme.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  chipTextActive: {
    color: Theme.mint,
  },
  listSectionLabel: {
    color: Theme.textMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginTop: 2,
    marginLeft: 2,
  },
  entryCard: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    padding: 14,
    gap: 10,
  },
  entryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  entryTitleWrap: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  entryTitle: {
    color: Theme.text,
    fontSize: 15,
    fontWeight: '700',
  },
  entryDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  entryDate: {
    color: Theme.textMuted,
    fontSize: 11.5,
  },
  rateBadge: {
    borderWidth: 1,
    borderRadius: Radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  rateBadgeText: {
    fontSize: 11.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  entryPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  mealPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Theme.neutralBg,
    borderWidth: 1,
    borderColor: Theme.neutralBorder,
    borderRadius: Radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  mealPillText: {
    color: Theme.textSecondary,
    fontSize: 10.5,
    fontWeight: '600',
  },
  reasonPill: {
    borderWidth: 1,
    borderRadius: Radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  reasonPillText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  qtyGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    backgroundColor: Theme.surfaceElevated,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Theme.border,
    padding: 9,
  },
  qtyCell: {
    width: '22%',
    flexGrow: 1,
    gap: 2,
  },
  qtyLabel: {
    color: Theme.textMuted,
    fontSize: 9.5,
    fontWeight: '600',
  },
  qtyValue: {
    color: Theme.text,
    fontSize: 11.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  entryNotes: {
    color: Theme.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  entryFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: Theme.border,
    paddingTop: 8,
  },
  entryTimestamp: {
    color: Theme.textMuted,
    fontSize: 10.5,
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.sm,
    backgroundColor: Theme.dangerBg,
    borderWidth: 1,
    borderColor: Theme.dangerBorder,
  },
  deleteBtnText: {
    color: Theme.danger,
    fontSize: 11,
    fontWeight: '700',
  },
  emptyCard: {
    alignItems: 'center',
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    padding: 24,
    gap: 8,
  },
  emptyTitle: {
    color: Theme.text,
    fontSize: 15,
    fontWeight: '700',
  },
  emptyBody: {
    color: Theme.textMuted,
    fontSize: 12.5,
    textAlign: 'center',
  },
  restrictedWrap: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.four,
  },
  restrictedCard: {
    alignItems: 'center',
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.warningBorder,
    borderRadius: Radius.lg,
    padding: 24,
    gap: 10,
  },
  restrictedTitle: {
    color: Theme.text,
    fontSize: 18,
    fontWeight: '800',
  },
  restrictedBody: {
    color: Theme.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  modalSafe: {
    flex: 1,
    backgroundColor: Theme.background,
  },
  modalFlex: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Theme.border,
    backgroundColor: Theme.surface,
  },
  modalTitle: {
    color: Theme.text,
    fontSize: 16,
    fontWeight: '700',
  },
  modalCloseBtn: {
    padding: 2,
  },
  modalScroll: {
    padding: Spacing.three,
    paddingBottom: Spacing.five,
    gap: 14,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  fieldLabel: {
    color: Theme.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  quickDateRow: {
    flexDirection: 'row',
    gap: 6,
  },
  quickLinkPill: {
    backgroundColor: Theme.mintMuted,
    borderWidth: 1,
    borderColor: Theme.mintBorder,
    borderRadius: Radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  quickLinkText: {
    color: Theme.mint,
    fontSize: 10.5,
    fontWeight: '700',
  },
  input: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: Theme.text,
    fontSize: 14,
  },
  inputError: {
    borderColor: Theme.danger,
  },
  textarea: {
    minHeight: 74,
  },
  fieldError: {
    color: Theme.danger,
    fontSize: 11,
    fontWeight: '500',
  },
  linkedHint: {
    color: Theme.mint,
    fontSize: 11,
  },
  wrapChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  selectChip: {
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Theme.border,
    backgroundColor: Theme.surface,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  selectChipActive: {
    backgroundColor: Theme.mintMuted,
    borderColor: Theme.mintBorder,
  },
  selectChipText: {
    color: Theme.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  selectChipTextActive: {
    color: Theme.mint,
  },
  qtyInputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  qtyInputCol: {
    flex: 1,
    gap: 5,
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: -6,
  },
  balanceHint: {
    flex: 1,
    color: Theme.textMuted,
    fontSize: 11,
  },
  submitBtn: {
    backgroundColor: Theme.mint,
    borderRadius: Radius.md,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  submitBtnDisabled: {
    opacity: 0.6,
  },
  submitBtnText: {
    color: Theme.onMint,
    fontSize: 14.5,
    fontWeight: '800',
  },
  pickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    padding: Spacing.three,
  },
  pickerSheet: {
    maxHeight: '78%',
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  pickerSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    margin: 12,
    paddingHorizontal: 12,
    height: 40,
    backgroundColor: Theme.background,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
  },
  pickerList: {
    paddingHorizontal: 12,
    paddingBottom: 16,
  },
  pickerItem: {
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: Theme.border,
  },
  pickerItemName: {
    color: Theme.text,
    fontSize: 13.5,
    fontWeight: '600',
  },
  pickerItemMeta: {
    color: Theme.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
});