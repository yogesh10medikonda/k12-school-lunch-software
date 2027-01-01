import {
  AlertCircle,
  Check,
  CheckCircle2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  TrendingDown,
  X,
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
import {
  generateWastePlan,
  listRecommendations,
  updateRecommendationStatus,
} from '@/features/ai/api';
import type {
  Recommendation,
  RecommendationActionType,
  RecommendationStatus,
} from '@/features/ai/types';
import { AppApiError } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/AuthContext';
import { formatDisplayDate } from '@/lib/date';

const FILTER_TABS = ['All', 'Pending', 'Approved', 'Dismissed'] as const;
type FilterTab = (typeof FILTER_TABS)[number];

const WINDOW_OPTIONS = [3, 7, 14] as const;

const ACTION_LABELS: Record<RecommendationActionType, string> = {
  USE_IN_MENU: 'Use in Menu',
  EXTRA_DISH: 'Extra Dish',
  INGREDIENT_REPLACEMENT: 'Replace Ingredient',
  PAUSE_PURCHASE: 'Pause Purchase',
};

function formatInr(amount: number): string {
  if (!Number.isFinite(amount)) return '\u20B90';
  return `\u20B9${Math.round(amount).toLocaleString('en-IN')}`;
}

function formatDaysLeft(daysLeft: number): string {
  if (!Number.isFinite(daysLeft)) return 'Expiry N/A';
  if (daysLeft < 0) return `Expired ${Math.abs(daysLeft)}d ago`;
  if (daysLeft === 0) return 'Expires today';
  return `${daysLeft}d left`;
}

function urgencyStyle(daysLeft: number) {
  if (!Number.isFinite(daysLeft)) {
    return {
      bg: Theme.neutralBg,
      border: Theme.neutralBorder,
      color: Theme.textSecondary,
    };
  }
  if (daysLeft <= 2) {
    return {
      bg: Theme.dangerBg,
      border: Theme.dangerBorder,
      color: Theme.danger,
    };
  }
  if (daysLeft <= 5) {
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

function statusPillStyle(status: RecommendationStatus) {
  if (status === 'Approved') {
    return {
      bg: Theme.mintMuted,
      border: Theme.mintBorder,
      color: Theme.mint,
    };
  }
  if (status === 'Dismissed') {
    return {
      bg: Theme.neutralBg,
      border: Theme.neutralBorder,
      color: Theme.textMuted,
    };
  }
  return {
    bg: Theme.warningBg,
    border: Theme.warningBorder,
    color: Theme.warning,
  };
}

export function WastePreventionTab() {
  const { user } = useAuth();
  const role = user?.role ?? '';
  const canGenerate =
    role === 'Super Admin' || role === 'Administrator' || role === 'Kitchen Staff';
  const canReview =
    role === 'Super Admin' ||
    role === 'Administrator' ||
    role === 'Inventory Manager' ||
    role === 'Kitchen Staff';

  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [filter, setFilter] = useState<FilterTab>('All');
  const [windowDays, setWindowDays] = useState<(typeof WINDOW_OPTIONS)[number]>(7);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [updating, setUpdating] = useState<{
    id: string;
    status: RecommendationStatus;
  } | null>(null);

  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const loadRecommendations = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setLoadError(null);

    try {
      const res = await listRecommendations();
      setRecommendations(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setLoadError(
        err instanceof AppApiError
          ? err.message
          : 'Could not load AI waste prevention plans.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadRecommendations(false);
  }, [loadRecommendations]);

  const handleGenerate = async () => {
    if (generating) return;
    setGenerating(true);
    setActionError(null);
    setStatusMessage(null);
    try {
      const res = await generateWastePlan(windowDays);
      const generated = Array.isArray(res.data?.recommendations)
        ? res.data.recommendations
        : [];
      if (generated.length > 0) {
        setRecommendations((prev) => {
          const seen = new Set(prev.map((r) => r._id));
          return [...generated.filter((r) => !seen.has(r._id)), ...prev];
        });
      }
      setFilter('All');
      setStatusMessage(
        res.data?.message ||
          res.message ||
          (generated.length > 0
            ? `Generated ${generated.length} new AI plan(s).`
            : 'No new recommendations needed right now.')
      );
      void loadRecommendations(true);
    } catch (err) {
      setActionError(
        err instanceof AppApiError
          ? err.message
          : 'Failed to generate AI waste prevention plan.'
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleStatusUpdate = async (
    rec: Recommendation,
    status: RecommendationStatus
  ) => {
    if (updating?.id === rec._id) return;
    setUpdating({ id: rec._id, status });
    setActionError(null);
    setStatusMessage(null);
    try {
      await updateRecommendationStatus(rec._id, status);
      setRecommendations((prev) =>
        prev.map((r) => (r._id === rec._id ? { ...r, status } : r))
      );
      setStatusMessage(`Marked "${rec.ingredientName}" plan as ${status}.`);
    } catch (err) {
      setActionError(
        err instanceof AppApiError
          ? err.message
          : 'Could not update recommendation status.'
      );
    } finally {
      setUpdating(null);
    }
  };

  const counts = useMemo(() => {
    const c: Record<FilterTab, number> = {
      All: recommendations.length,
      Pending: 0,
      Approved: 0,
      Dismissed: 0,
    };
    for (const r of recommendations) {
      if (r.status === 'Pending' || r.status === 'Approved' || r.status === 'Dismissed') {
        c[r.status] += 1;
      }
    }
    return c;
  }, [recommendations]);

  const stats = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let totalSavings = 0;
    let approvedSavings = 0;
    for (const r of recommendations) {
      const s = Number(r.estimatedSavingsINR) || 0;
      if (r.status === 'Pending') pending += 1;
      if (r.status === 'Approved') {
        approved += 1;
        approvedSavings += s;
      }
      if (r.status !== 'Dismissed') totalSavings += s;
    }
    return { pending, approved, totalSavings, approvedSavings };
  }, [recommendations]);

  const filteredList = useMemo(() => {
    const base =
      filter === 'All'
        ? recommendations
        : recommendations.filter((r) => r.status === filter);
    return [...base].sort(
      (a, b) =>
        (Number.isFinite(a.daysLeft) ? a.daysLeft : Number.POSITIVE_INFINITY) -
        (Number.isFinite(b.daysLeft) ? b.daysLeft : Number.POSITIVE_INFINITY)
    );
  }, [recommendations, filter]);

  const listHeader = (
    <View style={styles.headerBlock}>
      <View style={styles.controlCard}>
        <View style={styles.controlTop}>
          <View style={styles.controlTitleWrap}>
            <Text style={styles.controlTitle}>Expiry Scan Plan</Text>
            <Text style={styles.controlSub}>
              {canGenerate
                ? 'Generate rescue ideas for expiring kitchen stock (10\u201330s).'
                : 'Administrators and Kitchen Staff can generate new AI plans.'}
            </Text>
          </View>
          <Pressable
            onPress={() => void loadRecommendations(true)}
            disabled={loading || refreshing || generating}
            style={styles.iconBtn}
            accessibilityLabel="Refresh recommendations"
          >
            <RefreshCw size={15} color={Theme.textSecondary} />
          </Pressable>
        </View>

        {canGenerate ? (
          <View style={styles.generateRow}>
            <View style={styles.windowGroup}>
              {WINDOW_OPTIONS.map((d) => {
                const active = windowDays === d;
                return (
                  <Pressable
                    key={d}
                    onPress={() => setWindowDays(d)}
                    disabled={generating}
                    style={[styles.windowChip, active && styles.windowChipActive]}
                  >
                    <Text
                      style={[
                        styles.windowChipText,
                        active && styles.windowChipTextActive,
                      ]}
                    >
                      {d}d
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Pressable
              onPress={() => void handleGenerate()}
              disabled={generating}
              style={[styles.generateBtn, generating && styles.disabled]}
            >
              {generating ? (
                <>
                  <ActivityIndicator size="small" color={Theme.onMint} />
                  <Text style={styles.generateBtnText}>Analyzing...</Text>
                </>
              ) : (
                <>
                  <Sparkles size={14} color={Theme.onMint} />
                  <Text style={styles.generateBtnText}>Generate AI Plan</Text>
                </>
              )}
            </Pressable>
          </View>
        ) : null}
      </View>

      {loadError ? (
        <View style={styles.errorBanner}>
          <AlertCircle size={15} color={Theme.danger} />
          <Text style={styles.errorText}>{loadError}</Text>
          <Pressable onPress={() => void loadRecommendations(true)} hitSlop={8}>
            <Text style={styles.retryLink}>Retry</Text>
          </Pressable>
        </View>
      ) : null}

      {actionError ? (
        <View style={styles.errorBanner}>
          <AlertCircle size={15} color={Theme.danger} />
          <Text style={styles.errorText}>{actionError}</Text>
          <Pressable onPress={() => setActionError(null)} hitSlop={8}>
            <X size={15} color={Theme.danger} />
          </Pressable>
        </View>
      ) : null}

      {statusMessage ? (
        <View style={styles.successBanner}>
          <CheckCircle2 size={15} color={Theme.mint} />
          <Text style={styles.successText}>{statusMessage}</Text>
          <Pressable onPress={() => setStatusMessage(null)} hitSlop={8}>
            <X size={15} color={Theme.mint} />
          </Pressable>
        </View>
      ) : null}

      <View style={styles.kpiRow}>
        <View style={styles.kpiTile}>
          <Text style={styles.kpiLabel}>Pending</Text>
          <Text style={[styles.kpiValue, { color: Theme.warning }]}>
            {stats.pending}
          </Text>
        </View>
        <View
          style={[
            styles.kpiTile,
            { backgroundColor: Theme.mintMuted, borderColor: Theme.mintBorder },
          ]}
        >
          <Text style={styles.kpiLabel}>Approved</Text>
          <Text style={[styles.kpiValue, { color: Theme.mint }]}>
            {stats.approved}
          </Text>
        </View>
        <View style={[styles.kpiTile, { flex: 1.35 }]}>
          <Text style={styles.kpiLabel}>Est. Savings</Text>
          <Text style={[styles.kpiValue, { color: Theme.text }]}>
            {formatInr(stats.totalSavings)}
          </Text>
          {stats.approvedSavings > 0 ? (
            <Text style={styles.kpiSub}>
              {formatInr(stats.approvedSavings)} approved
            </Text>
          ) : null}
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsRow}
      >
        {FILTER_TABS.map((tab) => {
          const active = filter === tab;
          return (
            <Pressable
              key={tab}
              onPress={() => setFilter(tab)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {tab} ({counts[tab]})
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Text style={styles.sectionLabel}>
        RECOMMENDATIONS ({filteredList.length})
      </Text>
    </View>
  );

  const renderCard = ({ item }: { item: Recommendation }) => {
    const urg = urgencyStyle(item.daysLeft);
    const st = statusPillStyle(item.status);
    const busy = updating?.id === item._id;
    const isApproving = busy && updating?.status === 'Approved';
    const isDismissing = busy && updating?.status === 'Dismissed';
    const isReopening = busy && updating?.status === 'Pending';

    return (
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <View style={styles.actionPill}>
            <Text style={styles.actionPillText}>
              {ACTION_LABELS[item.actionType] ?? item.actionType}
            </Text>
          </View>
          <View
            style={[
              styles.badge,
              { backgroundColor: urg.bg, borderColor: urg.border },
            ]}
          >
            <Text style={[styles.badgeText, { color: urg.color }]}>
              {formatDaysLeft(item.daysLeft)}
            </Text>
          </View>
        </View>

        <Text style={styles.cardTitle}>{item.title}</Text>
        <Text style={styles.cardAction}>{item.suggestedAction}</Text>
        <Text style={styles.cardReason}>{item.reason}</Text>

        <View style={styles.metaPillsRow}>
          <View style={styles.neutralMetaPill}>
            <Text style={styles.neutralMetaText}>
              {item.ingredientName}:{' '}
              <Text style={styles.boldText}>
                {Number(item.quantityAtRisk || 0).toLocaleString('en-IN')}{' '}
                {item.unit}
              </Text>
            </Text>
          </View>
          <View style={styles.saveMetaPill}>
            <Text style={styles.saveMetaText}>
              Est. Save: {formatInr(Number(item.estimatedSavingsINR) || 0)}
            </Text>
          </View>
        </View>

        <View style={styles.cardFooter}>
          <View style={styles.footerLeft}>
            <View
              style={[
                styles.badge,
                { backgroundColor: st.bg, borderColor: st.border },
              ]}
            >
              <Text style={[styles.badgeText, { color: st.color }]}>
                {item.status}
              </Text>
            </View>
            {item.createdAt ? (
              <Text style={styles.dateText}>
                {formatDisplayDate(item.createdAt)}
              </Text>
            ) : null}
          </View>

          {canReview && item.status === 'Pending' ? (
            <View style={styles.actionBtns}>
              <Pressable
                onPress={() => void handleStatusUpdate(item, 'Dismissed')}
                disabled={busy}
                style={[styles.dismissBtn, busy && styles.disabled]}
              >
                {isDismissing ? (
                  <ActivityIndicator size="small" color={Theme.textSecondary} />
                ) : (
                  <>
                    <X size={13} color={Theme.textSecondary} />
                    <Text style={styles.dismissBtnText}>Dismiss</Text>
                  </>
                )}
              </Pressable>
              <Pressable
                onPress={() => void handleStatusUpdate(item, 'Approved')}
                disabled={busy}
                style={[styles.approveBtn, busy && styles.disabled]}
              >
                {isApproving ? (
                  <ActivityIndicator size="small" color={Theme.onMint} />
                ) : (
                  <>
                    <Check size={13} color={Theme.onMint} />
                    <Text style={styles.approveBtnText}>Approve</Text>
                  </>
                )}
              </Pressable>
            </View>
          ) : null}

          {canReview && item.status !== 'Pending' ? (
            <Pressable
              onPress={() => void handleStatusUpdate(item, 'Pending')}
              disabled={busy}
              style={[styles.reopenBtn, busy && styles.disabled]}
            >
              {isReopening ? (
                <ActivityIndicator size="small" color={Theme.textSecondary} />
              ) : (
                <>
                  <RotateCcw size={11} color={Theme.textSecondary} />
                  <Text style={styles.reopenBtnText}>Reopen</Text>
                </>
              )}
            </Pressable>
          ) : null}
        </View>
      </View>
    );
  };

  if (loading && !refreshing) {
    return (
      <View style={styles.centerLoader}>
        <ActivityIndicator size="large" color={Theme.mint} />
        <Text style={styles.loaderText}>Loading waste prevention plans...</Text>
      </View>
    );
  }

  return (
    <FlatList
      data={filteredList}
      keyExtractor={(item) => item._id}
      renderItem={renderCard}
      ListHeaderComponent={listHeader}
      contentContainerStyle={styles.listContent}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void loadRecommendations(true)}
          tintColor={Theme.mint}
          colors={[Theme.mint]}
          progressBackgroundColor={Theme.surface}
        />
      }
      ListEmptyComponent={
        <View style={styles.emptyCard}>
          <TrendingDown size={24} color={Theme.textMuted} />
          <Text style={styles.emptyTitle}>
            No {filter === 'All' ? '' : `${filter.toLowerCase()} `}plans yet
          </Text>
          <Text style={styles.emptyBody}>
            {canGenerate
              ? 'Tap Generate AI Plan above to analyze expiring ingredients.'
              : 'No recommendations match this status filter.'}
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
    gap: 11,
  },
  controlTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  controlTitleWrap: {
    flex: 1,
    gap: 2,
  },
  controlTitle: {
    color: Theme.text,
    fontSize: 14,
    fontWeight: '700',
  },
  controlSub: {
    color: Theme.textMuted,
    fontSize: 11.5,
    lineHeight: 16,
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
  generateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  windowGroup: {
    flexDirection: 'row',
    gap: 6,
  },
  windowChip: {
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Theme.border,
    backgroundColor: Theme.background,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  windowChipActive: {
    backgroundColor: Theme.violetBg,
    borderColor: Theme.violetBorder,
  },
  windowChipText: {
    color: Theme.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  windowChipTextActive: {
    color: Theme.violet,
  },
  generateBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 38,
    borderRadius: Radius.md,
    backgroundColor: Theme.mint,
    paddingHorizontal: 12,
  },
  generateBtnText: {
    color: Theme.onMint,
    fontSize: 12.5,
    fontWeight: '800',
  },
  disabled: {
    opacity: 0.55,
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
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Theme.mintMuted,
    borderWidth: 1,
    borderColor: Theme.mintBorder,
    borderRadius: Radius.md,
    padding: 10,
  },
  successText: {
    flex: 1,
    color: Theme.mint,
    fontSize: 12,
    fontWeight: '500',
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
    fontSize: 18,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  kpiSub: {
    color: Theme.mint,
    fontSize: 10,
    fontWeight: '600',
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
    padding: 14,
    gap: 9,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  actionPill: {
    backgroundColor: Theme.violetBg,
    borderWidth: 1,
    borderColor: Theme.violetBorder,
    borderRadius: Radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  actionPillText: {
    color: Theme.violet,
    fontSize: 10.5,
    fontWeight: '700',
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
  cardTitle: {
    color: Theme.text,
    fontSize: 15,
    fontWeight: '700',
  },
  cardAction: {
    color: Theme.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  cardReason: {
    color: Theme.textMuted,
    fontSize: 11.5,
    lineHeight: 16.5,
  },
  metaPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  neutralMetaPill: {
    backgroundColor: Theme.neutralBg,
    borderWidth: 1,
    borderColor: Theme.neutralBorder,
    borderRadius: Radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  neutralMetaText: {
    color: Theme.textSecondary,
    fontSize: 11.5,
  },
  boldText: {
    color: Theme.text,
    fontWeight: '700',
  },
  saveMetaPill: {
    backgroundColor: Theme.mintMuted,
    borderWidth: 1,
    borderColor: Theme.mintBorder,
    borderRadius: Radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  saveMetaText: {
    color: Theme.mint,
    fontSize: 11.5,
    fontWeight: '700',
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: Theme.border,
    paddingTop: 10,
  },
  footerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dateText: {
    color: Theme.textMuted,
    fontSize: 11,
  },
  actionBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  dismissBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Theme.border,
    backgroundColor: Theme.background,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  dismissBtnText: {
    color: Theme.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  approveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: Radius.md,
    backgroundColor: Theme.mint,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  approveBtnText: {
    color: Theme.onMint,
    fontSize: 12,
    fontWeight: '700',
  },
  reopenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Theme.border,
    backgroundColor: Theme.background,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  reopenBtnText: {
    color: Theme.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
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