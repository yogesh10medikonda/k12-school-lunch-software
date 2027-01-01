import { type Href, useRouter } from 'expo-router';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Clock,
  Flame,
  IndianRupee,
  LogOut,
  Package,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Sprout,
  Trash2,
  Users,
  UtensilsCrossed,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Radius, Spacing, Theme } from '@/constants/theme';
import { apiClient, ApiResponse } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/AuthContext';
import { formatDateKey, parseExpiryDate } from '@/lib/date';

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
  minStockLevel?: number;
  minQuantity?: number;
  unit: string;
  expiryDate?: string | null;
}

interface ExpiringDisplayItem extends ExpiringIngredient {
  expLabel: string;
  isToday: boolean;
}

interface StudentItem {
  _id: string;
  allergy?: string;
  allergies?: string[];
}

interface MenuItem {
  _id: string;
  expectedServings?: number;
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
  preparedQty?: number;
  preparedQuantity?: number;
  wastedQty?: number;
  wastedQuantity?: number;
}

type FeedKey =
  | 'summary'
  | 'inventory'
  | 'students'
  | 'menus'
  | 'purchaseOrders'
  | 'foodWaste';

function hasStudentAllergy(student: StudentItem): boolean {
  const single = student.allergy?.trim().toLowerCase();
  if (single && single !== 'none') return true;
  if (Array.isArray(student.allergies)) {
    return student.allergies.some((entry) => {
      const cleaned = String(entry ?? '').trim().toLowerCase();
      return cleaned !== '' && cleaned !== 'none';
    });
  }
  return false;
}

function getMetaTotal<T>(
  res: ApiResponse<T[]> | undefined,
  fallbackLen: number
): number {
  return typeof res?.meta?.total === 'number' ? res.meta.total : fallbackLen;
}

function isForbiddenError(reason: unknown): boolean {
  if (!reason || typeof reason !== 'object') return false;
  const err = reason as { statusCode?: number; status?: number };
  return err.statusCode === 403 || err.status === 403;
}

function formatNumber(value: number | undefined | null): string {
  const safe = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  return safe.toLocaleString('en-IN');
}

function formatPercent(value: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, value) : 0;
  return Number.isInteger(safe) ? `${safe}%` : `${safe.toFixed(1)}%`;
}

