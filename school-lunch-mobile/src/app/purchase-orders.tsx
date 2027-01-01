import {
  AlertCircle,
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  PackageCheck,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  Truck,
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
  createPurchaseOrder,
  deletePurchaseOrder,
  listIngredientOptions,
  listPurchaseOrders,
  listVendorOptions,
  updatePurchaseOrderStatus,
} from '@/features/purchase-orders/api';
import {
  type RawPOForm,
  type RawPOItemRow,
  validatePOForm,
} from '@/features/purchase-orders/schemas';
import {
  type IngredientOption,
  PO_STATUSES,
  PO_UNITS,
  type POItem,
  type POStatus,
  type POUnit,
  type PurchaseOrder,
  type VendorOption,
} from '@/features/purchase-orders/types';
import { AppApiError } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/AuthContext';
import { formatDateKey, formatDisplayDate } from '@/lib/date';

type StatusFilter = 'ALL' | POStatus;

const CREATE_STATUS_OPTIONS: POStatus[] = ['Draft', 'Pending', 'Ordered', 'Received'];

function formatInr(amount: number): string {
  if (!Number.isFinite(amount)) return '\u20B90';
  return `\u20B9${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return '0';
  return n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

function getStatusTone(status: POStatus) {
  switch (status) {
    case 'Received':
      return { color: Theme.mint, bg: Theme.mintMuted, border: Theme.mintBorder };
    case 'Ordered':
      return { color: Theme.sky, bg: Theme.skyBg, border: Theme.skyBorder };
    case 'Pending':
      return { color: Theme.warning, bg: Theme.warningBg, border: Theme.warningBorder };
    case 'Cancelled':
      return { color: Theme.danger, bg: Theme.dangerBg, border: Theme.dangerBorder };
    case 'Draft':
    default:
      return {
        color: Theme.textSecondary,
        bg: Theme.neutralBg,
        border: Theme.neutralBorder,
      };
  }
}

function getVendorName(vendor: PurchaseOrder['vendor']): string {
  if (typeof vendor === 'string') return 'Unknown vendor';
  return vendor?.name || 'Unknown vendor';
}

function getVendorContact(vendor: PurchaseOrder['vendor']): string | null {
  if (typeof vendor === 'string' || !vendor) return null;
  const parts = [vendor.contactPerson, vendor.phone].filter(Boolean);
  return parts.length > 0 ? parts.join(' \u00B7 ') : null;
}

function getIngredientName(ref: POItem['ingredient']): string {
  if (typeof ref === 'string') return 'Ingredient';
  return ref?.name || 'Ingredient';
}

function getIngredientStock(ref: POItem['ingredient']): number | null {
  if (typeof ref === 'string' || !ref) return null;
  return typeof ref.quantity === 'number' ? ref.quantity : null;
}

function safePOUnit(raw?: string): POUnit {
  if (raw && PO_UNITS.includes(raw as POUnit)) return raw as POUnit;
  return 'g';
}

function futureDateKey(daysAhead: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return formatDateKey(d);
}

function makeEmptyForm(): RawPOForm {
  return {
    vendorId: '',
    expectedDelivery: futureDateKey(3),
    status: 'Pending',
    items: [],
    notes: '',
  };
}

export default function PurchaseOrdersScreen() {
  const { user, hasPermission } = useAuth();

  const canView = hasPermission('view_purchase_orders');
  const canCreate = hasPermission('create_purchase_order');
  const canApprove = hasPermission('approve_purchase_order');
  const canReceive = hasPermission('receive_purchase_order');
  const canViewVendors = hasPermission('view_vendors');
  const canViewInventory = hasPermission('view_inventory');

  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [search, setSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Reference options for create form
  const [vendors, setVendors] = useState<VendorOption[]>([]);
  const [ingredients, setIngredients] = useState<IngredientOption[]>([]);
  const [optionsError, setOptionsError] = useState<string | null>(null);

  // Detail modal
  const [detailOrder, setDetailOrder] = useState<PurchaseOrder | null>(null);

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<RawPOForm>(makeEmptyForm);
  const [pickedVendorName, setPickedVendorName] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Searchable pickers
  const [vendorPickerOpen, setVendorPickerOpen] = useState(false);
  const [vendorSearch, setVendorSearch] = useState('');
  const [ingPickerOpen, setIngPickerOpen] = useState(false);
  const [ingSearch, setIngSearch] = useState('');

  const loadOrders = useCallback(
    async (opts?: { isRefresh?: boolean }) => {
      if (!canView) {
        setLoading(false);
        setRefreshing(false);
        return;
      }

      if (opts?.isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      try {
        const res = await listPurchaseOrders({ limit: 150 });
        const list = Array.isArray(res.data) ? res.data : [];
        setOrders(list);
        setDetailOrder((prev) =>
          prev ? list.find((o) => o._id === prev._id) ?? null : null
        );
      } catch (err) {
        setError(
          err instanceof AppApiError
            ? err.message
            : 'Could not load purchase orders.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [canView]
  );

  const loadPickerOptions = useCallback(async () => {
    if (!canCreate) return;
    setOptionsError(null);

    const tasks: Promise<unknown>[] = [];
    if (canViewVendors) {
      tasks.push(
        listVendorOptions().then((res) => {
          if (Array.isArray(res.data)) setVendors(res.data);
        })
      );
    }
    if (canViewInventory) {
      tasks.push(
        listIngredientOptions().then((res) => {
          if (Array.isArray(res.data)) setIngredients(res.data);
        })
      );
    }

    const settled = await Promise.allSettled(tasks);
    const failed = settled.find((r) => r.status === 'rejected') as
      | PromiseRejectedResult
      | undefined;
    if (failed) {
      setOptionsError(
        failed.reason instanceof AppApiError
          ? failed.reason.message
          : 'Could not load vendors or ingredients for the form.'
      );
    }
  }, [canCreate, canViewVendors, canViewInventory]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    void loadPickerOptions();
  }, [loadPickerOptions]);

  const counts = useMemo(() => {
    let active = 0;
    let received = 0;
    let totalSpend = 0;
    for (const o of orders) {
      if (o.status === 'Pending' || o.status === 'Ordered') active += 1;
      if (o.status === 'Received') received += 1;
      if (o.status !== 'Cancelled') totalSpend += Number(o.totalAmount) || 0;
    }
    return { total: orders.length, active, received, totalSpend };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
      if (!q) return true;
      const vendorMatch = getVendorName(o.vendor).toLowerCase().includes(q);
      const poMatch = o.poNumber.toLowerCase().includes(q);
      const notesMatch = (o.notes ?? '').toLowerCase().includes(q);
      const itemMatch = o.items.some((it) =>
        getIngredientName(it.ingredient).toLowerCase().includes(q)
      );
      return vendorMatch || poMatch || notesMatch || itemMatch;
    });
  }, [orders, statusFilter, search]);

  const filteredVendors = useMemo(() => {
    const q = vendorSearch.trim().toLowerCase();
    if (!q) return vendors;
    return vendors.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        (v.contactPerson ?? '').toLowerCase().includes(q) ||
        (v.phone ?? '').toLowerCase().includes(q)
    );
  }, [vendors, vendorSearch]);

  const filteredIngredients = useMemo(() => {
    const q = ingSearch.trim().toLowerCase();
    if (!q) return ingredients;
    return ingredients.filter((i) => i.name.toLowerCase().includes(q));
  }, [ingredients, ingSearch]);

  const liveTotal = useMemo(() => {
    let sum = 0;
    for (const row of form.items) {
      const q = Number(row.quantityOrdered);
      const p = Number(row.unitPrice);
      if (Number.isFinite(q) && Number.isFinite(p) && q > 0 && p >= 0) {
        sum += q * p;
      }
    }
    return Math.round(sum * 100) / 100;
  }, [form.items]);

  const openCreateModal = () => {
    setForm(makeEmptyForm());
    setPickedVendorName(null);
    setFormErrors({});
    setSubmitError(null);
    setCreateOpen(true);
    if (vendors.length === 0 || ingredients.length === 0) {
      void loadPickerOptions();
    }
  };

  const addIngredientRow = (ing: IngredientOption) => {
    const row: RawPOItemRow = {
      localId: `${ing._id}_${Date.now()}`,
      ingredientId: ing._id,
      ingredientName: ing.name,
      currentStock: typeof ing.quantity === 'number' ? ing.quantity : undefined,
      quantityOrdered: '',
      unit: safePOUnit(String(ing.unit)),
      unitPrice: '',
    };
    setForm((prev) => ({ ...prev, items: [...prev.items, row] }));
    setFormErrors((prev) => ({ ...prev, items: '' }));
    setIngPickerOpen(false);
  };

  const updateItemRow = (
    localId: string,
    patch: Partial<Pick<RawPOItemRow, 'quantityOrdered' | 'unit' | 'unitPrice'>>
  ) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((r) => (r.localId === localId ? { ...r, ...patch } : r)),
    }));
  };

  const removeItemRow = (localId: string) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.filter((r) => r.localId !== localId),
    }));
  };

  const submitCreate = async () => {
    setFormErrors({});
    setSubmitError(null);
    const check = validatePOForm(form);
    if (!check.ok) {
      setFormErrors(check.errors);
      return;
    }

    setSubmitting(true);
    try {
      await createPurchaseOrder(check.data);
      setCreateOpen(false);
      await loadOrders({ isRefresh: true });
    } catch (err) {
      setSubmitError(
        err instanceof AppApiError
          ? err.message
          : 'Failed to create purchase order.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const executeStatusChange = async (order: PurchaseOrder, nextStatus: POStatus) => {
    setBusyId(order._id);
    setError(null);
    try {
      await updatePurchaseOrderStatus(order._id, nextStatus);
      await loadOrders({ isRefresh: true });
    } catch (err) {
      setError(
        err instanceof AppApiError
          ? err.message
          : `Could not mark order as ${nextStatus}.`
      );
    } finally {
      setBusyId(null);
    }
  };

  const confirmStatusChange = (order: PurchaseOrder, nextStatus: POStatus) => {
    if (nextStatus === 'Received') {
      Alert.alert(
        'Mark Order Received',
        `Confirm receipt of ${order.poNumber}? This automatically adds all ordered quantities (${order.items.length} ${order.items.length === 1 ? 'item' : 'items'}) to your school inventory.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Confirm Received',
            onPress: () => {
              void executeStatusChange(order, nextStatus);
            },
          },
        ]
      );
      return;
    }

    if (nextStatus === 'Cancelled') {
      Alert.alert(
        'Cancel Purchase Order',
        `Cancel ${order.poNumber} from ${getVendorName(order.vendor)}?`,
        [
          { text: 'Keep Order', style: 'cancel' },
          {
            text: 'Cancel Order',
            style: 'destructive',
            onPress: () => {
              void executeStatusChange(order, nextStatus);
            },
          },
        ]
      );
      return;
    }

    void executeStatusChange(order, nextStatus);
  };

  const confirmDelete = (order: PurchaseOrder) => {
    Alert.alert(
      'Delete Purchase Order',
      `Delete ${order.poNumber}? Inventory quantities already received will NOT be reversed.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setBusyId(order._id);
              setError(null);
              try {
                await deletePurchaseOrder(order._id);
                setDetailOrder((prev) => (prev?._id === order._id ? null : prev));
                await loadOrders({ isRefresh: true });
              } catch (err) {
                setError(
                  err instanceof AppApiError
                    ? err.message
                    : 'Could not delete purchase order.'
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

  if (!canView) {
    return (
      <SafeAreaView style={styles.safe} edges={['bottom', 'left', 'right']}>
        <View style={styles.hairline} />
        <View style={styles.restrictedWrap}>
          <View style={styles.restrictedCard}>
            <ShieldAlert size={30} color={Theme.warning} />
            <Text style={styles.restrictedTitle}>Access Restricted</Text>
            <Text style={styles.restrictedBody}>
              Purchase Orders are available to Administrators and Inventory
              Managers. Your current role ({user?.role ?? 'Staff'}) does not
              include view_purchase_orders permission.
            </Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const listHeader = (
    <View style={styles.headerBlock}>
      {/* Action Header */}
      <View style={styles.topActionRow}>
        <Text style={styles.subtitle} numberOfLines={2}>
          Track supplier orders and auto-receive stock into inventory
        </Text>
        <View style={styles.topActionBtns}>
          <Pressable
            onPress={() => void loadOrders({ isRefresh: true })}
            style={styles.iconBtn}
            accessibilityLabel="Refresh purchase orders"
          >
            <RefreshCw size={16} color={Theme.textSecondary} />
          </Pressable>
          {canCreate ? (
            <Pressable onPress={openCreateModal} style={styles.primaryBtn}>
              <Plus size={15} color={Theme.onMint} />
              <Text style={styles.primaryBtnText}>New PO</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Error Banner */}
      {error ? (
        <View style={styles.errorBanner}>
          <AlertCircle size={16} color={Theme.danger} />
          <Text style={styles.errorBannerText}>{error}</Text>
          <Pressable onPress={() => void loadOrders({ isRefresh: true })} hitSlop={8}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : null}

      {/* Summary Strip */}
      <View style={styles.kpiGrid}>
        <View style={styles.kpiTile}>
          <Text style={styles.kpiLabel}>Total POs</Text>
          <Text style={styles.kpiValue}>{counts.total}</Text>
        </View>
        <View
          style={[
            styles.kpiTile,
            { backgroundColor: Theme.warningBg, borderColor: Theme.warningBorder },
          ]}
        >
          <Text style={styles.kpiLabel}>Active</Text>
          <Text style={[styles.kpiValue, { color: Theme.warning }]}>
            {counts.active}
          </Text>
        </View>
        <View
          style={[
            styles.kpiTile,
            { backgroundColor: Theme.mintMuted, borderColor: Theme.mintBorder },
          ]}
        >
          <Text style={styles.kpiLabel}>Received</Text>
          <Text style={[styles.kpiValue, { color: Theme.mint }]}>
            {counts.received}
          </Text>
        </View>
        <View style={styles.kpiTile}>
          <Text style={styles.kpiLabel}>PO Spend</Text>
          <Text style={styles.kpiValueSm} numberOfLines={1}>
            {formatInr(counts.totalSpend)}
          </Text>
        </View>
      </View>

      {/* Search */}
      <View style={styles.searchWrap}>
        <Search size={16} color={Theme.textMuted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search PO #, vendor, ingredient, or notes..."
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

      {/* Status Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsRow}
      >
        {(['ALL', ...PO_STATUSES] as const).map((st) => {
          const active = statusFilter === st;
          return (
            <Pressable
              key={st}
              onPress={() => setStatusFilter(st)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {st === 'ALL' ? 'All Statuses' : st}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Text style={styles.sectionLabel}>
        PURCHASE ORDERS ({filteredOrders.length})
      </Text>
    </View>
  );

  const renderOrderCard = ({ item }: { item: PurchaseOrder }) => {
    const tone = getStatusTone(item.status);
    const isBusy = busyId === item._id;
    const itemCount = item.items.length;

    return (
      <Pressable
        onPress={() => setDetailOrder(item)}
        style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      >
        <View style={styles.cardTop}>
          <View style={styles.cardTitleWrap}>
            <Text style={styles.poNumber}>{item.poNumber}</Text>
            <View style={styles.vendorRow}>
              <Building2 size={12} color={Theme.textMuted} />
              <Text style={styles.vendorName} numberOfLines={1}>
                {getVendorName(item.vendor)}
              </Text>
            </View>
          </View>
          <View
            style={[
              styles.statusPill,
              { backgroundColor: tone.bg, borderColor: tone.border },
            ]}
          >
            <Text style={[styles.statusPillText, { color: tone.color }]}>
              {item.status}
            </Text>
          </View>
        </View>

        <View style={styles.metaRow}>
          <View style={styles.metaChip}>
            <Calendar size={11} color={Theme.textMuted} />
            <Text style={styles.metaText}>
              {item.expectedDelivery
                ? `ETA ${formatDisplayDate(item.expectedDelivery)}`
                : `Ordered ${formatDisplayDate(item.orderDate ?? item.createdAt)}`}
            </Text>
          </View>
          <View style={styles.metaChip}>
            <ClipboardList size={11} color={Theme.textMuted} />
            <Text style={styles.metaText}>
              {itemCount} {itemCount === 1 ? 'item' : 'items'}
            </Text>
          </View>
          <Text style={styles.totalAmount}>{formatInr(item.totalAmount)}</Text>
        </View>

        {/* Compact item preview (up to 2 lines) */}
        <View style={styles.itemPreviewBox}>
          {item.items.slice(0, 2).map((it, idx) => (
            <View key={`${item._id}_p_${idx}`} style={styles.previewLine}>
              <Text style={styles.previewName} numberOfLines={1}>
                {getIngredientName(it.ingredient)}
              </Text>
              <Text style={styles.previewQty}>
                {formatNumber(it.quantityOrdered)} {it.unit}
                {it.unitPrice > 0 ? ` @ ${formatInr(it.unitPrice)}` : ''}
              </Text>
            </View>
          ))}
          {itemCount > 2 ? (
            <Text style={styles.moreItemsHint}>+{itemCount - 2} more items</Text>
          ) : null}
        </View>

        {/* Quick Actions Row */}
        <View style={styles.cardActions}>
          <View style={styles.actionLeft}>
            {item.status === 'Draft' && canApprove ? (
              <Pressable
                onPress={() => confirmStatusChange(item, 'Pending')}
                disabled={isBusy}
                style={styles.actionPillWarning}
              >
                <Text style={styles.actionPillWarningText}>Mark Pending</Text>
              </Pressable>
            ) : null}
            {item.status === 'Pending' && canApprove ? (
              <Pressable
                onPress={() => confirmStatusChange(item, 'Ordered')}
                disabled={isBusy}
                style={styles.actionPillSky}
              >
                <Truck size={12} color={Theme.sky} />
                <Text style={styles.actionPillSkyText}>Mark Ordered</Text>
              </Pressable>
            ) : null}
            {item.status === 'Ordered' && canReceive ? (
              <Pressable
                onPress={() => confirmStatusChange(item, 'Received')}
                disabled={isBusy}
                style={styles.actionPillMint}
              >
                <PackageCheck size={12} color={Theme.mint} />
                <Text style={styles.actionPillMintText}>Receive Stock</Text>
              </Pressable>
            ) : null}
            {item.status === 'Received' ? (
              <View style={styles.receivedTag}>
                <CheckCircle2 size={12} color={Theme.mint} />
                <Text style={styles.receivedTagText}>
                  {item.receivedDate
                    ? `Received ${formatDisplayDate(item.receivedDate)}`
                    : 'Stock Added'}
                </Text>
              </View>
            ) : null}
            {isBusy ? (
              <ActivityIndicator size="small" color={Theme.mint} />
            ) : null}
          </View>

          {canCreate ? (
            <Pressable
              onPress={() => confirmDelete(item)}
              disabled={isBusy}
              style={styles.deleteIconBtn}
              hitSlop={6}
            >
              <Trash2 size={14} color={Theme.danger} />
            </Pressable>
          ) : null}
        </View>
      </Pressable>
    );
  };

  const detailTone = detailOrder ? getStatusTone(detailOrder.status) : null;

  return (
    <SafeAreaView style={styles.safe} edges={['bottom', 'left', 'right']}>
      <View style={styles.hairline} />

      {loading && !refreshing ? (
        <View style={styles.centerLoader}>
          <ActivityIndicator size="large" color={Theme.mint} />
          <Text style={styles.loaderText}>Loading purchase orders...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredOrders}
          keyExtractor={(item) => item._id}
          renderItem={renderOrderCard}
          ListHeaderComponent={listHeader}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void loadOrders({ isRefresh: true })}
              tintColor={Theme.mint}
              colors={[Theme.mint]}
              progressBackgroundColor={Theme.surface}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <AlertTriangle size={24} color={Theme.textMuted} />
              <Text style={styles.emptyTitle}>No purchase orders found</Text>
              <Text style={styles.emptyBody}>
                {search || statusFilter !== 'ALL'
                  ? 'Try clearing your search or status filter.'
                  : 'Tap New PO above to create your first supplier order.'}
              </Text>
            </View>
          }
        />
      )}

      {/* PO Detail Modal */}
      <Modal
        visible={detailOrder !== null}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setDetailOrder(null)}
      >
        <SafeAreaView
          style={styles.modalSafe}
          edges={['top', 'bottom', 'left', 'right']}
        >
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {detailOrder?.poNumber ?? 'Order Details'}
            </Text>
            <Pressable onPress={() => setDetailOrder(null)} hitSlop={8}>
              <X size={20} color={Theme.textSecondary} />
            </Pressable>
          </View>

          {detailOrder && detailTone ? (
            <ScrollView contentContainerStyle={styles.modalScroll}>
              <View style={styles.detailHero}>
                <View style={styles.detailHeroTop}>
                  <Text style={styles.detailVendor}>
                    {getVendorName(detailOrder.vendor)}
                  </Text>
                  <View
                    style={[
                      styles.statusPill,
                      { backgroundColor: detailTone.bg, borderColor: detailTone.border },
                    ]}
                  >
                    <Text style={[styles.statusPillText, { color: detailTone.color }]}>
                      {detailOrder.status}
                    </Text>
                  </View>
                </View>
                {getVendorContact(detailOrder.vendor) ? (
                  <Text style={styles.detailSub}>
                    {getVendorContact(detailOrder.vendor)}
                  </Text>
                ) : null}
                <View style={styles.detailDatesRow}>
                  <Text style={styles.detailDateItem}>
                    Ordered: {formatDisplayDate(detailOrder.orderDate ?? detailOrder.createdAt)}
                  </Text>
                  <Text style={styles.detailDateItem}>
                    ETA: {detailOrder.expectedDelivery ? formatDisplayDate(detailOrder.expectedDelivery) : '\u2014'}
                  </Text>
                  {detailOrder.receivedDate ? (
                    <Text style={styles.detailDateItem}>
                      Received: {formatDisplayDate(detailOrder.receivedDate)}
                    </Text>
                  ) : null}
                </View>
              </View>

              <Text style={styles.sectionLabel}>
                ORDERED ITEMS ({detailOrder.items.length})
              </Text>
              <View style={styles.detailItemsCard}>
                {detailOrder.items.map((it, idx) => {
                  const stock = getIngredientStock(it.ingredient);
                  const lineTotal = it.quantityOrdered * it.unitPrice;
                  return (
                    <View
                      key={`${detailOrder._id}_d_${idx}`}
                      style={[
                        styles.detailItemRow,
                        idx > 0 && styles.detailItemBorder,
                      ]}
                    >
                      <View style={styles.detailItemLeft}>
                        <Text style={styles.detailItemName}>
                          {getIngredientName(it.ingredient)}
                        </Text>
                        <Text style={styles.detailItemMeta}>
                          {formatNumber(it.quantityOrdered)} {it.unit} \u00D7{' '}
                          {formatInr(it.unitPrice)}
                          {stock !== null
                            ? `  \u00B7  In stock: ${formatNumber(stock)} ${it.unit}`
                            : ''}
                        </Text>
                      </View>
                      <Text style={styles.detailLineTotal}>
                        {formatInr(lineTotal)}
                      </Text>
                    </View>
                  );
                })}
                <View style={styles.detailTotalFooter}>
                  <Text style={styles.detailTotalLabel}>Total Amount</Text>
                  <Text style={styles.detailTotalValue}>
                    {formatInr(detailOrder.totalAmount)}
                  </Text>
                </View>
              </View>

              {detailOrder.notes ? (
                <View style={styles.notesCard}>
                  <Text style={styles.notesLabel}>Notes</Text>
                  <Text style={styles.notesBody}>{detailOrder.notes}</Text>
                </View>
              ) : null}

              {/* Lifecycle Buttons */}
              <View style={styles.detailActions}>
                {detailOrder.status === 'Draft' && canApprove ? (
                  <Pressable
                    onPress={() => confirmStatusChange(detailOrder, 'Pending')}
                    style={styles.submitBtn}
                  >
                    <Text style={styles.submitBtnText}>Move to Pending</Text>
                  </Pressable>
                ) : null}
                {detailOrder.status === 'Pending' && canApprove ? (
                  <Pressable
                    onPress={() => confirmStatusChange(detailOrder, 'Ordered')}
                    style={styles.submitBtn}
                  >
                    <Text style={styles.submitBtnText}>Mark as Ordered</Text>
                  </Pressable>
                ) : null}
                {detailOrder.status === 'Ordered' && canReceive ? (
                  <Pressable
                    onPress={() => confirmStatusChange(detailOrder, 'Received')}
                    style={styles.submitBtn}
                  >
                    <Text style={styles.submitBtnText}>
                      Receive Order &amp; Add Stock
                    </Text>
                  </Pressable>
                ) : null}
                {(detailOrder.status === 'Pending' ||
                  detailOrder.status === 'Ordered' ||
                  detailOrder.status === 'Draft') &&
                canApprove ? (
                  <Pressable
                    onPress={() => confirmStatusChange(detailOrder, 'Cancelled')}
                    style={styles.secondaryDangerBtn}
                  >
                    <Text style={styles.secondaryDangerText}>Cancel Order</Text>
                  </Pressable>
                ) : null}
                {canCreate ? (
                  <Pressable
                    onPress={() => confirmDelete(detailOrder)}
                    style={styles.secondaryDangerBtn}
                  >
                    <Text style={styles.secondaryDangerText}>Delete Order</Text>
                  </Pressable>
                ) : null}
              </View>
            </ScrollView>
          ) : null}
        </SafeAreaView>
      </Modal>

      {/* Create PO Modal */}
      <Modal
        visible={createOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setCreateOpen(false)}
      >
        <SafeAreaView
          style={styles.modalSafe}
          edges={['top', 'bottom', 'left', 'right']}
        >
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>New Purchase Order</Text>
            <Pressable onPress={() => setCreateOpen(false)} hitSlop={8}>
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

              {optionsError ? (
                <View style={styles.warnBanner}>
                  <AlertTriangle size={15} color={Theme.warning} />
                  <Text style={styles.warnBannerText}>{optionsError}</Text>
                </View>
              ) : null}

              {/* Vendor Selector */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Vendor *</Text>
                <Pressable
                  onPress={() => {
                    setVendorSearch('');
                    setVendorPickerOpen(true);
                  }}
                  style={[
                    styles.selectInput,
                    formErrors.vendor && styles.inputError,
                  ]}
                >
                  <Text
                    style={
                      pickedVendorName
                        ? styles.selectInputText
                        : styles.selectInputPlaceholder
                    }
                    numberOfLines={1}
                  >
                    {pickedVendorName ?? 'Tap to select vendor'}
                  </Text>
                  <ChevronDown size={18} color={Theme.textMuted} />
                </Pressable>
                {formErrors.vendor ? (
                  <Text style={styles.fieldError}>{formErrors.vendor}</Text>
                ) : null}
              </View>

              {/* Expected Delivery */}
              <View style={styles.fieldGroup}>
                <View style={styles.fieldLabelRow}>
                  <Text style={styles.fieldLabel}>Expected Delivery (YYYY-MM-DD)</Text>
                  <View style={styles.quickRow}>
                    <Pressable
                      onPress={() =>
                        setForm((p) => ({
                          ...p,
                          expectedDelivery: futureDateKey(3),
                        }))
                      }
                      style={styles.quickLinkPill}
                    >
                      <Text style={styles.quickLinkText}>+3d</Text>
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        setForm((p) => ({
                          ...p,
                          expectedDelivery: futureDateKey(7),
                        }))
                      }
                      style={styles.quickLinkPill}
                    >
                      <Text style={styles.quickLinkText}>+7d</Text>
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        setForm((p) => ({ ...p, expectedDelivery: '' }))
                      }
                      style={styles.quickLinkPill}
                    >
                      <Text style={styles.quickLinkText}>Clear</Text>
                    </Pressable>
                  </View>
                </View>
                <TextInput
                  value={form.expectedDelivery}
                  onChangeText={(expectedDelivery) =>
                    setForm((p) => ({ ...p, expectedDelivery }))
                  }
                  placeholder="Optional (e.g., 2027-01-05)"
                  placeholderTextColor={Theme.textMuted}
                  autoCapitalize="none"
                  style={[
                    styles.input,
                    formErrors.expectedDelivery && styles.inputError,
                  ]}
                />
                {formErrors.expectedDelivery ? (
                  <Text style={styles.fieldError}>
                    {formErrors.expectedDelivery}
                  </Text>
                ) : null}
              </View>

              {/* Initial Status */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Initial Status</Text>
                <View style={styles.wrapChips}>
                  {CREATE_STATUS_OPTIONS.map((st) => {
                    const active = form.status === st;
                    return (
                      <Pressable
                        key={st}
                        onPress={() => setForm((p) => ({ ...p, status: st }))}
                        style={[
                          styles.selectChip,
                          active && styles.selectChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.selectChipText,
                            active && styles.selectChipTextActive,
                          ]}
                        >
                          {st}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                {form.status === 'Received' ? (
                  <Text style={styles.receivedWarnHint}>
                    Creating directly as Received immediately adds these
                    quantities to your inventory.
                  </Text>
                ) : null}
              </View>

              {/* Line Items */}
              <View style={styles.fieldGroup}>
                <View style={styles.fieldLabelRow}>
                  <Text style={styles.fieldLabel}>
                    Ingredient Items ({form.items.length}) *
                  </Text>
                  <Pressable
                    onPress={() => {
                      setIngSearch('');
                      setIngPickerOpen(true);
                    }}
                    style={styles.addItemBtn}
                  >
                    <Plus size={13} color={Theme.mint} />
                    <Text style={styles.addItemBtnText}>Add Item</Text>
                  </Pressable>
                </View>

                {formErrors.items ? (
                  <Text style={styles.fieldError}>{formErrors.items}</Text>
                ) : null}

                {form.items.length === 0 ? (
                  <View style={styles.emptyItemsBox}>
                    <Text style={styles.emptyItemsText}>
                      No ingredients added yet. Tap Add Item to pick from live
                      inventory.
                    </Text>
                  </View>
                ) : (
                  form.items.map((row, idx) => {
                    const qtyNum = Number(row.quantityOrdered);
                    const priceNum = Number(row.unitPrice);
                    const sub =
                      Number.isFinite(qtyNum) &&
                      Number.isFinite(priceNum) &&
                      qtyNum > 0 &&
                      priceNum >= 0
                        ? qtyNum * priceNum
                        : 0;
                    return (
                      <View key={row.localId} style={styles.itemFormCard}>
                        <View style={styles.itemFormTop}>
                          <View style={styles.itemFormTitleWrap}>
                            <Text style={styles.itemFormName} numberOfLines={1}>
                              {row.ingredientName}
                            </Text>
                            {typeof row.currentStock === 'number' ? (
                              <Text style={styles.itemStockHint}>
                                Current stock: {formatNumber(row.currentStock)}{' '}
                                {row.unit}
                              </Text>
                            ) : null}
                          </View>
                          <Pressable
                            onPress={() => removeItemRow(row.localId)}
                            hitSlop={8}
                          >
                            <Trash2 size={15} color={Theme.danger} />
                          </Pressable>
                        </View>

                        <View style={styles.unitChipsRow}>
                          {PO_UNITS.map((u) => {
                            const active = row.unit === u;
                            return (
                              <Pressable
                                key={u}
                                onPress={() =>
                                  updateItemRow(row.localId, { unit: u })
                                }
                                style={[
                                  styles.unitChip,
                                  active && styles.selectChipActive,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.unitChipText,
                                    active && styles.selectChipTextActive,
                                  ]}
                                >
                                  {u}
                                </Text>
                              </Pressable>
                            );
                          })}
                          <Text style={styles.itemSubTotal}>
                            {formatInr(sub)}
                          </Text>
                        </View>

                        <View style={styles.qtyInputRow}>
                          <View style={styles.qtyInputCol}>
                            <Text style={styles.miniLabel}>Qty Ordered *</Text>
                            <TextInput
                              value={row.quantityOrdered}
                              onChangeText={(quantityOrdered) =>
                                updateItemRow(row.localId, { quantityOrdered })
                              }
                              placeholder="0"
                              placeholderTextColor={Theme.textMuted}
                              keyboardType="decimal-pad"
                              style={[
                                styles.inputSm,
                                formErrors[`item_${idx}_qty`] && styles.inputError,
                              ]}
                            />
                            {formErrors[`item_${idx}_qty`] ? (
                              <Text style={styles.fieldError}>
                                {formErrors[`item_${idx}_qty`]}
                              </Text>
                            ) : null}
                          </View>

                          <View style={styles.qtyInputCol}>
                            <Text style={styles.miniLabel}>
                              Unit Price ({'\u20B9'})
                            </Text>
                            <TextInput
                              value={row.unitPrice}
                              onChangeText={(unitPrice) =>
                                updateItemRow(row.localId, { unitPrice })
                              }
                              placeholder="0"
                              placeholderTextColor={Theme.textMuted}
                              keyboardType="decimal-pad"
                              style={[
                                styles.inputSm,
                                formErrors[`item_${idx}_price`] &&
                                  styles.inputError,
                              ]}
                            />
                            {formErrors[`item_${idx}_price`] ? (
                              <Text style={styles.fieldError}>
                                {formErrors[`item_${idx}_price`]}
                              </Text>
                            ) : null}
                          </View>
                        </View>
                      </View>
                    );
                  })
                )}
              </View>

              {/* Notes */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Notes (optional)</Text>
                <TextInput
                  value={form.notes}
                  onChangeText={(notes) => setForm((p) => ({ ...p, notes }))}
                  placeholder="Delivery timing, gate notes, or invoice ref"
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

              {/* Live Total */}
              <View style={styles.totalSummaryBar}>
                <Text style={styles.totalSummaryLabel}>Order Total</Text>
                <Text style={styles.totalSummaryValue}>
                  {formatInr(liveTotal)}
                </Text>
              </View>

              <Pressable
                onPress={() => void submitCreate()}
                disabled={submitting}
                style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color={Theme.onMint} />
                ) : (
                  <Text style={styles.submitBtnText}>Create Purchase Order</Text>
                )}
              </Pressable>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      {/* Vendor Picker Modal */}
      <Modal
        visible={vendorPickerOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setVendorPickerOpen(false)}
      >
        <View style={styles.pickerOverlay}>
          <SafeAreaView style={styles.pickerSheet} edges={['top', 'bottom']}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Vendor</Text>
              <Pressable onPress={() => setVendorPickerOpen(false)} hitSlop={8}>
                <X size={20} color={Theme.textSecondary} />
              </Pressable>
            </View>
            <View style={styles.pickerSearchWrap}>
              <Search size={15} color={Theme.textMuted} />
              <TextInput
                value={vendorSearch}
                onChangeText={setVendorSearch}
                placeholder="Search vendors..."
                placeholderTextColor={Theme.textMuted}
                style={styles.searchInput}
                autoFocus
              />
            </View>
            <FlatList
              data={filteredVendors}
              keyExtractor={(v) => v._id}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.pickerList}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => {
                    setForm((p) => ({ ...p, vendorId: item._id }));
                    setPickedVendorName(item.name);
                    setFormErrors((p) => ({ ...p, vendor: '' }));
                    setVendorPickerOpen(false);
                  }}
                  style={styles.pickerItem}
                >
                  <Text style={styles.pickerItemName}>{item.name}</Text>
                  {item.contactPerson || item.phone ? (
                    <Text style={styles.pickerItemMeta}>
                      {[item.contactPerson, item.phone].filter(Boolean).join(' \u00B7 ')}
                    </Text>
                  ) : null}
                </Pressable>
              )}
              ListEmptyComponent={
                <Text style={styles.pickerEmpty}>
                  {vendors.length === 0
                    ? 'No vendors found. Add a vendor on web first (Vendors mobile screen comes next in Step 7B).'
                    : 'No matching vendors.'}
                </Text>
              }
            />
          </SafeAreaView>
        </View>
      </Modal>

      {/* Ingredient Picker Modal */}
      <Modal
        visible={ingPickerOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setIngPickerOpen(false)}
      >
        <View style={styles.pickerOverlay}>
          <SafeAreaView style={styles.pickerSheet} edges={['top', 'bottom']}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Ingredient</Text>
              <Pressable onPress={() => setIngPickerOpen(false)} hitSlop={8}>
                <X size={20} color={Theme.textSecondary} />
              </Pressable>
            </View>
            <View style={styles.pickerSearchWrap}>
              <Search size={15} color={Theme.textMuted} />
              <TextInput
                value={ingSearch}
                onChangeText={setIngSearch}
                placeholder="Search ingredients..."
                placeholderTextColor={Theme.textMuted}
                style={styles.searchInput}
                autoFocus
              />
            </View>
            <FlatList
              data={filteredIngredients}
              keyExtractor={(i) => i._id}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.pickerList}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => addIngredientRow(item)}
                  style={styles.pickerItem}
                >
                  <Text style={styles.pickerItemName}>{item.name}</Text>
                  <Text style={styles.pickerItemMeta}>
                    In stock: {formatNumber(item.quantity ?? 0)} {item.unit}
                    {typeof item.minStockLevel === 'number'
                      ? `  \u00B7  Min: ${formatNumber(item.minStockLevel)}`
                      : ''}
                  </Text>
                </Pressable>
              )}
              ListEmptyComponent={
                <Text style={styles.pickerEmpty}>
                  {ingredients.length === 0
                    ? 'No ingredients loaded from inventory.'
                    : 'No matching ingredients.'}
                </Text>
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
  subtitle: {
    flex: 1,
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
  warnBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Theme.warningBg,
    borderWidth: 1,
    borderColor: Theme.warningBorder,
    borderRadius: Radius.md,
    padding: 10,
  },
  warnBannerText: {
    flex: 1,
    color: Theme.warning,
    fontSize: 12,
  },
  retryText: {
    color: Theme.text,
    fontSize: 12,
    fontWeight: '700',
  },
  kpiGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  kpiTile: {
    flex: 1,
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    padding: 9,
    gap: 2,
  },
  kpiLabel: {
    color: Theme.textMuted,
    fontSize: 10,
    fontWeight: '600',
  },
  kpiValue: {
    color: Theme.text,
    fontSize: 18,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  kpiValueSm: {
    color: Theme.text,
    fontSize: 13.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    marginTop: 4,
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
  },
  sectionLabel: {
    color: Theme.textMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginTop: 2,
    marginLeft: 2,
  },
  card: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    padding: 14,
    gap: 10,
  },
  cardPressed: {
    backgroundColor: Theme.surfaceElevated,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  cardTitleWrap: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  poNumber: {
    color: Theme.text,
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  vendorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  vendorName: {
    color: Theme.textSecondary,
    fontSize: 12.5,
    fontWeight: '600',
    flexShrink: 1,
  },
  statusPill: {
    borderWidth: 1,
    borderRadius: Radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  statusPillText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  metaChip: {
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
  metaText: {
    color: Theme.textSecondary,
    fontSize: 10.5,
  },
  totalAmount: {
    marginLeft: 'auto',
    color: Theme.text,
    fontSize: 14,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  itemPreviewBox: {
    backgroundColor: Theme.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 4,
  },
  previewLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  previewName: {
    flex: 1,
    color: Theme.text,
    fontSize: 12,
    fontWeight: '600',
  },
  previewQty: {
    color: Theme.textSecondary,
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
  },
  moreItemsHint: {
    color: Theme.textMuted,
    fontSize: 10.5,
    marginTop: 1,
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: Theme.border,
    paddingTop: 9,
  },
  actionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  actionPillWarning: {
    backgroundColor: Theme.warningBg,
    borderWidth: 1,
    borderColor: Theme.warningBorder,
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  actionPillWarningText: {
    color: Theme.warning,
    fontSize: 11,
    fontWeight: '700',
  },
  actionPillSky: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Theme.skyBg,
    borderWidth: 1,
    borderColor: Theme.skyBorder,
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  actionPillSkyText: {
    color: Theme.sky,
    fontSize: 11,
    fontWeight: '700',
  },
  actionPillMint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Theme.mintMuted,
    borderWidth: 1,
    borderColor: Theme.mintBorder,
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  actionPillMintText: {
    color: Theme.mint,
    fontSize: 11,
    fontWeight: '700',
  },
  receivedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  receivedTagText: {
    color: Theme.mint,
    fontSize: 11,
    fontWeight: '600',
  },
  deleteIconBtn: {
    width: 30,
    height: 30,
    borderRadius: Radius.sm,
    backgroundColor: Theme.dangerBg,
    borderWidth: 1,
    borderColor: Theme.dangerBorder,
    alignItems: 'center',
    justifyContent: 'center',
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
  modalScroll: {
    padding: Spacing.three,
    paddingBottom: Spacing.five,
    gap: 14,
  },
  detailHero: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    padding: 14,
    gap: 6,
  },
  detailHeroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  detailVendor: {
    flex: 1,
    color: Theme.text,
    fontSize: 17,
    fontWeight: '800',
  },
  detailSub: {
    color: Theme.textSecondary,
    fontSize: 12.5,
  },
  detailDatesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 4,
  },
  detailDateItem: {
    color: Theme.textMuted,
    fontSize: 11.5,
  },
  detailItemsCard: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  detailItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 12,
  },
  detailItemBorder: {
    borderTopWidth: 1,
    borderTopColor: Theme.border,
  },
  detailItemLeft: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  detailItemName: {
    color: Theme.text,
    fontSize: 13.5,
    fontWeight: '700',
  },
  detailItemMeta: {
    color: Theme.textSecondary,
    fontSize: 11.5,
  },
  detailLineTotal: {
    color: Theme.text,
    fontSize: 13.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  detailTotalFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: Theme.border,
    backgroundColor: Theme.surfaceElevated,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  detailTotalLabel: {
    color: Theme.textSecondary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  detailTotalValue: {
    color: Theme.mint,
    fontSize: 16,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  notesCard: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    padding: 12,
    gap: 4,
  },
  notesLabel: {
    color: Theme.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  notesBody: {
    color: Theme.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
  },
  detailActions: {
    gap: 8,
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
  quickRow: {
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
  selectInput: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    height: 44,
  },
  selectInputText: {
    flex: 1,
    color: Theme.text,
    fontSize: 14,
  },
  selectInputPlaceholder: {
    flex: 1,
    color: Theme.textMuted,
    fontSize: 14,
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
  inputSm: {
    backgroundColor: Theme.background,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: Theme.text,
    fontSize: 13.5,
  },
  inputError: {
    borderColor: Theme.danger,
  },
  textarea: {
    minHeight: 72,
  },
  fieldError: {
    color: Theme.danger,
    fontSize: 11,
    fontWeight: '500',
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
    paddingHorizontal: 12,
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
  receivedWarnHint: {
    color: Theme.warning,
    fontSize: 11,
    lineHeight: 16,
  },
  addItemBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Theme.mintMuted,
    borderWidth: 1,
    borderColor: Theme.mintBorder,
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  addItemBtnText: {
    color: Theme.mint,
    fontSize: 11.5,
    fontWeight: '700',
  },
  emptyItemsBox: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    padding: 16,
    alignItems: 'center',
  },
  emptyItemsText: {
    color: Theme.textMuted,
    fontSize: 12,
    textAlign: 'center',
  },
  itemFormCard: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    padding: 12,
    gap: 9,
  },
  itemFormTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  itemFormTitleWrap: {
    flex: 1,
    minWidth: 0,
  },
  itemFormName: {
    color: Theme.text,
    fontSize: 13.5,
    fontWeight: '700',
  },
  itemStockHint: {
    color: Theme.textMuted,
    fontSize: 11,
    marginTop: 1,
  },
  unitChipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  unitChip: {
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Theme.border,
    backgroundColor: Theme.background,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  unitChipText: {
    color: Theme.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  itemSubTotal: {
    marginLeft: 'auto',
    color: Theme.mint,
    fontSize: 12.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  qtyInputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  qtyInputCol: {
    flex: 1,
    gap: 4,
  },
  miniLabel: {
    color: Theme.textMuted,
    fontSize: 10.5,
    fontWeight: '600',
  },
  totalSummaryBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.mintBorder,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  totalSummaryLabel: {
    color: Theme.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  totalSummaryValue: {
    color: Theme.mint,
    fontSize: 18,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  submitBtn: {
    backgroundColor: Theme.mint,
    borderRadius: Radius.md,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnDisabled: {
    opacity: 0.6,
  },
  submitBtnText: {
    color: Theme.onMint,
    fontSize: 14.5,
    fontWeight: '800',
  },
  secondaryDangerBtn: {
    backgroundColor: Theme.dangerBg,
    borderWidth: 1,
    borderColor: Theme.dangerBorder,
    borderRadius: Radius.md,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryDangerText: {
    color: Theme.danger,
    fontSize: 13.5,
    fontWeight: '700',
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
  pickerEmpty: {
    color: Theme.textMuted,
    fontSize: 12.5,
    textAlign: 'center',
    paddingVertical: 18,
    paddingHorizontal: 12,
  },
});