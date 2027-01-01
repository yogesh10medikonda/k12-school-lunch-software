import {
  AlertCircle,
  AlertTriangle,
  Building2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Star,
  Tag,
  Trash2,
  User,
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
  createVendor,
  deleteVendor,
  deleteVendorIngredient,
  listInventoryNameOptions,
  listVendorIngredients,
  listVendors,
  upsertVendorIngredient,
  updateVendor,
} from '@/features/vendors/api';
import {
  type RawVendorForm,
  type RawVendorPriceForm,
  validateVendorForm,
  validateVendorPriceForm,
} from '@/features/vendors/schemas';
import {
  COMMON_PRICE_UNITS,
  type InventoryNameOption,
  VENDOR_STATUSES,
  type Vendor,
  type VendorIngredient,
  type VendorStatus,
} from '@/features/vendors/types';
import { AppApiError } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/AuthContext';
import { formatDisplayDate } from '@/lib/date';

type StatusFilter = 'ALL' | VendorStatus;

function formatInr(amount: number): string {
  if (!Number.isFinite(amount)) return '\u20B90';
  return `\u20B9${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

function makeEmptyVendorForm(): RawVendorForm {
  return {
    name: '',
    contactPerson: '',
    email: '',
    phone: '',
    address: '',
    status: 'Active',
    rating: null,
    notes: '',
  };
}

function makeEmptyPriceForm(): RawVendorPriceForm {
  return { ingredient: '', price: '', unit: 'g' };
}

export default function VendorsScreen() {
  const { user, hasPermission } = useAuth();

  const canView = hasPermission('view_vendors');
  const canManage = hasPermission('manage_vendors');
  const canViewInventory = hasPermission('view_inventory');

  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [search, setSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Add / Edit vendor modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingVendor, setEditingVendor] = useState<Vendor | null>(null);
  const [vendorForm, setVendorForm] = useState<RawVendorForm>(makeEmptyVendorForm);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Price catalog modal
  const [catalogVendor, setCatalogVendor] = useState<Vendor | null>(null);
  const [priceRows, setPriceRows] = useState<VendorIngredient[]>([]);
  const [pricesLoading, setPricesLoading] = useState(false);
  const [pricesError, setPricesError] = useState<string | null>(null);
  const [priceForm, setPriceForm] = useState<RawVendorPriceForm>(makeEmptyPriceForm);
  const [priceFormErrors, setPriceFormErrors] = useState<Record<string, string>>({});
  const [priceSaveError, setPriceSaveError] = useState<string | null>(null);
  const [priceSaving, setPriceSaving] = useState(false);
  const [deletingPriceId, setDeletingPriceId] = useState<string | null>(null);

  // Optional inventory name picker for price catalog
  const [inventoryOptions, setInventoryOptions] = useState<InventoryNameOption[]>([]);
  const [ingPickerOpen, setIngPickerOpen] = useState(false);
  const [ingSearch, setIngSearch] = useState('');

  const loadVendors = useCallback(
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
        const res = await listVendors({ limit: 150, sort: 'name' });
        setVendors(Array.isArray(res.data) ? res.data : []);
      } catch (err) {
        setError(
          err instanceof AppApiError ? err.message : 'Could not load vendors.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [canView]
  );

  useEffect(() => {
    void loadVendors();
  }, [loadVendors]);

  useEffect(() => {
    if (!canManage || !canViewInventory) return;
    let active = true;
    listInventoryNameOptions()
      .then((res) => {
        if (active && Array.isArray(res.data)) {
          setInventoryOptions(res.data);
        }
      })
      .catch(() => {
        // Optional picker helper; manual entry stays available
      });
    return () => {
      active = false;
    };
  }, [canManage, canViewInventory]);

  const counts = useMemo(() => {
    let active = 0;
    let inactive = 0;
    for (const v of vendors) {
      if (v.status === 'Active') active += 1;
      else inactive += 1;
    }
    return { total: vendors.length, active, inactive };
  }, [vendors]);

  const filteredVendors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vendors.filter((v) => {
      if (statusFilter !== 'ALL' && v.status !== statusFilter) return false;
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        (v.contactPerson ?? '').toLowerCase().includes(q) ||
        (v.phone ?? '').toLowerCase().includes(q) ||
        (v.email ?? '').toLowerCase().includes(q)
      );
    });
  }, [vendors, statusFilter, search]);

  const filteredInvOptions = useMemo(() => {
    const q = ingSearch.trim().toLowerCase();
    if (!q) return inventoryOptions;
    return inventoryOptions.filter((i) => i.name.toLowerCase().includes(q));
  }, [inventoryOptions, ingSearch]);

  const openCreateModal = () => {
    setEditingVendor(null);
    setVendorForm(makeEmptyVendorForm());
    setFormErrors({});
    setSubmitError(null);
    setFormOpen(true);
  };

  const openEditModal = (vendor: Vendor) => {
    setEditingVendor(vendor);
    setVendorForm({
      name: vendor.name,
      contactPerson: vendor.contactPerson ?? '',
      email: vendor.email ?? '',
      phone: vendor.phone ?? '',
      address: vendor.address ?? '',
      status: vendor.status,
      rating: typeof vendor.rating === 'number' ? vendor.rating : null,
      notes: vendor.notes ?? '',
    });
    setFormErrors({});
    setSubmitError(null);
    setFormOpen(true);
  };

  const handleSaveVendor = async () => {
    setFormErrors({});
    setSubmitError(null);
    const check = validateVendorForm(vendorForm);
    if (!check.ok) {
      setFormErrors(check.errors);
      return;
    }

    setSubmitting(true);
    try {
      if (editingVendor) {
        await updateVendor(editingVendor._id, check.data);
      } else {
        await createVendor(check.data);
      }
      setFormOpen(false);
      await loadVendors({ isRefresh: true });
    } catch (err) {
      setSubmitError(
        err instanceof AppApiError
          ? err.message
          : 'Could not save vendor. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteVendor = (vendor: Vendor) => {
    Alert.alert(
      'Delete Vendor',
      `Delete "${vendor.name}"? Vendors with ingredient price records must have those records removed first.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setDeletingId(vendor._id);
              setError(null);
              try {
                await deleteVendor(vendor._id);
                await loadVendors({ isRefresh: true });
              } catch (err) {
                setError(
                  err instanceof AppApiError
                    ? err.message
                    : 'Could not delete vendor.'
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

  const loadPrices = useCallback(async (vendorId: string) => {
    setPricesLoading(true);
    setPricesError(null);
    try {
      const res = await listVendorIngredients(vendorId);
      setPriceRows(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setPriceRows([]);
      if (err instanceof AppApiError && err.status === 400) {
        setPricesError(
          `${err.message} (Note: backend GET /vendors/:vendorId/ingredients currently validates params.ingredientId instead of params.vendorId.)`
        );
      } else {
        setPricesError(
          err instanceof AppApiError
            ? err.message
            : 'Could not load ingredient price catalog.'
        );
      }
    } finally {
      setPricesLoading(false);
    }
  }, []);

  const openPriceCatalog = (vendor: Vendor) => {
    setCatalogVendor(vendor);
    setPriceForm(makeEmptyPriceForm());
    setPriceFormErrors({});
    setPriceSaveError(null);
    void loadPrices(vendor._id);
  };

  const handleSavePrice = async () => {
    if (!catalogVendor) return;
    setPriceFormErrors({});
    setPriceSaveError(null);

    const check = validateVendorPriceForm(catalogVendor._id, priceForm);
    if (!check.ok) {
      setPriceFormErrors(check.errors);
      return;
    }

    setPriceSaving(true);
    try {
      const res = await upsertVendorIngredient(check.data);
      const saved = res.data;
      if (saved && saved._id) {
        setPriceRows((prev) => {
          const exists = prev.some((r) => r._id === saved._id);
          if (exists) {
            return prev.map((r) => (r._id === saved._id ? saved : r));
          }
          return [...prev, saved].sort((a, b) =>
            a.ingredient.localeCompare(b.ingredient)
          );
        });
      }
      setPriceForm(makeEmptyPriceForm());
      void loadPrices(catalogVendor._id);
    } catch (err) {
      setPriceSaveError(
        err instanceof AppApiError
          ? err.message
          : 'Could not save ingredient price.'
      );
    } finally {
      setPriceSaving(false);
    }
  };

  const handleDeletePrice = (row: VendorIngredient) => {
    if (!catalogVendor) return;
    Alert.alert(
      'Remove Price Entry',
      `Remove "${row.ingredient}" (${formatInr(row.price)} / ${row.unit}) from ${catalogVendor.name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setDeletingPriceId(row._id);
              setPriceSaveError(null);
              try {
                await deleteVendorIngredient(row._id);
                setPriceRows((prev) => prev.filter((r) => r._id !== row._id));
              } catch (err) {
                setPriceSaveError(
                  err instanceof AppApiError
                    ? err.message
                    : 'Could not remove price entry.'
                );
              } finally {
                setDeletingPriceId(null);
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
              Vendors &amp; Pricing are available to Administrators and Inventory
              Managers. Your current role ({user?.role ?? 'Staff'}) does not
              include view_vendors permission.
            </Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const listHeader = (
    <View style={styles.headerBlock}>
      <View style={styles.topActionRow}>
        <Text style={styles.subtitle} numberOfLines={2}>
          Supplier directory and per-ingredient price catalog
        </Text>
        <View style={styles.topActionBtns}>
          <Pressable
            onPress={() => void loadVendors({ isRefresh: true })}
            style={styles.iconBtn}
            accessibilityLabel="Refresh vendors"
          >
            <RefreshCw size={16} color={Theme.textSecondary} />
          </Pressable>
          {canManage ? (
            <Pressable onPress={openCreateModal} style={styles.primaryBtn}>
              <Plus size={15} color={Theme.onMint} />
              <Text style={styles.primaryBtnText}>Add Vendor</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {error ? (
        <View style={styles.errorBanner}>
          <AlertCircle size={16} color={Theme.danger} />
          <Text style={styles.errorBannerText}>{error}</Text>
          <Pressable onPress={() => void loadVendors({ isRefresh: true })} hitSlop={8}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={styles.kpiRow}>
        <View style={styles.kpiTile}>
          <Text style={styles.kpiLabel}>Total Vendors</Text>
          <Text style={styles.kpiValue}>{counts.total}</Text>
        </View>
        <View
          style={[
            styles.kpiTile,
            { backgroundColor: Theme.mintMuted, borderColor: Theme.mintBorder },
          ]}
        >
          <Text style={styles.kpiLabel}>Active</Text>
          <Text style={[styles.kpiValue, { color: Theme.mint }]}>
            {counts.active}
          </Text>
        </View>
        <View style={styles.kpiTile}>
          <Text style={styles.kpiLabel}>Inactive</Text>
          <Text style={[styles.kpiValue, { color: Theme.textSecondary }]}>
            {counts.inactive}
          </Text>
        </View>
      </View>

      <View style={styles.searchWrap}>
        <Search size={16} color={Theme.textMuted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search vendor, contact, phone, or email..."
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

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsRow}
      >
        {(['ALL', ...VENDOR_STATUSES] as const).map((st) => {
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
        SUPPLIERS ({filteredVendors.length})
      </Text>
    </View>
  );

  const renderVendorCard = ({ item }: { item: Vendor }) => {
    const isActive = item.status === 'Active';
    const isDeleting = deletingId === item._id;

    return (
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <View style={styles.cardTitleWrap}>
            <View style={styles.vendorTitleRow}>
              <Building2 size={15} color={Theme.warning} />
              <Text style={styles.vendorName} numberOfLines={1}>
                {item.name}
              </Text>
            </View>
            {typeof item.rating === 'number' && item.rating > 0 ? (
              <View style={styles.starsRow}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    size={11}
                    color={n <= item.rating! ? Theme.warning : Theme.textMuted}
                    fill={n <= item.rating! ? Theme.warning : 'transparent'}
                  />
                ))}
                <Text style={styles.ratingText}>{item.rating}/5</Text>
              </View>
            ) : null}
          </View>
          <View
            style={[
              styles.statusPill,
              isActive ? styles.statusActive : styles.statusInactive,
            ]}
          >
            <Text
              style={[
                styles.statusPillText,
                { color: isActive ? Theme.mint : Theme.textSecondary },
              ]}
            >
              {item.status}
            </Text>
          </View>
        </View>

        <View style={styles.metaStack}>
          {item.contactPerson ? (
            <View style={styles.metaLine}>
              <User size={12} color={Theme.textMuted} />
              <Text style={styles.metaText} numberOfLines={1}>
                {item.contactPerson}
              </Text>
            </View>
          ) : null}
          {item.phone ? (
            <View style={styles.metaLine}>
              <Phone size={12} color={Theme.textMuted} />
              <Text style={styles.metaText} numberOfLines={1}>
                {item.phone}
              </Text>
            </View>
          ) : null}
          {item.email ? (
            <View style={styles.metaLine}>
              <Mail size={12} color={Theme.textMuted} />
              <Text style={styles.metaText} numberOfLines={1}>
                {item.email}
              </Text>
            </View>
          ) : null}
          {item.address ? (
            <View style={styles.metaLine}>
              <MapPin size={12} color={Theme.textMuted} />
              <Text style={styles.metaText} numberOfLines={2}>
                {item.address}
              </Text>
            </View>
          ) : null}
        </View>

        {item.notes ? <Text style={styles.notesText}>{item.notes}</Text> : null}

        <View style={styles.cardFooter}>
          <Pressable
            onPress={() => openPriceCatalog(item)}
            style={styles.pricesBtn}
          >
            <Tag size={13} color={Theme.sky} />
            <Text style={styles.pricesBtnText}>Price Catalog</Text>
          </Pressable>

          {canManage ? (
            <View style={styles.rightActions}>
              <Pressable
                onPress={() => openEditModal(item)}
                style={styles.smallIconBtn}
                hitSlop={6}
                accessibilityLabel={`Edit ${item.name}`}
              >
                <Pencil size={14} color={Theme.textSecondary} />
              </Pressable>
              <Pressable
                onPress={() => handleDeleteVendor(item)}
                disabled={isDeleting}
                style={styles.deleteIconBtn}
                hitSlop={6}
                accessibilityLabel={`Delete ${item.name}`}
              >
                {isDeleting ? (
                  <ActivityIndicator size="small" color={Theme.danger} />
                ) : (
                  <Trash2 size={14} color={Theme.danger} />
                )}
              </Pressable>
            </View>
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
          <Text style={styles.loaderText}>Loading vendors...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredVendors}
          keyExtractor={(item) => item._id}
          renderItem={renderVendorCard}
          ListHeaderComponent={listHeader}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void loadVendors({ isRefresh: true })}
              tintColor={Theme.mint}
              colors={[Theme.mint]}
              progressBackgroundColor={Theme.surface}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <AlertTriangle size={24} color={Theme.textMuted} />
              <Text style={styles.emptyTitle}>No vendors found</Text>
              <Text style={styles.emptyBody}>
                {search || statusFilter !== 'ALL'
                  ? 'Try clearing your search or status filter.'
                  : 'Tap Add Vendor above to register your first supplier.'}
              </Text>
            </View>
          }
        />
      )}

      {/* Add / Edit Vendor Modal */}
      <Modal
        visible={formOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setFormOpen(false)}
      >
        <SafeAreaView
          style={styles.modalSafe}
          edges={['top', 'bottom', 'left', 'right']}
        >
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {editingVendor ? 'Edit Vendor' : 'Add Vendor'}
            </Text>
            <Pressable onPress={() => setFormOpen(false)} hitSlop={8}>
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

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Vendor Name *</Text>
                <TextInput
                  value={vendorForm.name}
                  onChangeText={(name) => setVendorForm((p) => ({ ...p, name }))}
                  placeholder="e.g., Fresh Harvest Suppliers"
                  placeholderTextColor={Theme.textMuted}
                  style={[styles.input, formErrors.name && styles.inputError]}
                />
                {formErrors.name ? (
                  <Text style={styles.fieldError}>{formErrors.name}</Text>
                ) : null}
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Contact Person</Text>
                <TextInput
                  value={vendorForm.contactPerson}
                  onChangeText={(contactPerson) =>
                    setVendorForm((p) => ({ ...p, contactPerson }))
                  }
                  placeholder="e.g., Rajesh Kumar"
                  placeholderTextColor={Theme.textMuted}
                  style={styles.input}
                />
              </View>

              <View style={styles.twoColRow}>
                <View style={styles.col}>
                  <Text style={styles.fieldLabel}>Phone</Text>
                  <TextInput
                    value={vendorForm.phone}
                    onChangeText={(phone) =>
                      setVendorForm((p) => ({ ...p, phone }))
                    }
                    placeholder="+91 98..."
                    placeholderTextColor={Theme.textMuted}
                    keyboardType="phone-pad"
                    style={styles.input}
                  />
                </View>
                <View style={styles.col}>
                  <Text style={styles.fieldLabel}>Status</Text>
                  <View style={styles.statusToggleRow}>
                    {VENDOR_STATUSES.map((st) => {
                      const active = vendorForm.status === st;
                      return (
                        <Pressable
                          key={st}
                          onPress={() =>
                            setVendorForm((p) => ({ ...p, status: st }))
                          }
                          style={[
                            styles.toggleChip,
                            active && styles.selectChipActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.toggleChipText,
                              active && styles.selectChipTextActive,
                            ]}
                          >
                            {st}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Email</Text>
                <TextInput
                  value={vendorForm.email}
                  onChangeText={(email) =>
                    setVendorForm((p) => ({ ...p, email }))
                  }
                  placeholder="orders@supplier.in"
                  placeholderTextColor={Theme.textMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  style={[styles.input, formErrors.email && styles.inputError]}
                />
                {formErrors.email ? (
                  <Text style={styles.fieldError}>{formErrors.email}</Text>
                ) : null}
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Address</Text>
                <TextInput
                  value={vendorForm.address}
                  onChangeText={(address) =>
                    setVendorForm((p) => ({ ...p, address }))
                  }
                  placeholder="Street, city, PIN code"
                  placeholderTextColor={Theme.textMuted}
                  style={styles.input}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Rating (1–5, optional)</Text>
                <View style={styles.wrapChips}>
                  <Pressable
                    onPress={() =>
                      setVendorForm((p) => ({ ...p, rating: null }))
                    }
                    style={[
                      styles.selectChip,
                      vendorForm.rating === null && styles.selectChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.selectChipText,
                        vendorForm.rating === null && styles.selectChipTextActive,
                      ]}
                    >
                      None
                    </Text>
                  </Pressable>
                  {[1, 2, 3, 4, 5].map((n) => {
                    const active = vendorForm.rating === n;
                    return (
                      <Pressable
                        key={n}
                        onPress={() =>
                          setVendorForm((p) => ({ ...p, rating: n }))
                        }
                        style={[
                          styles.ratingChip,
                          active && styles.ratingChipActive,
                        ]}
                      >
                        <Star
                          size={12}
                          color={active ? Theme.warning : Theme.textMuted}
                          fill={active ? Theme.warning : 'transparent'}
                        />
                        <Text
                          style={[
                            styles.selectChipText,
                            active && { color: Theme.warning },
                          ]}
                        >
                          {n}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Notes (optional)</Text>
                <TextInput
                  value={vendorForm.notes}
                  onChangeText={(notes) =>
                    setVendorForm((p) => ({ ...p, notes }))
                  }
                  placeholder="Delivery days, credit terms, etc."
                  placeholderTextColor={Theme.textMuted}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  style={[styles.input, styles.textarea]}
                />
              </View>

              <Pressable
                onPress={() => void handleSaveVendor()}
                disabled={submitting}
                style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color={Theme.onMint} />
                ) : (
                  <Text style={styles.submitBtnText}>
                    {editingVendor ? 'Update Vendor' : 'Create Vendor'}
                  </Text>
                )}
              </Pressable>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      {/* Price Catalog Modal */}
      <Modal
        visible={catalogVendor !== null}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setCatalogVendor(null)}
      >
        <SafeAreaView
          style={styles.modalSafe}
          edges={['top', 'bottom', 'left', 'right']}
        >
          <View style={styles.modalHeader}>
            <View style={styles.catalogTitleWrap}>
              <Text style={styles.modalTitle} numberOfLines={1}>
                {catalogVendor?.name ?? 'Price Catalog'}
              </Text>
              <Text style={styles.catalogSubtitle}>Ingredient Price Catalog</Text>
            </View>
            <Pressable onPress={() => setCatalogVendor(null)} hitSlop={8}>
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
              {canManage ? (
                <View style={styles.priceFormCard}>
                  <View style={styles.fieldLabelRow}>
                    <Text style={styles.priceCardTitle}>Add / Update Price</Text>
                    {inventoryOptions.length > 0 ? (
                      <Pressable
                        onPress={() => {
                          setIngSearch('');
                          setIngPickerOpen(true);
                        }}
                        style={styles.quickLinkPill}
                      >
                        <Text style={styles.quickLinkText}>
                          Pick from Inventory
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>

                  {priceSaveError ? (
                    <View style={styles.errorBanner}>
                      <AlertCircle size={15} color={Theme.danger} />
                      <Text style={styles.errorBannerText}>{priceSaveError}</Text>
                    </View>
                  ) : null}

                  <View style={styles.fieldGroup}>
                    <Text style={styles.miniLabel}>Ingredient Name *</Text>
                    <TextInput
                      value={priceForm.ingredient}
                      onChangeText={(ingredient) =>
                        setPriceForm((p) => ({ ...p, ingredient }))
                      }
                      placeholder="e.g., Basmati Rice"
                      placeholderTextColor={Theme.textMuted}
                      style={[
                        styles.inputSm,
                        priceFormErrors.ingredient && styles.inputError,
                      ]}
                    />
                    {priceFormErrors.ingredient ? (
                      <Text style={styles.fieldError}>
                        {priceFormErrors.ingredient}
                      </Text>
                    ) : null}
                  </View>

                  <View style={styles.twoColRow}>
                    <View style={styles.col}>
                      <Text style={styles.miniLabel}>Price ({'\u20B9'}) *</Text>
                      <TextInput
                        value={priceForm.price}
                        onChangeText={(price) =>
                          setPriceForm((p) => ({ ...p, price }))
                        }
                        placeholder="0"
                        placeholderTextColor={Theme.textMuted}
                        keyboardType="decimal-pad"
                        style={[
                          styles.inputSm,
                          priceFormErrors.price && styles.inputError,
                        ]}
                      />
                      {priceFormErrors.price ? (
                        <Text style={styles.fieldError}>
                          {priceFormErrors.price}
                        </Text>
                      ) : null}
                    </View>
                    <View style={styles.col}>
                      <Text style={styles.miniLabel}>Unit *</Text>
                      <TextInput
                        value={priceForm.unit}
                        onChangeText={(unit) =>
                          setPriceForm((p) => ({ ...p, unit }))
                        }
                        placeholder="g, kg, ml, piece"
                        placeholderTextColor={Theme.textMuted}
                        autoCapitalize="none"
                        style={[
                          styles.inputSm,
                          priceFormErrors.unit && styles.inputError,
                        ]}
                      />
                      {priceFormErrors.unit ? (
                        <Text style={styles.fieldError}>
                          {priceFormErrors.unit}
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  <View style={styles.wrapChips}>
                    {COMMON_PRICE_UNITS.map((u) => {
                      const active = priceForm.unit === u;
                      return (
                        <Pressable
                          key={u}
                          onPress={() => setPriceForm((p) => ({ ...p, unit: u }))}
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
                  </View>

                  <Pressable
                    onPress={() => void handleSavePrice()}
                    disabled={priceSaving}
                    style={[styles.savePriceBtn, priceSaving && styles.submitBtnDisabled]}
                  >
                    {priceSaving ? (
                      <ActivityIndicator size="small" color={Theme.onMint} />
                    ) : (
                      <>
                        <Plus size={14} color={Theme.onMint} />
                        <Text style={styles.savePriceBtnText}>Save Price</Text>
                      </>
                    )}
                  </Pressable>
                </View>
              ) : null}

              {pricesError ? (
                <View style={styles.warnBanner}>
                  <AlertTriangle size={16} color={Theme.warning} />
                  <Text style={styles.warnBannerText}>{pricesError}</Text>
                </View>
              ) : null}

              <Text style={styles.sectionLabel}>
                SAVED PRICES ({priceRows.length})
              </Text>

              {pricesLoading ? (
                <View style={styles.inlineLoader}>
                  <ActivityIndicator size="small" color={Theme.mint} />
                  <Text style={styles.loaderText}>Loading price catalog...</Text>
                </View>
              ) : priceRows.length === 0 ? (
                <View style={styles.emptyItemsBox}>
                  <Text style={styles.emptyItemsText}>
                    {pricesError
                      ? 'Existing prices could not be retrieved right now.'
                      : 'No ingredient prices saved for this vendor yet.'}
                  </Text>
                </View>
              ) : (
                <View style={styles.priceListCard}>
                  {priceRows.map((row, idx) => (
                    <Pressable
                      key={row._id}
                      onPress={() => {
                        if (canManage) {
                          setPriceForm({
                            ingredient: row.ingredient,
                            price: String(row.price),
                            unit: row.unit,
                          });
                        }
                      }}
                      style={[
                        styles.priceRow,
                        idx > 0 && styles.priceRowBorder,
                      ]}
                    >
                      <View style={styles.priceRowLeft}>
                        <Text style={styles.priceRowName}>{row.ingredient}</Text>
                        <Text style={styles.priceRowMeta}>
                          per {row.unit}
                          {row.updatedAt
                            ? ` \u00B7 Updated ${formatDisplayDate(row.updatedAt)}`
                            : ''}
                        </Text>
                      </View>
                      <View style={styles.priceRowRight}>
                        <Text style={styles.priceValue}>{formatInr(row.price)}</Text>
                        {canManage ? (
                          <Pressable
                            onPress={() => handleDeletePrice(row)}
                            disabled={deletingPriceId === row._id}
                            style={styles.deleteIconBtn}
                            hitSlop={6}
                          >
                            {deletingPriceId === row._id ? (
                              <ActivityIndicator size="small" color={Theme.danger} />
                            ) : (
                              <Trash2 size={13} color={Theme.danger} />
                            )}
                          </Pressable>
                        ) : null}
                      </View>
                    </Pressable>
                  ))}
                </View>
              )}
              {priceRows.length > 0 && canManage ? (
                <Text style={styles.tapHint}>
                  Tap any price row above to load it into the form for updating.
                </Text>
              ) : null}
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      {/* Inventory Name Picker */}
      <Modal
        visible={ingPickerOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setIngPickerOpen(false)}
      >
        <View style={styles.pickerOverlay}>
          <SafeAreaView style={styles.pickerSheet} edges={['top', 'bottom']}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Pick Ingredient Name</Text>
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
              data={filteredInvOptions}
              keyExtractor={(i) => i._id}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.pickerList}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => {
                    setPriceForm((p) => ({
                      ...p,
                      ingredient: item.name,
                      unit: item.unit || p.unit,
                    }));
                    setIngPickerOpen(false);
                  }}
                  style={styles.pickerItem}
                >
                  <Text style={styles.pickerItemName}>{item.name}</Text>
                  {item.unit ? (
                    <Text style={styles.pickerItemMeta}>Unit: {item.unit}</Text>
                  ) : null}
                </Pressable>
              )}
              ListEmptyComponent={
                <Text style={styles.pickerEmpty}>No matching ingredients.</Text>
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
  inlineLoader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 18,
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
    alignItems: 'flex-start',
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
    lineHeight: 17,
  },
  retryText: {
    color: Theme.text,
    fontSize: 12,
    fontWeight: '700',
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
  },
  kpiTile: {
    flex: 1,
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    padding: 10,
    gap: 2,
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
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  cardTitleWrap: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  vendorTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  vendorName: {
    flex: 1,
    color: Theme.text,
    fontSize: 15,
    fontWeight: '700',
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  ratingText: {
    color: Theme.textMuted,
    fontSize: 10.5,
    marginLeft: 4,
    fontWeight: '600',
  },
  statusPill: {
    borderWidth: 1,
    borderRadius: Radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  statusActive: {
    backgroundColor: Theme.mintMuted,
    borderColor: Theme.mintBorder,
  },
  statusInactive: {
    backgroundColor: Theme.neutralBg,
    borderColor: Theme.neutralBorder,
  },
  statusPillText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  metaStack: {
    gap: 5,
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  metaText: {
    flex: 1,
    color: Theme.textSecondary,
    fontSize: 12,
  },
  notesText: {
    color: Theme.textMuted,
    fontSize: 11.5,
    lineHeight: 16,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: Theme.border,
    paddingTop: 9,
  },
  pricesBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Theme.skyBg,
    borderWidth: 1,
    borderColor: Theme.skyBorder,
    borderRadius: Radius.pill,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  pricesBtnText: {
    color: Theme.sky,
    fontSize: 11.5,
    fontWeight: '700',
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  smallIconBtn: {
    width: 30,
    height: 30,
    borderRadius: Radius.sm,
    backgroundColor: Theme.neutralBg,
    borderWidth: 1,
    borderColor: Theme.neutralBorder,
    alignItems: 'center',
    justifyContent: 'center',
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
    gap: 10,
  },
  catalogTitleWrap: {
    flex: 1,
    minWidth: 0,
  },
  catalogSubtitle: {
    color: Theme.textMuted,
    fontSize: 11,
    marginTop: 1,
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
  miniLabel: {
    color: Theme.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 10,
  },
  col: {
    flex: 1,
    gap: 5,
  },
  statusToggleRow: {
    flexDirection: 'row',
    gap: 6,
    height: 44,
    alignItems: 'center',
  },
  toggleChip: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: 40,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Theme.border,
    backgroundColor: Theme.surface,
  },
  toggleChipText: {
    color: Theme.textSecondary,
    fontSize: 12,
    fontWeight: '600',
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
    minHeight: 74,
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
  ratingChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Theme.border,
    backgroundColor: Theme.surface,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  ratingChipActive: {
    backgroundColor: Theme.warningBg,
    borderColor: Theme.warningBorder,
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
  priceFormCard: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    padding: 13,
    gap: 10,
  },
  priceCardTitle: {
    color: Theme.text,
    fontSize: 13.5,
    fontWeight: '700',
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
  savePriceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: Theme.mint,
    borderRadius: Radius.md,
    height: 40,
  },
  savePriceBtnText: {
    color: Theme.onMint,
    fontSize: 13,
    fontWeight: '800',
  },
  emptyItemsBox: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    padding: 18,
    alignItems: 'center',
  },
  emptyItemsText: {
    color: Theme.textMuted,
    fontSize: 12.5,
    textAlign: 'center',
  },
  priceListCard: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  priceRowBorder: {
    borderTopWidth: 1,
    borderTopColor: Theme.border,
  },
  priceRowLeft: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  priceRowName: {
    color: Theme.text,
    fontSize: 13.5,
    fontWeight: '700',
  },
  priceRowMeta: {
    color: Theme.textMuted,
    fontSize: 11,
  },
  priceRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  priceValue: {
    color: Theme.mint,
    fontSize: 14,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  tapHint: {
    color: Theme.textMuted,
    fontSize: 11,
    textAlign: 'center',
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
  },
});