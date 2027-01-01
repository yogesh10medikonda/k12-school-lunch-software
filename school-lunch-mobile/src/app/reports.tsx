import {
  AlertCircle,
  BarChart3,
  Download,
  PackageOpen,
  Receipt,
  RefreshCw,
  Share2,
  ShieldAlert,
  Trash2,
  Users,
  UtensilsCrossed,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Radius, Spacing, Theme } from '@/constants/theme';
import { getReportSummary } from '@/features/reports/api';
import type {
  ReportBreakdownRow,
  ReportPeriod,
  ReportSummaryStats,
} from '@/features/reports/types';
import { AppApiError } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/AuthContext';

const PERIODS: Array<{ key: ReportPeriod; label: string }> = [
  { key: 'daily', label: 'Daily' },
  { key: 'monthly', label: 'Monthly' },
  { key: 'yearly', label: 'Yearly' },
];

const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const MONTHS_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function formatInr(amount: number): string {
  if (!Number.isFinite(amount)) return '\u20B90';
  return `\u20B9${Math.round(amount).toLocaleString('en-IN')}`;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

function wasteBadgePalette(rate: number) {
  if (rate > 5) {
    return {
      bg: Theme.dangerBg,
      border: Theme.dangerBorder,
      color: Theme.danger,
    };
  }
  if (rate > 0) {
    return {
      bg: Theme.warningBg,
      border: Theme.warningBorder,
      color: Theme.warning,
    };
  }
  return {
    bg: Theme.mintMuted,
    border: Theme.mintBorder,
    color: Theme.mint,
  };
}

export default function ReportsScreen() {
  const { user, hasPermission } = useAuth();
  const role = user?.role ?? '';
  const canView =
    role === 'Super Admin' ||
    role === 'Administrator' ||
    role === 'Nutritionist' ||
    role === 'Inventory Manager';
  const canExport = hasPermission('export_reports');

  const [currentYear] = useState<number>(() => new Date().getFullYear());
  const yearOptions = useMemo(
    () => [currentYear - 1, currentYear, currentYear + 1],
    [currentYear]
  );

  const [period, setPeriod] = useState<ReportPeriod>('daily');
  const [year, setYear] = useState<number>(currentYear);
  const [month, setMonth] = useState<number>(() => new Date().getMonth() + 1);

  const [summary, setSummary] = useState<ReportSummaryStats | null>(null);
  const [breakdown, setBreakdown] = useState<ReportBreakdownRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadReport = useCallback(
    async (isRefresh = false) => {
      if (!canView) {
        setLoading(false);
        setRefreshing(false);
        return;
      }
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await getReportSummary({
          period,
          year,
          month: period === 'daily' ? month : undefined,
        });
        setSummary(res.data?.summary ?? null);
        setBreakdown(Array.isArray(res.data?.breakdown) ? res.data.breakdown : []);
      } catch (err) {
        setError(
          err instanceof AppApiError
            ? err.message
            : 'Could not load reports summary.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [canView, period, year, month]
  );

  useEffect(() => {
    void loadReport(false);
  }, [loadReport]);

  const periodLabel = useMemo(() => {
    if (period === 'daily') return `${MONTHS_FULL[month - 1]} ${year} (Daily)`;
    if (period === 'monthly') return `${year} (Monthly)`;
    return `${year} Window (Yearly)`;
  }, [period, month, year]);

  const periodTotals = useMemo(() => {
    let menusCount = 0;
    let servingsPlanned = 0;
    let preparedQty = 0;
    let wastedQty = 0;
    let wasteCost = 0;
    let poCount = 0;
    let poSpend = 0;

    for (const r of breakdown) {
      menusCount += r.menusCount;
      servingsPlanned += r.servingsPlanned;
      preparedQty += r.preparedQty;
      wastedQty += r.wastedQty;
      wasteCost += r.wasteCost;
      poCount += r.poCount;
      poSpend += r.poSpend;
    }

    const wasteRate =
      preparedQty > 0 ? Math.round((wastedQty / preparedQty) * 1000) / 10 : 0;

    return {
      menusCount,
      servingsPlanned,
      preparedQty: round2(preparedQty),
      wastedQty: round2(wastedQty),
      wasteCost: round2(wasteCost),
      wasteRate,
      poCount,
      poSpend: round2(poSpend),
    };
  }, [breakdown]);

  const handleShareCsv = () => {
    if (breakdown.length === 0) return;
    const headers = [
      'Period',
      'Menus Planned',
      'Servings Planned',
      'Food Prepared',
      'Food Wasted',
      'Waste %',
      'Waste Cost (INR)',
      'Purchase Orders',
      'Procurement Spend (INR)',
    ];
    const rows = breakdown.map((r) => [
      r.periodKey,
      r.menusCount,
      r.servingsPlanned,
      r.preparedQty,
      r.wastedQty,
      r.wasteRate,
      r.wasteCost,
      r.poCount,
      r.poSpend,
    ]);
    const csv = [
      headers.map(escapeCsvCell).join(','),
      ...rows.map((r) => r.map(escapeCsvCell).join(',')),
    ].join('\n');

    Share.share({
      title: `NutriKitchen ${periodLabel} CSV`,
      message: csv,
    }).catch(() => {});
  };

  const handleShareSummary = () => {
    if (!summary) return;
    const text = [
      `NutriKitchen Report \u2014 ${periodLabel}`,
      `Students: ${summary.totalStudents} (${summary.allergyStudents} with allergies)`,
      `Inventory: ${summary.totalIngredients} (${summary.lowStockCount} low, ${summary.expiringCount} expiring)`,
      `Menus Planned: ${summary.totalMenus} (${summary.totalServingsPlanned.toLocaleString('en-IN')} servings)`,
      `Waste Rate: ${summary.overallWasteRate}% (${summary.totalWasted} units, ${formatInr(summary.totalWasteCost)})`,
      `Procurement Spend: ${formatInr(summary.totalPOSpend)} (${summary.totalPurchaseOrders} POs, ${summary.pendingPOCount} open)`,
      `Period Rows: ${breakdown.length} | Period Waste: ${periodTotals.wasteRate}% | Period Spend: ${formatInr(periodTotals.poSpend)}`,
    ].join('\n');

    Share.share({
      title: `NutriKitchen Report Summary`,
      message: text,
    }).catch(() => {});
  };

  if (!canView) {
    return (
      <SafeAreaView style={styles.safe} edges={['bottom', 'left', 'right']}>
        <View style={styles.hairline} />
        <View style={styles.restrictedWrap}>
          <View style={styles.restrictedCard}>
            <ShieldAlert size={28} color={Theme.warning} />
            <Text style={styles.restrictedTitle}>Access Restricted</Text>
            <Text style={styles.restrictedBody}>
              Reports &amp; Analytics are available to Administrators,
              Nutritionists, and Inventory Managers.
            </Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const totalWastePal = wasteBadgePalette(periodTotals.wasteRate);

  const listHeader = (
    <View style={styles.headerBlock}>
      <View style={styles.controlCard}>
        <View style={styles.controlTop}>
          <View style={styles.titleCol}>
            <Text style={styles.periodHeading}>{periodLabel}</Text>
            <Text style={styles.periodSub}>
              Meals, waste rates, and procurement spend
            </Text>
          </View>
          <Pressable
            onPress={() => void loadReport(true)}
            disabled={loading || refreshing}
            style={styles.iconBtn}
            accessibilityLabel="Refresh report"
          >
            <RefreshCw size={15} color={Theme.textSecondary} />
          </Pressable>
        </View>

        <View style={styles.segmentedBar}>
          {PERIODS.map((p) => {
            const active = period === p.key;
            return (
              <Pressable
                key={p.key}
                onPress={() => setPeriod(p.key)}
                style={[styles.segBtn, active && styles.segBtnActive]}
              >
                <Text
                  style={[styles.segLabel, active && styles.segLabelActive]}
                >
                  {p.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.filterRow}>
          <Text style={styles.filterLabel}>Year</Text>
          <View style={styles.yearChips}>
            {yearOptions.map((y) => {
              const active = year === y;
              return (
                <Pressable
                  key={y}
                  onPress={() => setYear(y)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}
                  >
                    {y}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {period === 'daily' ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.monthsRow}
          >
            {MONTHS_SHORT.map((label, idx) => {
              const mNum = idx + 1;
              const active = month === mNum;
              return (
                <Pressable
                  key={label}
                  onPress={() => setMonth(mNum)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        {canExport ? (
          <View style={styles.exportRow}>
            <Pressable
              onPress={handleShareSummary}
              disabled={!summary || loading}
              style={[
                styles.exportBtnSecondary,
                (!summary || loading) && styles.disabled,
              ]}
            >
              <Share2 size={13} color={Theme.text} />
              <Text style={styles.exportBtnSecondaryText}>Share Summary</Text>
            </Pressable>
            <Pressable
              onPress={handleShareCsv}
              disabled={breakdown.length === 0 || loading}
              style={[
                styles.exportBtnPrimary,
                (breakdown.length === 0 || loading) && styles.disabled,
              ]}
            >
              <Download size={13} color={Theme.onMint} />
              <Text style={styles.exportBtnPrimaryText}>Export CSV</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {error ? (
        <View style={styles.errorBanner}>
          <AlertCircle size={15} color={Theme.danger} />
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={() => void loadReport(true)} hitSlop={8}>
            <Text style={styles.retryLink}>Retry</Text>
          </Pressable>
        </View>
      ) : null}

      {summary ? (
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionLabel}>EXECUTIVE SUMMARY</Text>

          <View style={styles.kpiPair}>
            <View style={styles.kpiCard}>
              <View style={styles.kpiTop}>
                <Text style={styles.kpiLabel}>Students</Text>
                <Users size={14} color={Theme.mint} />
              </View>
              <Text style={styles.kpiVal}>
                {summary.totalStudents.toLocaleString('en-IN')}
              </Text>
              <Text style={styles.kpiSub}>
                {summary.activeStudents} active \u00B7 {summary.allergyStudents} allergy
              </Text>
            </View>

            <View style={styles.kpiCard}>
              <View style={styles.kpiTop}>
                <Text style={styles.kpiLabel}>Inventory</Text>
                <PackageOpen size={14} color={Theme.warning} />
              </View>
              <Text style={styles.kpiVal}>
                {summary.totalIngredients.toLocaleString('en-IN')}
              </Text>
              <Text style={[styles.kpiSub, { color: Theme.warning }]}>
                {summary.lowStockCount} low \u00B7 {summary.expiringCount} expiring
              </Text>
            </View>
          </View>

          <View style={styles.kpiPair}>
            <View style={styles.kpiCard}>
              <View style={styles.kpiTop}>
                <Text style={styles.kpiLabel}>Planned Servings</Text>
                <UtensilsCrossed size={14} color={Theme.violet} />
              </View>
              <Text style={styles.kpiVal}>
                {summary.totalServingsPlanned.toLocaleString('en-IN')}
              </Text>
              <Text style={styles.kpiSub}>
                {summary.totalMenus} menus ({summary.publishedMenusCount} live)
              </Text>
            </View>

            <View
              style={[
                styles.kpiCard,
                {
                  backgroundColor: Theme.dangerBg,
                  borderColor: Theme.dangerBorder,
                },
              ]}
            >
              <View style={styles.kpiTop}>
                <Text style={styles.kpiLabel}>Food Waste</Text>
                <Trash2 size={14} color={Theme.danger} />
              </View>
              <Text style={[styles.kpiVal, { color: Theme.danger }]}>
                {summary.overallWasteRate}%
              </Text>
              <Text style={[styles.kpiSub, { color: Theme.danger }]}>
                {summary.totalWasted} units \u00B7 {formatInr(summary.totalWasteCost)}
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.kpiCard,
              { backgroundColor: Theme.skyBg, borderColor: Theme.skyBorder },
            ]}
          >
            <View style={styles.spendRow}>
              <View style={styles.spendLeft}>
                <Text style={styles.kpiLabel}>Procurement Spend</Text>
                <Text style={[styles.kpiVal, { color: Theme.sky }]}>
                  {formatInr(summary.totalPOSpend)}
                </Text>
                <Text style={styles.kpiSub}>
                  {summary.totalPurchaseOrders} POs ({summary.pendingPOCount} open)
                </Text>
              </View>
              <View style={styles.spendIconBox}>
                <Receipt size={20} color={Theme.sky} />
              </View>
            </View>
          </View>

          <Text style={styles.scopeHint}>
            Student &amp; inventory counts reflect current school totals; menus,
            waste &amp; POs reflect the selected window.
          </Text>
        </View>
      ) : null}

      {breakdown.length > 0 ? (
        <View style={styles.totalsCard}>
          <View style={styles.totalsTop}>
            <Text style={styles.totalsTitle}>
              Window Totals ({breakdown.length}{' '}
              {breakdown.length === 1 ? 'record' : 'records'})
            </Text>
            <View
              style={[
                styles.badge,
                {
                  backgroundColor: totalWastePal.bg,
                  borderColor: totalWastePal.border,
                },
              ]}
            >
              <Text style={[styles.badgeText, { color: totalWastePal.color }]}>
                {periodTotals.wasteRate}% waste
              </Text>
            </View>
          </View>
          <View style={styles.barTrack}>
            <View
              style={[
                styles.barFill,
                {
                  width: `${Math.min(100, Math.max(0, periodTotals.wasteRate))}%`,
                  backgroundColor: totalWastePal.color,
                },
              ]}
            />
          </View>
          <View style={styles.totalsMetrics}>
            <Text style={styles.totalsMetricText}>
              {periodTotals.menusCount} menus \u00B7{' '}
              {periodTotals.servingsPlanned.toLocaleString('en-IN')} servings
            </Text>
            <Text style={styles.totalsMetricBold}>
              PO: {formatInr(periodTotals.poSpend)}
            </Text>
          </View>
          <View style={styles.totalsMetrics}>
            <Text style={styles.totalsMetricText}>
              Wasted: {periodTotals.wastedQty} / {periodTotals.preparedQty}
            </Text>
            <Text style={[styles.totalsMetricText, { color: Theme.danger }]}>
              Loss: {formatInr(periodTotals.wasteCost)}
            </Text>
          </View>
        </View>
      ) : null}

      <Text style={styles.sectionLabel}>
        {period.toUpperCase()} BREAKDOWN ({breakdown.length})
      </Text>
    </View>
  );

  const renderRow = ({ item }: { item: ReportBreakdownRow }) => {
    const pal = wasteBadgePalette(item.wasteRate);
    return (
      <View style={styles.rowCard}>
        <View style={styles.rowTop}>
          <Text style={styles.periodKeyText}>{item.periodKey}</Text>
          <View
            style={[
              styles.badge,
              { backgroundColor: pal.bg, borderColor: pal.border },
            ]}
          >
            <Text style={[styles.badgeText, { color: pal.color }]}>
              {item.wasteRate}% waste
            </Text>
          </View>
        </View>

        <View style={styles.metricsGrid}>
          <View style={styles.metricCell}>
            <Text style={styles.metricLabel}>Menus</Text>
            <Text style={styles.metricVal}>{item.menusCount}</Text>
          </View>
          <View style={styles.metricCell}>
            <Text style={styles.metricLabel}>Servings</Text>
            <Text style={styles.metricVal}>
              {item.servingsPlanned.toLocaleString('en-IN')}
            </Text>
          </View>
          <View style={styles.metricCell}>
            <Text style={styles.metricLabel}>Prepared / Wasted</Text>
            <Text style={styles.metricVal}>
              {item.preparedQty} /{' '}
              <Text style={{ color: item.wastedQty > 0 ? Theme.danger : Theme.text }}>
                {item.wastedQty}
              </Text>
            </Text>
          </View>
          <View style={styles.metricCell}>
            <Text style={styles.metricLabel}>Waste Loss</Text>
            <Text style={styles.metricVal}>{formatInr(item.wasteCost)}</Text>
          </View>
        </View>

        <View style={styles.rowFooter}>
          <Text style={styles.footerText}>
            Purchase Orders: <Text style={styles.boldText}>{item.poCount}</Text>
          </Text>
          <Text style={styles.poSpendText}>{formatInr(item.poSpend)}</Text>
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
          <Text style={styles.loaderText}>Generating report summary...</Text>
        </View>
      ) : (
        <FlatList
          data={breakdown}
          keyExtractor={(item) => item.periodKey}
          renderItem={renderRow}
          ListHeaderComponent={listHeader}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void loadReport(true)}
              tintColor={Theme.mint}
              colors={[Theme.mint]}
              progressBackgroundColor={Theme.surface}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <BarChart3 size={24} color={Theme.textMuted} />
              <Text style={styles.emptyTitle}>No records in this window</Text>
              <Text style={styles.emptyBody}>
                No menus, food waste logs, or purchase orders were recorded for{' '}
                {periodLabel}.
              </Text>
            </View>
          }
        />
      )}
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
    gap: 10,
  },
  loaderText: {
    color: Theme.textSecondary,
    fontSize: 13,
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
    fontSize: 17,
    fontWeight: '800',
  },
  restrictedBody: {
    color: Theme.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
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
  controlCard: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    padding: 13,
    gap: 11,
  },
  controlTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleCol: {
    flex: 1,
    gap: 2,
  },
  periodHeading: {
    color: Theme.text,
    fontSize: 15,
    fontWeight: '800',
  },
  periodSub: {
    color: Theme.textMuted,
    fontSize: 11.5,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Theme.border,
    backgroundColor: Theme.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentedBar: {
    flexDirection: 'row',
    backgroundColor: Theme.background,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    padding: 3,
    gap: 3,
  },
  segBtn: {
    flex: 1,
    height: 32,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segBtnActive: {
    backgroundColor: Theme.mintMuted,
    borderWidth: 1,
    borderColor: Theme.mintBorder,
  },
  segLabel: {
    color: Theme.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  segLabelActive: {
    color: Theme.mint,
    fontWeight: '700',
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  filterLabel: {
    color: Theme.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  yearChips: {
    flexDirection: 'row',
    gap: 6,
  },
  monthsRow: {
    gap: 6,
    paddingRight: 6,
  },
  chip: {
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Theme.border,
    backgroundColor: Theme.background,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  chipActive: {
    backgroundColor: Theme.mintMuted,
    borderColor: Theme.mintBorder,
  },
  chipText: {
    color: Theme.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
  },
  chipTextActive: {
    color: Theme.mint,
    fontWeight: '700',
  },
  exportRow: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 2,
  },
  exportBtnSecondary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 36,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Theme.border,
    backgroundColor: Theme.background,
  },
  exportBtnSecondaryText: {
    color: Theme.text,
    fontSize: 12,
    fontWeight: '700',
  },
  exportBtnPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 36,
    borderRadius: Radius.md,
    backgroundColor: Theme.mint,
  },
  exportBtnPrimaryText: {
    color: Theme.onMint,
    fontSize: 12,
    fontWeight: '800',
  },
  disabled: {
    opacity: 0.45,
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
  errorText: {
    flex: 1,
    color: Theme.danger,
    fontSize: 12,
  },
  retryLink: {
    color: Theme.text,
    fontSize: 12,
    fontWeight: '700',
  },
  sectionBlock: {
    gap: 8,
  },
  sectionLabel: {
    color: Theme.textMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginLeft: 2,
  },
  kpiPair: {
    flexDirection: 'row',
    gap: 8,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    padding: 11,
    gap: 4,
  },
  kpiTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  kpiLabel: {
    color: Theme.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  kpiVal: {
    color: Theme.text,
    fontSize: 20,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  kpiSub: {
    color: Theme.textSecondary,
    fontSize: 10.5,
  },
  spendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  spendLeft: {
    flex: 1,
    gap: 2,
  },
  spendIconBox: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    backgroundColor: Theme.background,
    borderWidth: 1,
    borderColor: Theme.skyBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scopeHint: {
    color: Theme.textMuted,
    fontSize: 11,
    lineHeight: 15,
    marginLeft: 2,
  },
  totalsCard: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    padding: 13,
    gap: 8,
  },
  totalsTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  totalsTitle: {
    color: Theme.text,
    fontSize: 13,
    fontWeight: '700',
  },
  barTrack: {
    height: 6,
    borderRadius: Radius.pill,
    backgroundColor: Theme.background,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: Radius.pill,
  },
  totalsMetrics: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  totalsMetricText: {
    color: Theme.textSecondary,
    fontSize: 11.5,
  },
  totalsMetricBold: {
    color: Theme.mint,
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  badge: {
    borderWidth: 1,
    borderRadius: Radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  rowCard: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    padding: 13,
    gap: 9,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  periodKeyText: {
    color: Theme.text,
    fontSize: 14.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metricCell: {
    width: '48%',
    backgroundColor: Theme.background,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 9,
    paddingVertical: 6,
    gap: 1,
  },
  metricLabel: {
    color: Theme.textMuted,
    fontSize: 10,
    fontWeight: '600',
  },
  metricVal: {
    color: Theme.text,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  rowFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: Theme.border,
    paddingTop: 8,
  },
  footerText: {
    color: Theme.textSecondary,
    fontSize: 12,
  },
  boldText: {
    color: Theme.text,
    fontWeight: '700',
  },
  poSpendText: {
    color: Theme.mint,
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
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
});