export default function DashboardOverviewScreen() {
  const router = useRouter();
  const { user, role, logout, hasPermission } = useAuth();

  const canViewStudents = hasPermission('view_students');
  const canViewInventory = hasPermission('view_inventory');
  const canViewMenus = hasPermission('view_menus');
  const canViewPO = hasPermission('view_purchase_orders');
  const canViewWaste = hasPermission('view_food_waste');
  const canViewReports = hasPermission('view_reports');

  const [stats, setStats] = useState<DashboardSummary | null>(null);
  const [expiringSoon, setExpiringSoon] = useState<ExpiringDisplayItem[]>([]);
  const [inventoryCapped, setInventoryCapped] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [partialWarning, setPartialWarning] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [moduleHint, setModuleHint] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);

  const loadDashboard = useCallback(
    async (isRefresh = false) => {
      const requestId = ++requestIdRef.current;
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setLoadError(null);
      setPartialWarning(null);

      try {
        const tasks: Array<{
          key: FeedKey;
          label: string;
          promise: Promise<unknown>;
        }> = [];

        if (canViewReports) {
          tasks.push({
            key: 'summary',
            label: 'Summary',
            promise: apiClient<
              { summary?: DashboardSummary } & Partial<DashboardSummary>
            >('/reports/summary?period=yearly'),
          });
        }

        if (canViewInventory || canViewMenus) {
          tasks.push({
            key: 'inventory',
            label: 'Inventory',
            promise: apiClient<ExpiringIngredient[]>('/inventory?limit=100'),
          });
        }
        if (canViewStudents) {
          tasks.push({
            key: 'students',
            label: 'Students',
            promise: apiClient<StudentItem[]>('/students?limit=100'),
          });
        }
        if (canViewMenus) {
          tasks.push({
            key: 'menus',
            label: 'Menus',
            promise: apiClient<MenuItem[]>('/menus?limit=100'),
          });
        }
        if (canViewPO) {
          tasks.push({
            key: 'purchaseOrders',
            label: 'Purchase Orders',
            promise: apiClient<PurchaseOrderItem[]>('/purchase-orders?limit=100'),
          });
        }
        if (canViewWaste) {
          tasks.push({
            key: 'foodWaste',
            label: 'Food Waste',
            promise: apiClient<FoodWasteItem[]>('/food-waste?limit=100'),
          });
        }

        const settled = await Promise.allSettled(tasks.map((t) => t.promise));
        if (!mountedRef.current || requestId !== requestIdRef.current) return;

        const allFailed =
          tasks.length > 0 && settled.every((r) => r.status === 'rejected');
        if (allFailed) {
          setLoadError(
            'Unable to reach the lunch management server. Check your connection and try again.'
          );
          return;
        }

        const byKey: Partial<Record<FeedKey, PromiseSettledResult<unknown>>> = {};
        const failedLabels: string[] = [];

        tasks.forEach((task, idx) => {
          const result = settled[idx];
          byKey[task.key] = result;
          if (result.status === 'rejected' && !isForbiddenError(result.reason)) {
            failedLabels.push(task.label);
          }
        });

        if (failedLabels.length > 0) {
          setPartialWarning(
            `Some live feeds could not be refreshed (${failedLabels.join(', ')}). Showing available data.`
          );
        }

        const repResult = byKey.summary as
          | PromiseSettledResult<
              ApiResponse<
                { summary?: DashboardSummary } & Partial<DashboardSummary>
              >
            >
          | undefined;
        const invResult = byKey.inventory as
          | PromiseSettledResult<ApiResponse<ExpiringIngredient[]>>
          | undefined;
        const stuResult = byKey.students as
          | PromiseSettledResult<ApiResponse<StudentItem[]>>
          | undefined;
        const menuResult = byKey.menus as
          | PromiseSettledResult<ApiResponse<MenuItem[]>>
          | undefined;
        const poResult = byKey.purchaseOrders as
          | PromiseSettledResult<ApiResponse<PurchaseOrderItem[]>>
          | undefined;
        const wasteResult = byKey.foodWaste as
          | PromiseSettledResult<ApiResponse<FoodWasteItem[]>>
          | undefined;

        const nowMs = Date.now();
        const todayKey = formatDateKey(new Date(nowMs));
        const tomorrowKey = formatDateKey(
          new Date(nowMs + 24 * 60 * 60 * 1000)
        );
        const twoDaysOutMs = nowMs + 48 * 60 * 60 * 1000;
        const sevenDaysOutMs = nowMs + 7 * 24 * 60 * 60 * 1000;

        const invFulfilled = invResult?.status === 'fulfilled';
        const invList =
          invFulfilled && Array.isArray(invResult.value.data)
            ? invResult.value.data
            : [];
        const invTotal = invFulfilled
          ? getMetaTotal(invResult.value, invList.length)
          : 0;

        if (invFulfilled) {
          const urgent: ExpiringDisplayItem[] = invList
            .map((item) => ({ item, parsed: parseExpiryDate(item.expiryDate) }))
            .filter(
              ({ parsed }) =>
                parsed !== null &&
                parsed.date.getTime() >= nowMs &&
                parsed.date.getTime() <= twoDaysOutMs
            )
            .sort(
              (a, b) => a.parsed!.date.getTime() - b.parsed!.date.getTime()
            )
            .map(({ item, parsed }) => {
              let expLabel = `Exp: ${parsed!.key}`;
              if (parsed!.key === todayKey) expLabel = 'Expires today';
              else if (parsed!.key === tomorrowKey) {
                expLabel = `Tomorrow (${parsed!.key})`;
              }

              return {
                ...item,
                expLabel,
                isToday: parsed!.key === todayKey,
              };
            });

          setExpiringSoon(urgent);
          setInventoryCapped(invTotal > invList.length);
        }

        const rawSummary =
          repResult?.status === 'fulfilled'
            ? repResult.value.data?.summary ??
              (typeof repResult.value.data?.totalStudents === 'number'
                ? (repResult.value.data as DashboardSummary)
                : null)
            : null;

        const stuFulfilled = stuResult?.status === 'fulfilled';
        const stuList =
          stuFulfilled && Array.isArray(stuResult.value.data)
            ? stuResult.value.data
            : [];
        const totalStudentsFromMeta = stuFulfilled
          ? getMetaTotal(stuResult.value, stuList.length)
          : 0;

        const menuFulfilled = menuResult?.status === 'fulfilled';
        const menuList =
          menuFulfilled && Array.isArray(menuResult.value.data)
            ? menuResult.value.data
            : [];
        const totalMenusFromMeta = menuFulfilled
          ? getMetaTotal(menuResult.value, menuList.length)
          : 0;

        const poFulfilled = poResult?.status === 'fulfilled';
        const poList =
          poFulfilled && Array.isArray(poResult.value.data)
            ? poResult.value.data
            : [];

        const wasteFulfilled = wasteResult?.status === 'fulfilled';
        const wasteList =
          wasteFulfilled && Array.isArray(wasteResult.value.data)
            ? wasteResult.value.data
            : [];

        const fallbackAllergyCount = stuList.filter(hasStudentAllergy).length;

        const fallbackLowStock = invList.filter((i) => {
          const minLevel = i.minStockLevel ?? i.minQuantity;
          return typeof minLevel === 'number' && i.quantity <= minLevel;
        }).length;

        const fallbackExpiring7d = invList.filter((i) => {
          const parsed = parseExpiryDate(i.expiryDate);
          return (
            parsed !== null &&
            parsed.date.getTime() >= nowMs &&
            parsed.date.getTime() <= sevenDaysOutMs
          );
        }).length;

        const fallbackServings = menuList.reduce(
          (acc, m) =>
            acc + (m.expectedServings ?? m.servings ?? m.plannedServings ?? 0),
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
          (acc, w) => acc + (w.preparedQty ?? w.preparedQuantity ?? 0),
          0
        );
        const fallbackWasted = wasteList.reduce(
          (acc, w) => acc + (w.wastedQty ?? w.wastedQuantity ?? 0),
          0
        );
        const fallbackWasteRate =
          totalPrepared > 0
            ? Math.round((fallbackWasted / totalPrepared) * 1000) / 10
            : 0;

        setStats((prev) => ({
          totalStudents:
            rawSummary?.totalStudents ??
            (stuFulfilled ? totalStudentsFromMeta : prev?.totalStudents ?? 0),
          allergyStudents:
            rawSummary?.allergyStudents ??
            (stuFulfilled ? fallbackAllergyCount : prev?.allergyStudents ?? 0),
          totalIngredients:
            rawSummary?.totalIngredients ??
            (invFulfilled ? invTotal : prev?.totalIngredients ?? 0),
          lowStockCount:
            rawSummary?.lowStockCount ??
            (invFulfilled ? fallbackLowStock : prev?.lowStockCount ?? 0),
          expiringCount:
            rawSummary?.expiringCount ??
            (invFulfilled ? fallbackExpiring7d : prev?.expiringCount ?? 0),
          totalMenus:
            rawSummary?.totalMenus ??
            (menuFulfilled ? totalMenusFromMeta : prev?.totalMenus ?? 0),
          totalServingsPlanned:
            rawSummary?.totalServingsPlanned ??
            (menuFulfilled ? fallbackServings : prev?.totalServingsPlanned ?? 0),
          totalWasted:
            rawSummary?.totalWasted ??
            (wasteFulfilled ? fallbackWasted : prev?.totalWasted ?? 0),
          overallWasteRate:
            rawSummary?.overallWasteRate ??
            (wasteFulfilled ? fallbackWasteRate : prev?.overallWasteRate ?? 0),
          pendingPOCount:
            rawSummary?.pendingPOCount ??
            (poFulfilled ? fallbackPendingPO : prev?.pendingPOCount ?? 0),
          totalPOSpend:
            rawSummary?.totalPOSpend ??
            (poFulfilled ? fallbackPOSpend : prev?.totalPOSpend ?? 0),
        }));

        setLastUpdated(
          new Date(nowMs).toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
          })
        );
      } finally {
        if (mountedRef.current && requestId === requestIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [
      canViewInventory,
      canViewMenus,
      canViewPO,
      canViewReports,
      canViewStudents,
      canViewWaste,
    ]
  );

  useEffect(() => {
    mountedRef.current = true;
    void loadDashboard(false);
    return () => {
      mountedRef.current = false;
    };
  }, [loadDashboard, role]);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  };

  const wasteRate = Math.max(0, stats?.overallWasteRate ?? 0);
  const wasteBarWidth = Math.min(100, wasteRate);
  const wasteColor =
    wasteRate <= 5
      ? Theme.mint
      : wasteRate <= 10
        ? Theme.warning
        : Theme.danger;
  const wasteBadgeBg =
    wasteRate <= 5
      ? Theme.mintMuted
      : wasteRate <= 10
        ? Theme.warningBg
        : Theme.dangerBg;
  const wasteBadgeBorder =
    wasteRate <= 5
      ? Theme.mintBorder
      : wasteRate <= 10
        ? Theme.warningBorder
        : Theme.dangerBorder;

  const totalIngredients = stats?.totalIngredients ?? 0;
  const lowStockCount = stats?.lowStockCount ?? 0;
  const hasInventory = totalIngredients > 0;
  const stockHealthPct = hasInventory
    ? Math.min(
        100,
        Math.max(
          0,
          Math.round(
            ((totalIngredients - lowStockCount) / totalIngredients) * 100
          )
        )
      )
    : 0;

  const visibleUrgent = expiringSoon.slice(0, 7);
  const remainingUrgentCount = Math.max(0, expiringSoon.length - visibleUrgent.length);

  const displayName = user?.name ?? 'School Staff';
  const schoolName =
    user?.schoolName ||
    (user?.role === 'Super Admin' ? 'All Schools' : 'NutriKitchen');

  const kpiCards = [
    {
      key: 'students',
      label: 'REGISTERED STUDENTS',
      value: canViewStudents
        ? formatNumber(stats?.totalStudents)
        : 'Restricted',
      sub: canViewStudents
        ? `${formatNumber(stats?.allergyStudents)} with allergy safeguards`
        : 'Admin access only',
      icon: Users,
      iconColor: Theme.mint,
      iconBg: Theme.mintMuted,
      iconBorder: Theme.mintBorder,
      routePath: canViewStudents ? ('/(tabs)/students' as const) : undefined,
      nextStepNote: 'Student records are restricted to Administrators.',
    },
    {
      key: 'inventory',
      label: 'INVENTORY ITEMS',
      value: formatNumber(totalIngredients),
      sub: 'Fresh kitchen stock',
      icon: Package,
      iconColor: Theme.mint,
      iconBg: Theme.mintMuted,
      iconBorder: Theme.mintBorder,
      inventoryFilter: canViewInventory ? ('all' as const) : undefined,
      nextStepNote: 'Inventory access is restricted for this role.',
    },
    {
      key: 'low-stock',
      label: 'LOW STOCK ALERTS',
      value: formatNumber(lowStockCount),
      sub: 'Needs reorder soon',
      icon: AlertTriangle,
      iconColor: Theme.warning,
      iconBg: Theme.warningBg,
      iconBorder: Theme.warningBorder,
      inventoryFilter: canViewInventory ? ('low' as const) : undefined,
      nextStepNote: 'Inventory access is restricted for this role.',
    },
    {
      key: 'expiring-7d',
      label: 'EXPIRING IN 7 DAYS',
      value: formatNumber(stats?.expiringCount),
      sub: 'Prioritize in menus',
      icon: Clock,
      iconColor: Theme.danger,
      iconBg: Theme.dangerBg,
      iconBorder: Theme.dangerBorder,
      inventoryFilter: canViewInventory ? ('expiring' as const) : undefined,
      nextStepNote: 'Inventory access is restricted for this role.',
    },
    {
      key: 'menus',
      label: 'PLANNED MENUS',
      value: formatNumber(stats?.totalMenus),
      sub: `${formatNumber(stats?.totalServingsPlanned)} servings scheduled`,
      icon: UtensilsCrossed,
      iconColor: Theme.violet,
      iconBg: Theme.violetBg,
      iconBorder: Theme.violetBorder,
      routePath: canViewMenus ? ('/(tabs)/menus' as const) : undefined,
      nextStepNote: 'Menus access is restricted for this role.',
    },
    {
      key: 'po',
      label: 'OPEN PURCHASE ORDERS',
      value: formatNumber(stats?.pendingPOCount),
      sub: 'Pending or in-transit',
      icon: Receipt,
      iconColor: Theme.sky,
      iconBg: Theme.skyBg,
      iconBorder: Theme.skyBorder,
      routePath: canViewPO ? ('/purchase-orders' as Href) : undefined,
      nextStepNote: 'Purchase Orders access is restricted for this role.',
    },
    {
      key: 'waste',
      label: 'FOOD WASTE RATE',
      value: formatPercent(wasteRate),
      sub: `${formatNumber(stats?.totalWasted)} units wasted`,
      icon: Trash2,
      iconColor: Theme.danger,
      iconBg: Theme.dangerBg,
      iconBorder: Theme.dangerBorder,
      routePath: canViewWaste ? ('/food-waste' as Href) : undefined,
      nextStepNote: 'Food Waste access is restricted for this role.',
    },
    {
      key: 'spend',
      label: 'PROCUREMENT SPEND',
      value: `\u20B9${formatNumber(stats?.totalPOSpend)}`,
      sub: 'Total PO commitment',
      icon: IndianRupee,
      iconColor: Theme.text,
      iconBg: Theme.neutralBg,
      iconBorder: Theme.neutralBorder,
      nextStepNote: 'Reports & Settings coming in Step 7.',
    },
  ];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadDashboard(true)}
            tintColor={Theme.mint}
            colors={[Theme.mint]}
            progressBackgroundColor={Theme.surface}
          />
        }
      >
        {/* Compact Obsidian Hero Header */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={styles.rolePill}>
              <Sprout size={13} color={Theme.mint} />
              <Text style={styles.rolePillText}>
                NutriKitchen • {role ?? 'Staff'}
              </Text>
            </View>

            <View style={styles.heroActions}>
              <Pressable
                onPress={() => loadDashboard(stats !== null)}
                disabled={loading || refreshing}
                style={({ pressed }) => [
                  styles.iconButton,
                  pressed ? styles.iconButtonPressed : null,
                  loading || refreshing ? styles.disabled : null,
                ]}
                accessibilityLabel="Refresh dashboard metrics"
                hitSlop={6}
              >
                {refreshing ? (
                  <ActivityIndicator size="small" color={Theme.mint} />
                ) : (
                  <RefreshCw size={16} color={Theme.text} />
                )}
              </Pressable>

              <Pressable
                onPress={handleLogout}
                disabled={loggingOut}
                style={({ pressed }) => [
                  styles.signOutButton,
                  pressed ? styles.iconButtonPressed : null,
                ]}
                accessibilityLabel="Sign out"
              >
                {loggingOut ? (
                  <ActivityIndicator size="small" color={Theme.danger} />
                ) : (
                  <>
                    <LogOut size={14} color={Theme.danger} />
                    <Text style={styles.signOutText}>Sign Out</Text>
                  </>
                )}
              </Pressable>
            </View>
          </View>

          <Text style={styles.heroTitle}>Welcome back, {displayName}</Text>

          <View style={styles.heroMetaRow}>
            <ShieldCheck size={15} color={Theme.mint} />
            <Text style={styles.heroSchoolText} numberOfLines={1}>
              {schoolName}
            </Text>
            {lastUpdated ? (
              <Text style={styles.updatedText}>• Updated {lastUpdated}</Text>
            ) : null}
          </View>
        </View>

        {/* Initial loading indicator */}
        {loading && stats === null ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color={Theme.mint} />
            <Text style={styles.loadingText}>Loading kitchen metrics…</Text>
          </View>
        ) : null}

        {/* Full Error Banner */}
        {loadError ? (
          <View style={styles.errorBanner} accessibilityRole="alert">
            <AlertCircle size={18} color={Theme.danger} />
            <View style={styles.bannerBody}>
              <Text style={styles.errorBannerText}>{loadError}</Text>
              <Pressable
                onPress={() => loadDashboard(false)}
                style={styles.retryButton}
              >
                <Text style={styles.retryButtonText}>Retry</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {/* Partial Feed Warning */}
        {partialWarning ? (
          <View style={styles.warningBanner}>
            <AlertTriangle size={16} color={Theme.warning} />
            <Text style={styles.warningBannerText}>{partialWarning}</Text>
          </View>
        ) : null}

        {/* 48h Expiry Rescue Alert Card */}
        {expiringSoon.length > 0 ? (
          <View style={styles.expiryCard}>
            <View style={styles.expiryHeader}>
              <View style={styles.expiryTitleRow}>
                <View style={styles.expiryIconBox}>
                  <Flame size={16} color={Theme.warning} />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.expiryTitle}>
                    Expiring Within 48 Hours ({expiringSoon.length})
                  </Text>
                  <Text style={styles.expirySubtitle}>
                    Prioritize these ingredients in today’s prep
                  </Text>
                </View>
              </View>
              {canViewInventory ? (
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: '/(tabs)/inventory',
                      params: { filter: 'expiring' },
                    })
                  }
                  style={styles.expiryAction}
                  hitSlop={8}
                >
                  <Text style={styles.expiryActionText}>View</Text>
                  <ArrowRight size={13} color={Theme.warning} />
                </Pressable>
              ) : null}
            </View>

            <View style={styles.expiryList}>
              {visibleUrgent.map((item) => (
                <View key={item._id} style={styles.expiryItemRow}>
                  <View style={styles.expiryItemInfo}>
                    <Text style={styles.expiryItemName} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={styles.expiryItemQty}>
                      {formatNumber(item.quantity)} {item.unit}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.expiryPill,
                      item.isToday ? styles.expiryPillToday : null,
                    ]}
                  >
                    <Text
                      style={[
                        styles.expiryPillText,
                        item.isToday ? styles.expiryPillTextToday : null,
                      ]}
                    >
                      {item.expLabel}
                    </Text>
                  </View>
                </View>
              ))}
            </View>

            {remainingUrgentCount > 0 ? (
              <Text style={styles.expiryMoreText}>
                +{remainingUrgentCount} more expiring within 48 hours
              </Text>
            ) : null}

            {inventoryCapped ? (
              <Text style={styles.expiryMoreText}>
                Showing alerts from the first 100 inventory items.
              </Text>
            ) : null}
          </View>
        ) : null}

        {/* Non-crashing module hint when tapping a KPI card */}
        {moduleHint ? (
          <View style={styles.hintBanner}>
            <Text style={styles.hintText}>{moduleHint}</Text>
          </View>
        ) : null}

        {/* 2-Column KPI Grid */}
        <View style={styles.kpiGrid}>
          {kpiCards.map((card) => {
            const IconComponent = card.icon;
            return (
              <Pressable
                key={card.key}
                onPress={() => {
                  if ('inventoryFilter' in card && card.inventoryFilter) {
                    setModuleHint(null);
                    router.push({
                      pathname: '/(tabs)/inventory',
                      params: { filter: card.inventoryFilter },
                    });
                  } else if ('routePath' in card && card.routePath) {
                    setModuleHint(null);
                    router.push(card.routePath);
                  } else {
                    setModuleHint(card.nextStepNote);
                  }
                }}
                style={({ pressed }) => [
                  styles.kpiCard,
                  pressed ? styles.kpiCardPressed : null,
                ]}
              >
                <View style={styles.kpiTopRow}>
                  <View
                    style={[
                      styles.kpiIconBox,
                      {
                        backgroundColor: card.iconBg,
                        borderColor: card.iconBorder,
                      },
                    ]}
                  >
                    <IconComponent size={16} color={card.iconColor} />
                  </View>
                </View>
                <Text style={styles.kpiLabel} numberOfLines={2}>
                  {card.label}
                </Text>
                <Text style={styles.kpiValue} numberOfLines={1}>
                  {card.value}
                </Text>
                <Text style={styles.kpiSub} numberOfLines={2}>
                  {card.sub}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Readiness & Efficiency Progress Cards */}
        <View style={styles.progressSection}>
          {/* Inventory Stock Readiness */}
          <View style={styles.progressCard}>
            <View style={styles.progressHeader}>
              <View style={styles.progressTitleRow}>
                <Activity size={16} color={Theme.mint} />
                <Text style={styles.progressTitle}>
                  Inventory Stock Readiness
                </Text>
              </View>
              <View style={styles.mintBadge}>
                <Text style={styles.mintBadgeText}>
                  {hasInventory ? `${stockHealthPct}% healthy` : 'No stock yet'}
                </Text>
              </View>
            </View>

            <View style={styles.track}>
              <View
                style={[
                  styles.fill,
                  {
                    width: `${stockHealthPct}%`,
                    backgroundColor: Theme.mint,
                  },
                ]}
              />
            </View>

            <Text style={styles.progressMeta}>
              {formatNumber(Math.max(0, totalIngredients - lowStockCount))} of{' '}
              {formatNumber(totalIngredients)} ingredients above minimum stock
            </Text>
          </View>

          {/* Kitchen Waste Efficiency */}
          <View style={styles.progressCard}>
            <View style={styles.progressHeader}>
              <View style={styles.progressTitleRow}>
                <Trash2 size={16} color={wasteColor} />
                <Text style={styles.progressTitle}>
                  Kitchen Waste Efficiency
                </Text>
              </View>
              <View
                style={[
                  styles.statusBadge,
                  {
                    backgroundColor: wasteBadgeBg,
                    borderColor: wasteBadgeBorder,
                  },
                ]}
              >
                <Text style={[styles.statusBadgeText, { color: wasteColor }]}>
                  {formatPercent(wasteRate)}
                </Text>
              </View>
            </View>

            <View style={styles.track}>
              <View
                style={[
                  styles.fill,
                  {
                    width: `${wasteBarWidth}%`,
                    backgroundColor: wasteColor,
                  },
                ]}
              />
            </View>

            <Text style={styles.progressMeta}>
              Target under 5% • {formatNumber(stats?.totalWasted)} units wasted
              logged
            </Text>
          </View>
        </View>
      </ScrollView>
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
  scrollContent: {
    padding: Spacing.three,
    paddingBottom: Spacing.five,
    gap: Spacing.three,
  },
  heroCard: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.xl,
    padding: Spacing.three,
    gap: 10,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Theme.mintMuted,
    borderWidth: 1,
    borderColor: Theme.mintBorder,
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
    flexShrink: 1,
  },
  rolePillText: {
    color: Theme.mint,
    fontSize: 11,
    fontWeight: '700',
  },
  heroActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconButton: {
    width: 34,
    height: 34,
    borderRadius: Radius.md,
    backgroundColor: Theme.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButtonPressed: {
    opacity: 0.75,
  },
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 34,
    paddingHorizontal: 10,
    borderRadius: Radius.md,
    backgroundColor: Theme.dangerBg,
    borderWidth: 1,
    borderColor: Theme.dangerBorder,
  },
  signOutText: {
    color: Theme.danger,
    fontSize: 12,
    fontWeight: '700',
  },
  heroTitle: {
    color: Theme.text,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  heroMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  heroSchoolText: {
    color: Theme.textSecondary,
    fontSize: 13,
    fontWeight: '500',
    flexShrink: 1,
  },
  updatedText: {
    color: Theme.textMuted,
    fontSize: 12,
  },
  loadingCard: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.xl,
    paddingVertical: Spacing.five,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    color: Theme.textSecondary,
    fontSize: 14,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: Theme.dangerBg,
    borderWidth: 1,
    borderColor: Theme.dangerBorder,
    borderRadius: Radius.lg,
    padding: Spacing.three,
  },
  bannerBody: {
    flex: 1,
    gap: 10,
  },
  errorBannerText: {
    color: Theme.danger,
    fontSize: 13,
    lineHeight: 18,
  },
  retryButton: {
    alignSelf: 'flex-start',
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.dangerBorder,
    borderRadius: Radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  retryButtonText: {
    color: Theme.text,
    fontSize: 12,
    fontWeight: '700',
  },
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: Theme.warningBg,
    borderWidth: 1,
    borderColor: Theme.warningBorder,
    borderRadius: Radius.lg,
    padding: 12,
  },
  warningBannerText: {
    flex: 1,
    color: Theme.warning,
    fontSize: 12,
    lineHeight: 17,
  },
  expiryCard: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.warningBorder,
    borderRadius: Radius.xl,
    padding: Spacing.three,
    gap: 12,
  },
  expiryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  expiryTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  expiryIconBox: {
    width: 34,
    height: 34,
    borderRadius: Radius.md,
    backgroundColor: Theme.warningBg,
    borderWidth: 1,
    borderColor: Theme.warningBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  expiryTitle: {
    color: Theme.text,
    fontSize: 14,
    fontWeight: '700',
  },
  expirySubtitle: {
    color: Theme.textSecondary,
    fontSize: 12,
  },
  expiryAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.md,
    backgroundColor: Theme.warningBg,
    borderWidth: 1,
    borderColor: Theme.warningBorder,
  },
  expiryActionText: {
    color: Theme.warning,
    fontSize: 12,
    fontWeight: '700',
  },
  expiryList: {
    gap: 8,
  },
  expiryItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: Theme.background,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  expiryItemInfo: {
    flex: 1,
    gap: 2,
  },
  expiryItemName: {
    color: Theme.text,
    fontSize: 13,
    fontWeight: '600',
  },
  expiryItemQty: {
    color: Theme.textSecondary,
    fontSize: 12,
  },
  expiryPill: {
    backgroundColor: Theme.warningBg,
    borderWidth: 1,
    borderColor: Theme.warningBorder,
    borderRadius: Radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  expiryPillToday: {
    backgroundColor: Theme.dangerBg,
    borderColor: Theme.dangerBorder,
  },
  expiryPillText: {
    color: Theme.warning,
    fontSize: 11,
    fontWeight: '700',
  },
  expiryPillTextToday: {
    color: Theme.danger,
  },
  expiryMoreText: {
    color: Theme.textMuted,
    fontSize: 12,
    fontWeight: '500',
  },
  hintBanner: {
    backgroundColor: Theme.mintMuted,
    borderWidth: 1,
    borderColor: Theme.mintBorder,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  hintText: {
    color: Theme.mint,
    fontSize: 12,
    fontWeight: '600',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  kpiCard: {
    width: '48%',
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    padding: 14,
    gap: 6,
  },
  kpiCardPressed: {
    borderColor: Theme.mintBorder,
  },
  kpiTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  kpiIconBox: {
    width: 32,
    height: 32,
    borderRadius: Radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiLabel: {
    color: Theme.textMuted,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  kpiValue: {
    color: Theme.text,
    fontSize: 21,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  kpiSub: {
    color: Theme.textSecondary,
    fontSize: 11,
    lineHeight: 15,
  },
  progressSection: {
    gap: 12,
  },
  progressCard: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.xl,
    padding: Spacing.three,
    gap: 10,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  progressTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  progressTitle: {
    color: Theme.text,
    fontSize: 14,
    fontWeight: '700',
  },
  mintBadge: {
    backgroundColor: Theme.mintMuted,
    borderWidth: 1,
    borderColor: Theme.mintBorder,
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  mintBadgeText: {
    color: Theme.mint,
    fontSize: 11,
    fontWeight: '700',
  },
  statusBadge: {
    borderWidth: 1,
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  track: {
    height: 8,
    borderRadius: Radius.pill,
    backgroundColor: Theme.background,
    borderWidth: 1,
    borderColor: Theme.border,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: Radius.pill,
  },
  progressMeta: {
    color: Theme.textSecondary,
    fontSize: 12,
  },
  disabled: {
    opacity: 0.6,
  },
});
