import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Package,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Radius, Spacing, Theme } from '@/constants/theme';
import { getPredictiveInventory } from '@/features/ai/api';
import type {
  PredictiveInventoryData,
  PredictiveInventoryItem,
  RiskLevel,
} from '@/features/ai/types';
import { AppApiError } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/AuthContext';

const LOOKBACK_OPTIONS = [14, 30, 60] as const;
const COVER_OPTIONS = [7, 14, 21, 30] as const;
const RISK_FILTERS = ['All', 'Critical', 'Low', 'Watch', 'Healthy'] as const;
type RiskFilter = (typeof RISK_FILTERS)[number];

function formatInr(amount: number): string {
  if (!Number.isFinite(amount)) return '\u20B90';
  return `\u20B9${Math.round(amount).toLocaleString('en-IN')}`;
}

function riskPalette(level: RiskLevel) {
  switch (level) {
    case 'Critical':
      return {
        bg: Theme.dangerBg,
        border: Theme.dangerBorder,
        color: Theme.danger,
      };
    case 'Low':
      return {
        bg: Theme.warningBg,
        border: Theme.warningBorder,
        color: Theme.warning,
      };
    case 'Watch':
      return {
        bg: Theme.skyBg,
        border: Theme.skyBorder,
        color: Theme.sky,
      };
    case 'Healthy':
      return {
        bg: Theme.mintMuted,
        border: Theme.mintBorder,
        color: Theme.mint,
      };
  }
}

