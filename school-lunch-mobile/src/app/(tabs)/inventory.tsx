import { useLocalSearchParams } from 'expo-router';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  Edit3,
  History,
  Package,
  Plus,
  Search,
  Trash2,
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
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Radius, Spacing, Theme } from '@/constants/theme';
import {
  createIngredient,
  deleteIngredient,
  getAlerts,
  listIngredients,
  listMovements,
  stockIn,
  stockOut,
  updateIngredient,
} from '@/features/inventory/api';
import {
  ingredientSchema,
  stockInOutSchema,
} from '@/features/inventory/schemas';
import type {
  AlertsResponse,
  Ingredient,
  IngredientStatus,
  StockMovement,
  Unit,
} from '@/features/inventory/types';
import { AppApiError } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/AuthContext';
import { formatDateTime, formatDisplayDate, getExpiryInfo } from '@/lib/date';

type FilterChip = 'all' | 'low' | 'expiring' | 'expired';

const CATEGORY_PRESETS = [
  'Produce',
  'Vegetables',
  'Dairy',
  'Pulses',
  'Grains',
  'Spices',
  'Meat',
  'Beverages',
  'Other',
];

const UNITS: { label: string; value: Unit }[] = [
  { label: 'g', value: 'g' },
  { label: 'ml', value: 'ml' },
  { label: 'piece', value: 'piece' },
];

const STATUSES: IngredientStatus[] = ['Active', 'Inactive'];

function formatQty(value: number | undefined | null): string {
  const safe = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  return safe.toLocaleString('en-IN');
}

function toInputDate(value?: string | null): string {
  if (!value) return '';
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value.trim());
  return match ? match[1] : '';
}