export function PredictiveInventoryTab() {
  const { user } = useAuth();
  const role = user?.role ?? '';
  const canView =
    role === 'Super Admin' ||
    role === 'Administrator' ||
    role === 'Inventory Manager' ||
    role === 'Kitchen Staff';

  const [lookbackDays, setLookbackDays] =
    useState<(typeof LOOKBACK_OPTIONS)[number]>(30);
  const [targetCoverDays, setTargetCoverDays] =
    useState<(typeof COVER_OPTIONS)[number]>(14);
  const [riskFilter, setRiskFilter] = useState<RiskFilter>('All');

  const [data, setData] = useState<PredictiveInventoryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const loadForecast = useCallback(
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
        const res = await getPredictiveInventory({
          lookbackDays,
          targetCoverDays,
        });
        setData(res.data ?? null);
      } catch (err) {
        setError(
          err instanceof AppApiError
            ? err.message
            : 'Could not load stock forecast.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [canView, lookbackDays, targetCoverDays]
  );

  useEffect(() => {
    void loadForecast(false);
  }, [loadForecast]);

  const items = useMemo(() => data?.items ?? [], [data]);
  const summary = data?.summary;

  const filteredItems = useMemo(() => {
    if (riskFilter === 'All') return items;
    return items.filter((item) => item.riskLevel === riskFilter);
  }, [items, riskFilter]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  if (!canView) {
    return (
      <View style={styles.restrictedWrap}>
        <View style={styles.restrictedCard}>
          <ShieldAlert size={28} color={Theme.warning} />
          <Text style={styles.restrictedTitle}>Access Restricted</Text>
          <Text style={styles.restrictedBody}>
            Predictive stock forecasts are available to Administrators,
            Inventory Managers, and Kitchen Staff.
          </Text>
        </View>
      </View>
    );
  }

  const listHeader = (
    <View style={styles.headerBlock}>
      <View style={styles.controlCard}>
        <View style={styles.controlTop}>
          <Text style={styles.controlTitle}>Burn-Rate Parameters</Text>
          <Pressable
            onPress={() => void loadForecast(true)}
            style={styles.iconBtn}
            accessibilityLabel="Refresh forecast"
          >
            <RefreshCw size={15} color={Theme.textSecondary} />
          </Pressable>
        </View>

        <View style={styles.paramRow}>
          <Text style={styles.paramLabel}>Lookback</Text>
          <View style={styles.paramChips}>
            {LOOKBACK_OPTIONS.map((d) => {
              const active = lookbackDays === d;
              return (
                <Pressable
                  key={d}
                  onPress={() => setLookbackDays(d)}
                  style={[styles.paramChip, active && styles.paramChipActive]}
                >
                  <Text
                    style={[
                      styles.paramChipText,
                      active && styles.paramChipTextActive,
                    ]}
                  >
                    {d}d
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.paramRow}>
          <Text style={styles.paramLabel}>Target Cover</Text>
          <View style={styles.paramChips}>
            {COVER_OPTIONS.map((d) => {
              const active = targetCoverDays === d;
              return (
                <Pressable
                  key={d}
                  onPress={() => setTargetCoverDays(d)}
                  style={[styles.paramChip, active && styles.paramChipActive]}
                >
                  <Text
                    style={[
                      styles.paramChipText,
                      active && styles.paramChipTextActive,
                    ]}
                  >
                    {d}d
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      {error ? (
        <View style={styles.errorBanner}>
          <AlertCircle size={15} color={Theme.danger} />
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={() => void loadForecast(true)} hitSlop={8}>
            <Text style={styles.retryLink}>Retry</Text>
          </Pressable>
        </View>
      ) : null}

      {summary ? (
        <View style={styles.kpiGrid}>
          <View style={styles.kpiPair}>
            <View
              style={[
                styles.kpiTile,
                {
                  backgroundColor: Theme.dangerBg,
                  borderColor: Theme.dangerBorder,
                },
              ]}
            >
              <Text style={styles.kpiLabel}>Critical Stock</Text>
              <Text style={[styles.kpiValue, { color: Theme.danger }]}>
                {summary.criticalCount}
              </Text>
              <Text style={styles.kpiSub}>
                {summary.lowCount} low \u00B7 {summary.watchCount} watch
              </Text>
            </View>
            <View style={styles.kpiTile}>
              <Text style={styles.kpiLabel}>Needs Reorder</Text>
              <Text style={[styles.kpiValue, { color: Theme.text }]}>
                {summary.reorderItemCount}
              </Text>
              <Text style={styles.kpiSub}>
                of {summary.totalIngredients} active items
              </Text>
            </View>
          </View>

          <View style={styles.kpiPair}>
            <View
              style={[
                styles.kpiTile,
                { backgroundColor: Theme.skyBg, borderColor: Theme.skyBorder },
              ]}
            >
              <Text style={styles.kpiLabel}>Est. Reorder Cost</Text>
              <Text style={[styles.kpiValue, { color: Theme.sky }]}>
                {formatInr(summary.totalEstimatedReorderCost)}
              </Text>
              <Text style={styles.kpiSub}>at best vendor quote</Text>
            </View>
            <View
              style={[
                styles.kpiTile,
                {
                  backgroundColor: Theme.mintMuted,
                  borderColor: Theme.mintBorder,
                },
              ]}
            >
              <Text style={styles.kpiLabel}>Vendor Savings</Text>
              <Text style={[styles.kpiValue, { color: Theme.mint }]}>
                {formatInr(summary.potentialSavings)}
              </Text>
              <Text style={styles.kpiSub}>vs. highest quote</Text>
            </View>
          </View>
        </View>
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsRow}
      >
        {RISK_FILTERS.map((rf) => {
          const active = riskFilter === rf;
          const count =
            rf === 'All'
              ? items.length
              : rf === 'Critical'
                ? summary?.criticalCount ?? 0
                : rf === 'Low'
                  ? summary?.lowCount ?? 0
                  : rf === 'Watch'
                    ? summary?.watchCount ?? 0
                    : summary?.healthyCount ?? 0;
          return (
            <Pressable
              key={rf}
              onPress={() => setRiskFilter(rf)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {rf} ({count})
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Text style={styles.sectionLabel}>
        INGREDIENTS ({filteredItems.length})
      </Text>
    </View>
  );

  const renderItem = ({ item }: { item: PredictiveInventoryItem }) => {
    const pal = riskPalette(item.riskLevel);
    const expanded = Boolean(expandedIds[item.ingredientId]);
    const hasQuotes = item.vendorQuotes.length > 0;

    return (
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <View style={styles.titleWrap}>
            <Text style={styles.itemName} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={styles.itemCategory}>{item.category}</Text>
          </View>
          <View
            style={[
              styles.badge,
              { backgroundColor: pal.bg, borderColor: pal.border },
            ]}
          >
            <Text style={[styles.badgeText, { color: pal.color }]}>
              {item.riskLevel}
            </Text>
          </View>
        </View>

        <View style={styles.metricsGrid}>
          <View style={styles.metricCell}>
            <Text style={styles.metricLabel}>On Hand</Text>
            <Text style={styles.metricVal}>
              {item.onHand} {item.unit}
            </Text>
          </View>
          <View style={styles.metricCell}>
            <Text style={styles.metricLabel}>Open PO</Text>
            <Text style={styles.metricVal}>
              {item.incomingQty} {item.unit}
            </Text>
          </View>
          <View style={styles.metricCell}>
            <Text style={styles.metricLabel}>Burn / Day</Text>
            <Text style={styles.metricVal}>
              {item.avgDailyUsage} {item.unit}
            </Text>
          </View>
          <View style={styles.metricCell}>
            <Text style={styles.metricLabel}>Runway</Text>
            <Text style={[styles.metricVal, { color: pal.color }]}>
              {item.daysRemaining !== null ? `${item.daysRemaining}d` : 'N/A'}
            </Text>
          </View>
        </View>

        {item.suggestedOrderQty > 0 ? (
          <View style={styles.orderStrip}>
            <Text style={styles.orderStripText}>
              Suggested Order:{' '}
              <Text style={styles.orderStripBold}>
                {item.suggestedOrderQty} {item.unit}
              </Text>
            </Text>
            {item.estimatedOrderCost > 0 ? (
              <Text style={styles.orderCostText}>
                Est. {formatInr(item.estimatedOrderCost)}
              </Text>
            ) : null}
          </View>
        ) : null}

        {item.bestVendor ? (
          <View style={styles.vendorLine}>
            <Text style={styles.vendorText} numberOfLines={1}>
              Best: <Text style={styles.boldText}>{item.bestVendor.vendorName}</Text>{' '}
              \u00B7 {formatInr(item.bestVendor.price)}/{item.bestVendor.unit}
            </Text>
            {item.potentialSavings > 0 ? (
              <View style={styles.savingsTag}>
                <Text style={styles.savingsTagText}>
                  Save {formatInr(item.potentialSavings)}
                </Text>
              </View>
            ) : null}
          </View>
        ) : item.preferredVendor ? (
          <Text style={styles.vendorText}>
            Preferred vendor: {item.preferredVendor} (no price quote saved)
          </Text>
        ) : null}

        {hasQuotes && item.vendorQuotes.length > 1 ? (
          <View>
            <Pressable
              onPress={() => toggleExpand(item.ingredientId)}
              style={styles.expandToggle}
            >
              <Text style={styles.expandText}>
                {expanded ? 'Hide' : 'Compare'} {item.vendorQuotes.length} vendor quotes
              </Text>
              {expanded ? (
                <ChevronUp size={14} color={Theme.textSecondary} />
              ) : (
                <ChevronDown size={14} color={Theme.textSecondary} />
              )}
            </Pressable>

            {expanded ? (
              <View style={styles.quotesBox}>
                {item.vendorQuotes.map((q, idx) => (
                  <View
                    key={`${q.vendorId}-${idx}`}
                    style={[styles.quoteRow, idx > 0 && styles.quoteRowBorder]}
                  >
                    <Text style={styles.quoteVendor} numberOfLines={1}>
                      {idx === 0 ? '\u2605 ' : ''}
                      {q.vendorName}
                    </Text>
                    <Text style={styles.quotePrice}>
                      {formatInr(q.price)}/{q.unit}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  };

  if (loading && !refreshing) {
    return (
      <View style={styles.centerLoader}>
        <ActivityIndicator size="large" color={Theme.mint} />
        <Text style={styles.loaderText}>Calculating burn rates &amp; quotes...</Text>
      </View>
    );
  }

  return (
    <FlatList
      data={filteredItems}
      keyExtractor={(item) => item.ingredientId}
      renderItem={renderItem}
      ListHeaderComponent={listHeader}
      contentContainerStyle={styles.listContent}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void loadForecast(true)}
          tintColor={Theme.mint}
          colors={[Theme.mint]}
          progressBackgroundColor={Theme.surface}
        />
      }
      ListEmptyComponent={
        <View style={styles.emptyCard}>
          <Package size={24} color={Theme.textMuted} />
          <Text style={styles.emptyTitle}>No ingredients in this risk tier</Text>
          <Text style={styles.emptyBody}>
            Try switching to All or adjusting the lookback/cover window.
          </Text>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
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
    gap: 11,
    marginBottom: 4,
  },
  controlCard: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    padding: 13,
    gap: 10,
  },
  controlTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  controlTitle: {
    color: Theme.text,
    fontSize: 14,
    fontWeight: '700',
  },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Theme.border,
    backgroundColor: Theme.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paramRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  paramLabel: {
    color: Theme.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  paramChips: {
    flexDirection: 'row',
    gap: 6,
  },
  paramChip: {
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Theme.border,
    backgroundColor: Theme.background,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  paramChipActive: {
    backgroundColor: Theme.mintMuted,
    borderColor: Theme.mintBorder,
  },
  paramChipText: {
    color: Theme.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
  },
  paramChipTextActive: {
    color: Theme.mint,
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
  kpiGrid: {
    gap: 8,
  },
  kpiPair: {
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
    fontSize: 19,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  kpiSub: {
    color: Theme.textMuted,
    fontSize: 10,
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
    marginLeft: 2,
  },
  card: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    padding: 13,
    gap: 10,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleWrap: {
    flex: 1,
    minWidth: 0,
  },
  itemName: {
    color: Theme.text,
    fontSize: 14.5,
    fontWeight: '700',
  },
  itemCategory: {
    color: Theme.textMuted,
    fontSize: 11,
    marginTop: 1,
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
  orderStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: Theme.skyBg,
    borderWidth: 1,
    borderColor: Theme.skyBorder,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  orderStripText: {
    color: Theme.sky,
    fontSize: 12,
  },
  orderStripBold: {
    fontWeight: '800',
  },
  orderCostText: {
    color: Theme.sky,
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  vendorLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  vendorText: {
    flex: 1,
    color: Theme.textSecondary,
    fontSize: 11.5,
  },
  boldText: {
    color: Theme.text,
    fontWeight: '700',
  },
  savingsTag: {
    backgroundColor: Theme.mintMuted,
    borderWidth: 1,
    borderColor: Theme.mintBorder,
    borderRadius: Radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  savingsTagText: {
    color: Theme.mint,
    fontSize: 10,
    fontWeight: '700',
  },
  expandToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: Theme.border,
    paddingTop: 8,
  },
  expandText: {
    color: Theme.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
  },
  quotesBox: {
    marginTop: 7,
    backgroundColor: Theme.background,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.sm,
    overflow: 'hidden',
  },
  quoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 8,
  },
  quoteRowBorder: {
    borderTopWidth: 1,
    borderTopColor: Theme.border,
  },
  quoteVendor: {
    flex: 1,
    color: Theme.text,
    fontSize: 12,
  },
  quotePrice: {
    color: Theme.mint,
    fontSize: 12,
    fontWeight: '700',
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