export default function InventoryScreen() {
  const { filter: routeFilter } = useLocalSearchParams<{ filter?: string }>();
  const { hasPermission } = useAuth();

  const canView = hasPermission('view_inventory');
  const canManage = hasPermission('manage_inventory');
  const canRecordMovement = hasPermission('record_stock_movement');

  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [alerts, setAlerts] = useState<AlertsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterChip>('all');

  // Add / Edit Ingredient Modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Ingredient | null>(null);
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState('');
  const [formUnit, setFormUnit] = useState<Unit>('g');
  const [formQty, setFormQty] = useState('0');
  const [formMinStock, setFormMinStock] = useState('0');
  const [formExpiry, setFormExpiry] = useState('');
  const [formStatus, setFormStatus] = useState<IngredientStatus>('Active');
  const [formFieldErrors, setFormFieldErrors] = useState<Record<string, string>>(
    {}
  );
  const [formApiError, setFormApiError] = useState<string | null>(null);
  const [formSubmitting, setFormSubmitting] = useState(false);

  // Stock-In / Stock-Out Modal state
  const [stockModalOpen, setStockModalOpen] = useState(false);
  const [stockMode, setStockMode] = useState<'in' | 'out'>('in');
  const [stockTarget, setStockTarget] = useState<Ingredient | null>(null);
  const [stockQty, setStockQty] = useState('');
  const [stockReason, setStockReason] = useState('');
  const [stockRef, setStockRef] = useState('');
  const [stockError, setStockError] = useState<string | null>(null);
  const [stockSubmitting, setStockSubmitting] = useState(false);

  // Movement History Modal state
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyTarget, setHistoryTarget] = useState<Ingredient | null>(null);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [movementsLoading, setMovementsLoading] = useState(false);
  const [movementsError, setMovementsError] = useState<string | null>(null);

  const mountedRef = useRef(true);

  useEffect(() => {
    if (
      routeFilter === 'all' ||
      routeFilter === 'low' ||
      routeFilter === 'expiring' ||
      routeFilter === 'expired'
    ) {
      setActiveFilter(routeFilter);
    }
  }, [routeFilter]);

  const loadInventory = useCallback(
    async (isRefresh = false) => {
      if (!canView) {
        setLoading(false);
        return;
      }
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setLoadError(null);

      try {
        const [ingRes, alertsRes] = await Promise.allSettled([
          listIngredients({ limit: 100 }),
          getAlerts(7),
        ]);

        if (!mountedRef.current) return;

        if (ingRes.status === 'fulfilled') {
          setIngredients(Array.isArray(ingRes.value.data) ? ingRes.value.data : []);
        } else {
          const msg =
            ingRes.reason instanceof Error
              ? ingRes.reason.message
              : 'Failed to load inventory.';
          setLoadError(msg);
        }

        if (alertsRes.status === 'fulfilled') {
          setAlerts(alertsRes.value.data ?? null);
        }
      } finally {
        if (mountedRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [canView]
  );

  useEffect(() => {
    mountedRef.current = true;
    void loadInventory(false);
    return () => {
      mountedRef.current = false;
    };
  }, [loadInventory]);

  // Computed summary counts using shared IST-safe expiry math
  const summary = useMemo(() => {
    const nowMs = Date.now();
    let lowCount = 0;
    let expiringCount = 0;
    let expiredCount = 0;

    for (const item of ingredients) {
      if (item.quantity <= item.minStockLevel) {
        lowCount += 1;
      }
      const exp = getExpiryInfo(item.expiryDate, nowMs);
      if (exp.isExpired) expiredCount += 1;
      else if (exp.isWithin7d) expiringCount += 1;
    }

    return {
      total: ingredients.length,
      low: alerts?.lowStock ? Math.max(lowCount, alerts.lowStock.length) : lowCount,
      expiring: alerts?.expiringSoon
        ? Math.max(expiringCount, alerts.expiringSoon.length)
        : expiringCount,
      expired: alerts?.expired
        ? Math.max(expiredCount, alerts.expired.length)
        : expiredCount,
    };
  }, [ingredients, alerts]);

  const filteredIngredients = useMemo(() => {
    const nowMs = Date.now();
    const q = searchQuery.trim().toLowerCase();

    return ingredients.filter((item) => {
      if (q) {
        const matchesName = item.name.toLowerCase().includes(q);
        const matchesCat = (item.category ?? '').toLowerCase().includes(q);
        if (!matchesName && !matchesCat) return false;
      }

      if (activeFilter === 'low') {
        return item.quantity <= item.minStockLevel;
      }
      if (activeFilter === 'expiring') {
        const exp = getExpiryInfo(item.expiryDate, nowMs);
        return !exp.isExpired && exp.isWithin7d;
      }
      if (activeFilter === 'expired') {
        const exp = getExpiryInfo(item.expiryDate, nowMs);
        return exp.isExpired;
      }
      return true;
    });
  }, [ingredients, searchQuery, activeFilter]);

  // -------------------------------------------------------------------------
  // Add / Edit Modal handlers
  // -------------------------------------------------------------------------

  const openCreateModal = () => {
    setEditingItem(null);
    setFormName('');
    setFormCategory('');
    setFormUnit('g');
    setFormQty('0');
    setFormMinStock('0');
    setFormExpiry('');
    setFormStatus('Active');
    setFormFieldErrors({});
    setFormApiError(null);
    setFormOpen(true);
  };

  const openEditModal = (item: Ingredient) => {
    setEditingItem(item);
    setFormName(item.name);
    setFormCategory(item.category ?? '');
    setFormUnit(item.unit);
    setFormQty(String(item.quantity));
    setFormMinStock(String(item.minStockLevel));
    setFormExpiry(toInputDate(item.expiryDate));
    setFormStatus(item.status ?? 'Active');
    setFormFieldErrors({});
    setFormApiError(null);
    setFormOpen(true);
  };

  const handleSaveIngredient = async () => {
    if (formSubmitting) return;
    setFormFieldErrors({});
    setFormApiError(null);

    const parsed = ingredientSchema.safeParse({
      name: formName,
      category: formCategory || undefined,
      unit: formUnit,
      quantity: formQty === '' ? 0 : Number(formQty),
      minStockLevel: formMinStock === '' ? 0 : Number(formMinStock),
      expiryDate: formExpiry.trim() ? formExpiry.trim() : null,
      vendor: editingItem?.vendor ?? null,
      status: formStatus,
    });

    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!errs[key]) errs[key] = issue.message;
      }
      setFormFieldErrors(errs);
      return;
    }

    const payload = {
      name: parsed.data.name,
      category: parsed.data.category || undefined,
      unit: parsed.data.unit,
      quantity: parsed.data.quantity,
      minStockLevel: parsed.data.minStockLevel,
      expiryDate: parsed.data.expiryDate ?? null,
      vendor: parsed.data.vendor ?? null,
      status: parsed.data.status,
    };

    setFormSubmitting(true);
    try {
      if (editingItem) {
        await updateIngredient(editingItem._id, payload);
        setActionMessage(`Updated "${payload.name}".`);
      } else {
        await createIngredient(payload);
        setActionMessage(`Added "${payload.name}" to inventory.`);
      }
      setFormOpen(false);
      await loadInventory(true);
    } catch (err) {
      if (err instanceof AppApiError) {
        if (err.details.length > 0) {
          const errs: Record<string, string> = {};
          for (const d of err.details) {
            const key = (d.field || '').split('.').pop();
            if (key && !errs[key]) errs[key] = d.message;
          }
          setFormFieldErrors(errs);
        }
        setFormApiError(err.message);
      } else if (err instanceof Error) {
        setFormApiError(err.message);
      } else {
        setFormApiError('Could not save ingredient.');
      }
    } finally {
      setFormSubmitting(false);
    }
  };

  // -------------------------------------------------------------------------
  // Stock-In / Stock-Out handlers
  // -------------------------------------------------------------------------

  const openStockModal = (item: Ingredient, mode: 'in' | 'out') => {
    setStockTarget(item);
    setStockMode(mode);
    setStockQty('');
    setStockReason('');
    setStockRef('');
    setStockError(null);
    setStockModalOpen(true);
  };

  const handleStockSubmit = async () => {
    if (!stockTarget || stockSubmitting) return;
    setStockError(null);

    const parsed = stockInOutSchema.safeParse({
      quantity: stockQty === '' ? 0 : Number(stockQty),
      reason: stockReason,
      reference: stockRef.trim() ? stockRef.trim() : null,
    });

    if (!parsed.success) {
      setStockError(parsed.error.issues[0]?.message ?? 'Invalid stock input.');
      return;
    }

    setStockSubmitting(true);
    try {
      const payload = {
        quantity: parsed.data.quantity,
        reason: parsed.data.reason,
        reference: parsed.data.reference ?? null,
      };
      if (stockMode === 'in') {
        await stockIn(stockTarget._id, payload);
        setActionMessage(
          `Added ${payload.quantity} ${stockTarget.unit} to "${stockTarget.name}".`
        );
      } else {
        await stockOut(stockTarget._id, payload);
        setActionMessage(
          `Removed ${payload.quantity} ${stockTarget.unit} from "${stockTarget.name}".`
        );
      }
      setStockModalOpen(false);
      await loadInventory(true);
    } catch (err) {
      setStockError(
        err instanceof AppApiError || err instanceof Error
          ? err.message
          : 'Could not update stock.'
      );
    } finally {
      setStockSubmitting(false);
    }
  };

  // -------------------------------------------------------------------------
  // Movement History handler
  // -------------------------------------------------------------------------

  const openHistoryModal = async (item: Ingredient) => {
    setHistoryTarget(item);
    setMovements([]);
    setMovementsError(null);
    setHistoryOpen(true);
    setMovementsLoading(true);
    try {
      const res = await listMovements(item._id, { page: 1, limit: 25 });
      setMovements(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setMovementsError(
        err instanceof AppApiError || err instanceof Error
          ? err.message
          : 'Failed to load stock movements.'
      );
    } finally {
      setMovementsLoading(false);
    }
  };

  // -------------------------------------------------------------------------
  // Delete handler
  // -------------------------------------------------------------------------

  const confirmDelete = (item: Ingredient) => {
    Alert.alert(
      'Delete Ingredient',
      `Delete "${item.name}"? If this ingredient has stock movements, set it Inactive instead.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              try {
                await deleteIngredient(item._id);
                setActionMessage(`Deleted "${item.name}".`);
                await loadInventory(true);
              } catch (err) {
                setLoadError(
                  err instanceof AppApiError || err instanceof Error
                    ? err.message
                    : 'Could not delete ingredient.'
                );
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

  const renderIngredientCard = ({ item }: { item: Ingredient }) => {
    const exp = getExpiryInfo(item.expiryDate);
    const isOut = item.quantity <= 0;
    const isLow = !isOut && item.quantity <= item.minStockLevel;

    const expPillStyle = exp.isExpired
      ? styles.pillDanger
      : exp.isToday || exp.isWithin7d
        ? styles.pillWarning
        : styles.pillNeutral;
    const expTextStyle = exp.isExpired
      ? styles.pillTextDanger
      : exp.isToday || exp.isWithin7d
        ? styles.pillTextWarning
        : styles.pillTextNeutral;

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.cardTitleGroup}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={styles.cardSubtitle}>
              {(item.category || 'Uncategorized')} • Unit: {item.unit}
              {item.status === 'Inactive' ? ' • Inactive' : ''}
            </Text>
          </View>

          {isOut ? (
            <View style={[styles.pill, styles.pillDanger]}>
              <Text style={[styles.pillText, styles.pillTextDanger]}>
                Out of Stock
              </Text>
            </View>
          ) : isLow ? (
            <View style={[styles.pill, styles.pillWarning]}>
              <Text style={[styles.pillText, styles.pillTextWarning]}>
                Low Stock
              </Text>
            </View>
          ) : (
            <View style={[styles.pill, styles.pillMint]}>
              <Text style={[styles.pillText, styles.pillTextMint]}>
                In Stock
              </Text>
            </View>
          )}
        </View>

        <View style={styles.metricsRow}>
          <View style={styles.metricBox}>
            <Text style={styles.metricLabel}>CURRENT QTY</Text>
            <Text style={styles.metricValue}>
              {formatQty(item.quantity)} {item.unit}
            </Text>
          </View>
          <View style={styles.metricBox}>
            <Text style={styles.metricLabel}>MIN STOCK</Text>
            <Text style={styles.metricValue}>
              {formatQty(item.minStockLevel)} {item.unit}
            </Text>
          </View>
          <View style={styles.metricBox}>
            <Text style={styles.metricLabel}>EXPIRY DATE</Text>
            <Text style={styles.metricValue}>
              {formatDisplayDate(item.expiryDate)}
            </Text>
          </View>
        </View>

        <View style={styles.cardFooter}>
          <View style={[styles.pill, expPillStyle]}>
            <Clock
              size={11}
              color={
                exp.isExpired
                  ? Theme.danger
                  : exp.isToday || exp.isWithin7d
                    ? Theme.warning
                    : Theme.textSecondary
              }
            />
            <Text style={[styles.pillText, expTextStyle]}>{exp.label}</Text>
          </View>

          <View style={styles.actionsRow}>
            {canRecordMovement ? (
              <>
                <Pressable
                  onPress={() => openStockModal(item, 'in')}
                  style={styles.actionBtnMint}
                  accessibilityLabel={`Stock in ${item.name}`}
                >
                  <ArrowDownLeft size={13} color={Theme.mint} />
                  <Text style={styles.actionBtnMintText}>In</Text>
                </Pressable>
                <Pressable
                  onPress={() => openStockModal(item, 'out')}
                  style={styles.actionBtnWarning}
                  accessibilityLabel={`Stock out ${item.name}`}
                >
                  <ArrowUpRight size={13} color={Theme.warning} />
                  <Text style={styles.actionBtnWarningText}>Out</Text>
                </Pressable>
              </>
            ) : null}

            <Pressable
              onPress={() => void openHistoryModal(item)}
              style={styles.iconActionBtn}
              accessibilityLabel={`Movement history for ${item.name}`}
            >
              <History size={14} color={Theme.textSecondary} />
            </Pressable>

            {canManage ? (
              <>
                <Pressable
                  onPress={() => openEditModal(item)}
                  style={styles.iconActionBtn}
                  accessibilityLabel={`Edit ${item.name}`}
                >
                  <Edit3 size={14} color={Theme.textSecondary} />
                </Pressable>
                <Pressable
                  onPress={() => confirmDelete(item)}
                  style={styles.iconActionDangerBtn}
                  accessibilityLabel={`Delete ${item.name}`}
                >
                  <Trash2 size={14} color={Theme.danger} />
                </Pressable>
              </>
            ) : null}
          </View>
        </View>
      </View>
    );
  };

  const chips: { key: FilterChip; label: string; count: number }[] = [
    { key: 'all', label: 'All', count: summary.total },
    { key: 'low', label: 'Low Stock', count: summary.low },
    { key: 'expiring', label: 'Expiring (7d)', count: summary.expiring },
    { key: 'expired', label: 'Expired', count: summary.expired },
  ];

  const listHeader = (
    <View style={styles.headerContainer}>
      <View style={styles.topRow}>
        <View style={styles.flex}>
          <Text style={styles.eyebrow}>INVENTORY & EXPIRY</Text>
          <Text style={styles.screenTitle}>Kitchen Stock</Text>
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
            <Text style={styles.addButtonText}>Add Item</Text>
          </Pressable>
        ) : null}
      </View>

      {/* Summary Strip */}
      <View style={styles.summaryStrip}>
        <View style={styles.summaryCell}>
          <Text style={styles.summaryNum}>{summary.total}</Text>
          <Text style={styles.summaryLabel}>Total</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryCell}>
          <Text style={[styles.summaryNum, { color: Theme.warning }]}>
            {summary.low}
          </Text>
          <Text style={styles.summaryLabel}>Low Stock</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryCell}>
          <Text style={[styles.summaryNum, { color: Theme.warning }]}>
            {summary.expiring}
          </Text>
          <Text style={styles.summaryLabel}>Expiring 7d</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryCell}>
          <Text style={[styles.summaryNum, { color: Theme.danger }]}>
            {summary.expired}
          </Text>
          <Text style={styles.summaryLabel}>Expired</Text>
        </View>
      </View>

      {/* Search Bar */}
      <View style={styles.searchBar}>
        <Search size={16} color={Theme.textMuted} />
        <TextInput
          style={styles.searchInput}
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search ingredient or category…"
          placeholderTextColor={Theme.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
        {searchQuery ? (
          <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
            <X size={16} color={Theme.textSecondary} />
          </Pressable>
        ) : null}
      </View>

      {/* Filter Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsRow}
      >
        {chips.map((chip) => {
          const active = activeFilter === chip.key;
          return (
            <Pressable
              key={chip.key}
              onPress={() => setActiveFilter(chip.key)}
              style={[styles.chip, active ? styles.chipActive : null]}
            >
              <Text
                style={[styles.chipText, active ? styles.chipTextActive : null]}
              >
                {chip.label} ({chip.count})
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
            onPress={() => void loadInventory(false)}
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
          <Text style={styles.emptyTitle}>Inventory Access Restricted</Text>
          <Text style={styles.emptySubtitle}>
            Your current role does not have permission to view kitchen inventory.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <FlatList
        data={loading ? [] : filteredIngredients}
        keyExtractor={(item) => item._id}
        renderItem={renderIngredientCard}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          loading ? (
            <View style={styles.centeredEmpty}>
              <ActivityIndicator size="large" color={Theme.mint} />
              <Text style={styles.emptySubtitle}>Loading inventory…</Text>
            </View>
          ) : (
            <View style={styles.centeredEmpty}>
              <Package size={28} color={Theme.textMuted} />
              <Text style={styles.emptyTitle}>No ingredients found</Text>
              <Text style={styles.emptySubtitle}>
                {searchQuery || activeFilter !== 'all'
                  ? 'Try clearing your search or switching filter chips.'
                  : 'Tap "Add Item" to record your first kitchen ingredient.'}
              </Text>
            </View>
          )
        }
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadInventory(true)}
            tintColor={Theme.mint}
            colors={[Theme.mint]}
            progressBackgroundColor={Theme.surface}
          />
        }
      />

      {/* Add / Edit Ingredient Modal */}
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
                    {editingItem ? 'Edit Ingredient' : 'Add Ingredient'}
                  </Text>
                  <Pressable onPress={() => setFormOpen(false)} hitSlop={8}>
                    <X size={20} color={Theme.textSecondary} />
                  </Pressable>
                </View>

                {formApiError ? (
                  <View style={styles.errorBanner}>
                    <AlertCircle size={16} color={Theme.danger} />
                    <Text style={styles.errorBannerText}>{formApiError}</Text>
                  </View>
                ) : null}

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Ingredient Name *</Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={formName}
                    onChangeText={setFormName}
                    placeholder="e.g. Basmati Rice"
                    placeholderTextColor={Theme.textMuted}
                  />
                  {formFieldErrors.name ? (
                    <Text style={styles.fieldError}>{formFieldErrors.name}</Text>
                  ) : null}
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Category</Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={formCategory}
                    onChangeText={setFormCategory}
                    placeholder="e.g. Grains, Produce, Dairy"
                    placeholderTextColor={Theme.textMuted}
                  />
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.presetRow}
                  >
                    {CATEGORY_PRESETS.map((cat) => (
                      <Pressable
                        key={cat}
                        onPress={() => setFormCategory(cat)}
                        style={[
                          styles.presetChip,
                          formCategory === cat ? styles.presetChipActive : null,
                        ]}
                      >
                        <Text
                          style={[
                            styles.presetChipText,
                            formCategory === cat
                              ? styles.presetChipTextActive
                              : null,
                          ]}
                        >
                          {cat}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Base Unit *</Text>
                  <View style={styles.segmentRow}>
                    {UNITS.map((u) => {
                      const active = formUnit === u.value;
                      return (
                        <Pressable
                          key={u.value}
                          onPress={() => setFormUnit(u.value)}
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
                            {u.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.twoColRow}>
                  <View style={[styles.fieldGroup, styles.flex]}>
                    <Text style={styles.fieldLabel}>Quantity</Text>
                    <TextInput
                      style={styles.fieldInput}
                      value={formQty}
                      onChangeText={setFormQty}
                      keyboardType="numeric"
                      placeholder="0"
                      placeholderTextColor={Theme.textMuted}
                    />
                    {formFieldErrors.quantity ? (
                      <Text style={styles.fieldError}>
                        {formFieldErrors.quantity}
                      </Text>
                    ) : null}
                  </View>

                  <View style={[styles.fieldGroup, styles.flex]}>
                    <Text style={styles.fieldLabel}>Min Stock Level</Text>
                    <TextInput
                      style={styles.fieldInput}
                      value={formMinStock}
                      onChangeText={setFormMinStock}
                      keyboardType="numeric"
                      placeholder="0"
                      placeholderTextColor={Theme.textMuted}
                    />
                    {formFieldErrors.minStockLevel ? (
                      <Text style={styles.fieldError}>
                        {formFieldErrors.minStockLevel}
                      </Text>
                    ) : null}
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>
                    Expiry Date (YYYY-MM-DD, optional)
                  </Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={formExpiry}
                    onChangeText={setFormExpiry}
                    placeholder="2027-01-15"
                    placeholderTextColor={Theme.textMuted}
                    autoCapitalize="none"
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Status</Text>
                  <View style={styles.segmentRow}>
                    {STATUSES.map((s) => {
                      const active = formStatus === s;
                      return (
                        <Pressable
                          key={s}
                          onPress={() => setFormStatus(s)}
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
                            {s}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <Pressable
                  onPress={handleSaveIngredient}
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
                      {editingItem ? 'Save Changes' : 'Create Ingredient'}
                    </Text>
                  )}
                </Pressable>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      {/* Stock-In / Stock-Out Modal */}
      <Modal
        visible={stockModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setStockModalOpen(false)}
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
                    {stockMode === 'in' ? 'Record Stock In' : 'Record Stock Out'}
                  </Text>
                  <Pressable
                    onPress={() => setStockModalOpen(false)}
                    hitSlop={8}
                  >
                    <X size={20} color={Theme.textSecondary} />
                  </Pressable>
                </View>

                {stockTarget ? (
                  <View style={styles.stockContextBox}>
                    <Text style={styles.stockContextName}>
                      {stockTarget.name}
                    </Text>
                    <Text style={styles.stockContextQty}>
                      Available: {formatQty(stockTarget.quantity)}{' '}
                      {stockTarget.unit}
                    </Text>
                  </View>
                ) : null}

                {stockError ? (
                  <View style={styles.errorBanner}>
                    <AlertCircle size={16} color={Theme.danger} />
                    <Text style={styles.errorBannerText}>{stockError}</Text>
                  </View>
                ) : null}

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>
                    Quantity ({stockTarget?.unit ?? 'unit'}) *
                  </Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={stockQty}
                    onChangeText={setStockQty}
                    keyboardType="numeric"
                    placeholder="Enter quantity > 0"
                    placeholderTextColor={Theme.textMuted}
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Reason / Notes</Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={stockReason}
                    onChangeText={setStockReason}
                    placeholder={
                      stockMode === 'in'
                        ? 'e.g. Morning delivery'
                        : 'e.g. Lunch prep usage'
                    }
                    placeholderTextColor={Theme.textMuted}
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Reference (optional)</Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={stockRef}
                    onChangeText={setStockRef}
                    placeholder="e.g. PO-2026-001"
                    placeholderTextColor={Theme.textMuted}
                  />
                </View>

                <Pressable
                  onPress={handleStockSubmit}
                  disabled={stockSubmitting}
                  style={[
                    styles.primaryBtn,
                    stockSubmitting ? styles.disabled : null,
                  ]}
                >
                  {stockSubmitting ? (
                    <ActivityIndicator size="small" color={Theme.onMint} />
                  ) : (
                    <Text style={styles.primaryBtnText}>
                      {stockMode === 'in'
                        ? 'Confirm Stock In'
                        : 'Confirm Stock Out'}
                    </Text>
                  )}
                </Pressable>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      {/* Movement History Modal */}
      <Modal
        visible={historyOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setHistoryOpen(false)}
      >
        <SafeAreaView style={styles.modalBackdrop}>
          <View style={styles.historyContainer}>
            <View style={styles.modalHeader}>
              <View style={styles.flex}>
                <Text style={styles.modalTitle}>Movement History</Text>
                <Text style={styles.cardSubtitle}>
                  {historyTarget?.name ?? ''}
                </Text>
              </View>
              <Pressable onPress={() => setHistoryOpen(false)} hitSlop={8}>
                <X size={20} color={Theme.textSecondary} />
              </Pressable>
            </View>

            {movementsLoading ? (
              <View style={styles.centeredEmpty}>
                <ActivityIndicator size="large" color={Theme.mint} />
                <Text style={styles.emptySubtitle}>Loading movements…</Text>
              </View>
            ) : movementsError ? (
              <View style={styles.errorBanner}>
                <AlertCircle size={16} color={Theme.danger} />
                <Text style={styles.errorBannerText}>{movementsError}</Text>
              </View>
            ) : (
              <FlatList
                data={movements}
                keyExtractor={(m) => m._id}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.movementsList}
                ListEmptyComponent={
                  <View style={styles.centeredEmpty}>
                    <History size={24} color={Theme.textMuted} />
                    <Text style={styles.emptySubtitle}>
                      No stock movements recorded yet.
                    </Text>
                  </View>
                }
                renderItem={({ item: m }) => {
                  const isIn = m.type === 'IN';
                  const isOut = m.type === 'OUT';
                  return (
                    <View style={styles.movementRow}>
                      <View style={styles.movementTop}>
                        <View
                          style={[
                            styles.pill,
                            isIn
                              ? styles.pillMint
                              : isOut
                                ? styles.pillDanger
                                : styles.pillWarning,
                          ]}
                        >
                          <Text
                            style={[
                              styles.pillText,
                              isIn
                                ? styles.pillTextMint
                                : isOut
                                  ? styles.pillTextDanger
                                  : styles.pillTextWarning,
                            ]}
                          >
                            {m.type}
                          </Text>
                        </View>
                        <Text style={styles.movementQty}>
                          {isIn ? '+' : isOut ? '-' : ''}
                          {formatQty(m.quantity)} {historyTarget?.unit ?? ''}
                        </Text>
                        <Text style={styles.movementDate}>
                          {formatDateTime(m.createdAt)}
                        </Text>
                      </View>
                      <Text style={styles.movementMeta}>
                        {formatQty(m.quantityBefore)} →{' '}
                        {formatQty(m.quantityAfter)}{' '}
                        {historyTarget?.unit ?? ''}
                        {m.reason ? ` • ${m.reason}` : ''}
                      </Text>
                    </View>
                  );
                }}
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
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  summaryCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  summaryNum: {
    color: Theme.text,
    fontSize: 17,
    fontWeight: '700',
  },
  summaryLabel: {
    color: Theme.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  summaryDivider: {
    width: 1,
    height: 26,
    backgroundColor: Theme.border,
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
  chipsRow: {
    gap: 8,
    paddingVertical: 2,
  },
  chip: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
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
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardTitleGroup: {
    flex: 1,
    gap: 2,
  },
  cardTitle: {
    color: Theme.text,
    fontSize: 16,
    fontWeight: '700',
  },
  cardSubtitle: {
    color: Theme.textSecondary,
    fontSize: 12,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  metricBox: {
    flex: 1,
    backgroundColor: Theme.background,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    padding: 10,
    gap: 3,
  },
  metricLabel: {
    color: Theme.textMuted,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  metricValue: {
    color: Theme.text,
    fontSize: 13,
    fontWeight: '700',
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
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
  pillDanger: {
    backgroundColor: Theme.dangerBg,
    borderColor: Theme.dangerBorder,
  },
  pillNeutral: {
    backgroundColor: Theme.neutralBg,
    borderColor: Theme.neutralBorder,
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
  pillTextDanger: {
    color: Theme.danger,
  },
  pillTextNeutral: {
    color: Theme.textSecondary,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionBtnMint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Theme.mintMuted,
    borderWidth: 1,
    borderColor: Theme.mintBorder,
    borderRadius: Radius.sm,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  actionBtnMintText: {
    color: Theme.mint,
    fontSize: 12,
    fontWeight: '700',
  },
  actionBtnWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Theme.warningBg,
    borderWidth: 1,
    borderColor: Theme.warningBorder,
    borderRadius: Radius.sm,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  actionBtnWarningText: {
    color: Theme.warning,
    fontSize: 12,
    fontWeight: '700',
  },
  iconActionBtn: {
    width: 30,
    height: 30,
    borderRadius: Radius.sm,
    backgroundColor: Theme.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconActionDangerBtn: {
    width: 30,
    height: 30,
    borderRadius: Radius.sm,
    backgroundColor: Theme.dangerBg,
    borderWidth: 1,
    borderColor: Theme.dangerBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centeredEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.five,
    paddingHorizontal: Spacing.three,
    gap: 8,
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
  modalScroll: {
    flexGrow: 1,
    justifyContent: 'center',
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
    paddingVertical: 11,
    color: Theme.text,
    fontSize: 14,
  },
  fieldError: {
    color: Theme.danger,
    fontSize: 12,
  },
  presetRow: {
    gap: 6,
    paddingTop: 4,
  },
  presetChip: {
    backgroundColor: Theme.background,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  presetChipActive: {
    backgroundColor: Theme.mintMuted,
    borderColor: Theme.mintBorder,
  },
  presetChipText: {
    color: Theme.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  presetChipTextActive: {
    color: Theme.mint,
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Theme.background,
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
  twoColRow: {
    flexDirection: 'row',
    gap: 10,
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
  stockContextBox: {
    backgroundColor: Theme.background,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    padding: 12,
    gap: 2,
  },
  stockContextName: {
    color: Theme.text,
    fontSize: 15,
    fontWeight: '700',
  },
  stockContextQty: {
    color: Theme.mint,
    fontSize: 13,
    fontWeight: '600',
  },
  historyContainer: {
    flex: 1,
    padding: Spacing.three,
    gap: 14,
  },
  movementsList: {
    gap: 10,
    paddingBottom: Spacing.four,
  },
  movementRow: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    padding: 12,
    gap: 6,
  },
  movementTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  movementQty: {
    color: Theme.text,
    fontSize: 14,
    fontWeight: '700',
  },
  movementDate: {
    marginLeft: 'auto',
    color: Theme.textMuted,
    fontSize: 11,
  },
  movementMeta: {
    color: Theme.textSecondary,
    fontSize: 12,
  },
  disabled: {
    opacity: 0.65,
  },
});
