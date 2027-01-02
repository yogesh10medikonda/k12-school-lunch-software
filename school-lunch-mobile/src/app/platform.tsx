import {
  Activity,
  AlertCircle,
  CheckCircle2,
  MessageSquareText,
  RefreshCw,
  ShieldAlert,
  Star,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AnimatedBarChart,
  AnimatedPressCard,
  AnimatedProgressRow,
  FadeInSection,
  PulseDot,
  SkeletonCard,
  type BarChartDatum,
} from '@/components/nutrikitchen-motion';
import { Radius, Spacing, Theme } from '@/constants/theme';
import {
  getAdminAnalyticsSummary,
  listFeedback,
  updateFeedbackStatus,
} from '@/features/platform/api';
import type {
  AdminAnalyticsSummary,
  FeedbackItem,
  FeedbackStatus,
} from '@/features/platform/types';
import { AppApiError } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/AuthContext';
import { formatDisplayDate } from '@/lib/date';

type PlatformTab = 'analytics' | 'feedback';
type StatusFilter = 'all' | FeedbackStatus;

const WINDOWS = [7, 30, 90] as const;
const STATUS_FILTERS: StatusFilter[] = ['all', 'new', 'reviewed', 'resolved'];
const TRIAGE_STATUSES: FeedbackStatus[] = ['new', 'reviewed', 'resolved'];

function formatEventName(name: string): string {
  return name.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function shortDayLabel(isoDay: string): string {
  const parts = isoDay.split('-');
  if (parts.length === 3) return `${parts[1]}/${parts[2]}`;
  return isoDay;
}

function statusPalette(status: FeedbackStatus) {
  if (status === 'resolved') {
    return {
      bg: Theme.mintMuted,
      border: Theme.mintBorder,
      color: Theme.mint,
    };
  }
  if (status === 'reviewed') {
    return {
      bg: Theme.skyBg,
      border: Theme.skyBorder,
      color: Theme.sky,
    };
  }
  return {
    bg: Theme.warningBg,
    border: Theme.warningBorder,
    color: Theme.warning,
  };
}

export default function PlatformScreen() {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'Super Admin';

  const [activeTab, setActiveTab] = useState<PlatformTab>('analytics');
  const [days, setDays] = useState<number>(30);

  const [summary, setSummary] = useState<AdminAnalyticsSummary | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [analyticsRefreshing, setAnalyticsRefreshing] = useState(false);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<FeedbackItem[]>([]);
  const [feedbackLoaded, setFeedbackLoaded] = useState(false);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [feedbackRefreshing, setFeedbackRefreshing] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadAnalytics = useCallback(
    async (isRefresh = false) => {
      if (!isSuperAdmin) {
        setAnalyticsLoading(false);
        return;
      }
      if (isRefresh) setAnalyticsRefreshing(true);
      else setAnalyticsLoading(true);
      setAnalyticsError(null);
      try {
        const res = await getAdminAnalyticsSummary(days);
        setSummary(res.data ?? null);
      } catch (err) {
        setAnalyticsError(
          err instanceof AppApiError
            ? err.message
            : 'Could not load platform analytics.'
        );
      } finally {
        setAnalyticsLoading(false);
        setAnalyticsRefreshing(false);
      }
    },
    [isSuperAdmin, days]
  );

  const loadFeedback = useCallback(
    async (isRefresh = false) => {
      if (!isSuperAdmin) return;
      if (isRefresh) setFeedbackRefreshing(true);
      else setFeedbackLoading(true);
      setFeedbackError(null);
      try {
        const res = await listFeedback();
        setFeedback(Array.isArray(res.data) ? res.data : []);
        setFeedbackLoaded(true);
      } catch (err) {
        setFeedbackError(
          err instanceof AppApiError
            ? err.message
            : 'Could not load customer feedback.'
        );
      } finally {
        setFeedbackLoading(false);
        setFeedbackRefreshing(false);
      }
    },
    [isSuperAdmin]
  );

  useEffect(() => {
    void loadAnalytics(false);
  }, [loadAnalytics]);

  useEffect(() => {
    if (activeTab === 'feedback' && !feedbackLoaded) {
      void loadFeedback(false);
    }
  }, [activeTab, feedbackLoaded, loadFeedback]);

  const handleTriage = async (item: FeedbackItem, next: FeedbackStatus) => {
    if (item.status === next || busyId) return;
    setBusyId(item._id);
    setFeedbackError(null);
    try {
      const res = await updateFeedbackStatus(item._id, next);
      if (res.data) {
        setFeedback((prev) =>
          prev.map((f) => (f._id === item._id ? res.data : f))
        );
      }
      if (item.status === 'new' && next !== 'new') {
        setSummary((prev) =>
          prev ? { ...prev, openFeedback: Math.max(0, prev.openFeedback - 1) } : prev
        );
      } else if (item.status !== 'new' && next === 'new') {
        setSummary((prev) =>
          prev ? { ...prev, openFeedback: prev.openFeedback + 1 } : prev
        );
      }
    } catch (err) {
      setFeedbackError(
        err instanceof AppApiError
          ? err.message
          : 'Could not update feedback status.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const dailyChartData = useMemo<BarChartDatum[]>(() => {
    const map = new Map<string, { sign_up: number; contact_submit: number }>();
    for (const row of summary?.dailyAcquisition ?? []) {
      const day = row._id.day;
      const cur = map.get(day) ?? { sign_up: 0, contact_submit: 0 };
      if (row._id.eventName === 'sign_up') cur.sign_up += row.count;
      if (row._id.eventName === 'contact_submit') cur.contact_submit += row.count;
      map.set(day, cur);
    }
    return [...map.entries()]
      .sort((a, b) => (a[0] > b[0] ? 1 : -1))
      .map(([day, counts]) => ({
        key: day,
        label: shortDayLabel(day),
        tooltipTitle: day,
        value: counts.sign_up,
        secondaryValue: counts.contact_submit,
        primaryLabel: 'Signups',
        secondaryLabel: 'Contacts',
      }));
  }, [summary?.dailyAcquisition]);

  const sortedEvents = useMemo(
    () => (summary?.totalsByEvent ?? []).slice().sort((a, b) => b.count - a.count),
    [summary?.totalsByEvent]
  );

  const maxEventCount = sortedEvents[0]?.count ?? 0;
  const maxSourceCount = Math.max(
    0,
    ...(summary?.topSources ?? []).map((s) => s.count)
  );

  const filteredFeedback = useMemo(() => {
    if (statusFilter === 'all') return feedback;
    return feedback.filter((f) => f.status === statusFilter);
  }, [feedback, statusFilter]);

  if (!isSuperAdmin) {
    return (
      <SafeAreaView style={styles.safe} edges={['bottom', 'left', 'right']}>
        <View style={styles.hairline} />
        <View style={styles.restrictedWrap}>
          <FadeInSection style={styles.restrictedCard}>
            <ShieldAlert size={28} color={Theme.warning} />
            <Text style={styles.restrictedTitle}>Super Admin Only</Text>
            <Text style={styles.restrictedBody}>
              Platform analytics and customer feedback triage are restricted to
              Super Admin accounts.
            </Text>
          </FadeInSection>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom', 'left', 'right']}>
      <View style={styles.hairline} />

      <View style={styles.tabBarWrap}>
        <View style={styles.tabBar}>
          <Pressable
            onPress={() => setActiveTab('analytics')}
            style={[
              styles.tabBtn,
              activeTab === 'analytics' && styles.tabBtnActive,
            ]}
          >
            <Activity
              size={14}
              color={
                activeTab === 'analytics' ? Theme.violet : Theme.textSecondary
              }
            />
            <Text
              style={[
                styles.tabLabel,
                activeTab === 'analytics' && styles.tabLabelViolet,
              ]}
            >
              Analytics
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setActiveTab('feedback')}
            style={[
              styles.tabBtn,
              activeTab === 'feedback' && styles.tabBtnActive,
            ]}
          >
            <MessageSquareText
              size={14}
              color={activeTab === 'feedback' ? Theme.mint : Theme.textSecondary}
            />
            <Text
              style={[
                styles.tabLabel,
                activeTab === 'feedback' && styles.tabLabelMint,
              ]}
            >
              Feedback{summary && summary.openFeedback > 0 ? ` (${summary.openFeedback})` : ''}
            </Text>
          </Pressable>
        </View>
      </View>

      {activeTab === 'analytics' ? (
        analyticsLoading && !analyticsRefreshing ? (
          <View style={styles.scrollContent}>
            <SkeletonCard height={102} />
            <SkeletonCard height={78} />
            <SkeletonCard height={198} />
            <SkeletonCard height={140} />
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            refreshControl={
              <RefreshControl
                refreshing={analyticsRefreshing}
                onRefresh={() => void loadAnalytics(true)}
                tintColor={Theme.violet}
                colors={[Theme.violet]}
                progressBackgroundColor={Theme.surface}
              />
            }
          >
            <FadeInSection delay={0}>
              <View style={styles.controlCard}>
                <View style={styles.controlTop}>
                  <View style={styles.titleCol}>
                    <View style={styles.headingRow}>
                      <PulseDot color={Theme.mint} size={7} />
                      <Text style={styles.cardHeading}>Acquisition &amp; Events</Text>
                    </View>
                    <Text style={styles.cardSub}>
                      Last {days} days (daily buckets in IST)
                    </Text>
                  </View>
                  <AnimatedPressCard
                    onPress={() => void loadAnalytics(true)}
                    style={styles.iconBtn}
                    scaleTo={0.9}
                    accessibilityLabel="Refresh analytics"
                  >
                    <RefreshCw size={14} color={Theme.textSecondary} />
                  </AnimatedPressCard>
                </View>

                <View style={styles.chipsRow}>
                  {WINDOWS.map((w) => {
                    const active = days === w;
                    return (
                      <Pressable
                        key={w}
                        onPress={() => setDays(w)}
                        style={[styles.chip, active && styles.chipVioletActive]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            active && styles.chipVioletText,
                          ]}
                        >
                          {w}d
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </FadeInSection>

            {analyticsError ? (
              <View style={styles.errorBanner}>
                <AlertCircle size={15} color={Theme.danger} />
                <Text style={styles.errorText}>{analyticsError}</Text>
                <Pressable onPress={() => void loadAnalytics(true)} hitSlop={8}>
                  <Text style={styles.retryLink}>Retry</Text>
                </Pressable>
              </View>
            ) : null}

            {summary ? (
              <>
                <FadeInSection delay={60}>
                  <AnimatedPressCard
                    onPress={() => setActiveTab('feedback')}
                    style={styles.openCard}
                  >
                    <View style={styles.openLeft}>
                      <Text style={styles.kpiLabel}>Open Feedback</Text>
                      <Text style={[styles.kpiVal, { color: Theme.warning }]}>
                        {summary.openFeedback}
                      </Text>
                    </View>
                    <View style={styles.triageJumpBtn}>
                      <Text style={styles.triageJumpText}>Triage Queue</Text>
                    </View>
                  </AnimatedPressCard>
                </FadeInSection>

                <FadeInSection delay={120}>
                  <Text style={[styles.sectionLabel, styles.sectionGap]}>
                    DAILY ACQUISITION (IST)
                  </Text>
                  <AnimatedBarChart
                    data={dailyChartData}
                    primaryColor={Theme.mint}
                    secondaryColor={Theme.sky}
                    primaryLegend="Signups"
                    secondaryLegend="Contacts"
                    emptyText="No daily signups or contact submissions in this window."
                  />
                </FadeInSection>

                <FadeInSection delay={180}>
                  <Text style={[styles.sectionLabel, styles.sectionGap]}>
                    TOTALS BY EVENT
                  </Text>
                  <View style={styles.card}>
                    {sortedEvents.length === 0 ? (
                      <Text style={styles.emptyInline}>
                        No events recorded in this window.
                      </Text>
                    ) : (
                      sortedEvents.map((ev, idx) => (
                        <AnimatedProgressRow
                          key={ev._id}
                          label={formatEventName(ev._id)}
                          value={ev.count}
                          maxValue={maxEventCount}
                          color={idx === 0 ? Theme.mint : Theme.violet}
                          delay={idx * 45}
                          borderTop={idx > 0}
                        />
                      ))
                    )}
                  </View>
                </FadeInSection>

                <FadeInSection delay={240}>
                  <Text style={[styles.sectionLabel, styles.sectionGap]}>
                    TOP SIGNUP SOURCES
                  </Text>
                  <View style={styles.card}>
                    {summary.topSources.length === 0 ? (
                      <Text style={styles.emptyInline}>
                        No signups recorded in this window.
                      </Text>
                    ) : (
                      summary.topSources.map((src, idx) => (
                        <AnimatedProgressRow
                          key={src._id ?? 'direct'}
                          label={src._id || 'direct'}
                          value={src.count}
                          maxValue={maxSourceCount}
                          color={Theme.sky}
                          delay={idx * 45}
                          borderTop={idx > 0}
                        />
                      ))
                    )}
                  </View>
                </FadeInSection>
              </>
            ) : null}
          </ScrollView>
        )
      ) : feedbackLoading && !feedbackRefreshing ? (
        <View style={styles.scrollContent}>
          <SkeletonCard height={100} />
          <SkeletonCard height={126} />
          <SkeletonCard height={126} />
        </View>
      ) : (
        <FlatList
          data={filteredFeedback}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={feedbackRefreshing}
              onRefresh={() => void loadFeedback(true)}
              tintColor={Theme.mint}
              colors={[Theme.mint]}
              progressBackgroundColor={Theme.surface}
            />
          }
          ListHeaderComponent={
            <View style={styles.headerBlock}>
              <View style={styles.controlCard}>
                <View style={styles.controlTop}>
                  <View style={styles.titleCol}>
                    <Text style={styles.cardHeading}>Customer Feedback</Text>
                    <Text style={styles.cardSub}>
                      {feedback.length} total items (latest 100)
                    </Text>
                  </View>
                  <AnimatedPressCard
                    onPress={() => void loadFeedback(true)}
                    style={styles.iconBtn}
                    scaleTo={0.9}
                    accessibilityLabel="Refresh feedback"
                  >
                    <RefreshCw size={14} color={Theme.textSecondary} />
                  </AnimatedPressCard>
                </View>

                <View style={styles.chipsRow}>
                  {STATUS_FILTERS.map((f) => {
                    const active = statusFilter === f;
                    return (
                      <Pressable
                        key={f}
                        onPress={() => setStatusFilter(f)}
                        style={[styles.chip, active && styles.chipMintActive]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            active && styles.chipMintText,
                          ]}
                        >
                          {f.charAt(0).toUpperCase() + f.slice(1)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {feedbackError ? (
                <View style={styles.errorBanner}>
                  <AlertCircle size={15} color={Theme.danger} />
                  <Text style={styles.errorText}>{feedbackError}</Text>
                </View>
              ) : null}
            </View>
          }
          renderItem={({ item, index }) => {
            const pal = statusPalette(item.status);
            const isBusy = busyId === item._id;
            return (
              <FadeInSection delay={Math.min(index * 40, 240)}>
                <View style={styles.fbCard}>
                  <View style={styles.fbTop}>
                    <View style={styles.fbBadges}>
                      <View style={styles.catPill}>
                        <Text style={styles.catPillText}>
                          {item.category.toUpperCase()}
                        </Text>
                      </View>
                      <View style={styles.ratingPill}>
                        <Star size={11} color={Theme.warning} fill={Theme.warning} />
                        <Text style={styles.ratingText}>{item.rating}/5</Text>
                      </View>
                    </View>
                    <View
                      style={[
                        styles.statusPill,
                        { backgroundColor: pal.bg, borderColor: pal.border },
                      ]}
                    >
                      <Text style={[styles.statusPillText, { color: pal.color }]}>
                        {item.status}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.fbMessage}>{item.message}</Text>

                  <Text style={styles.fbMeta}>
                    {[
                      item.role || 'User',
                      item.pagePath || '',
                      formatDisplayDate(item.createdAt),
                    ]
                      .filter(Boolean)
                      .join(' \u00B7 ')}
                  </Text>

                  <View style={styles.triageRow}>
                    {TRIAGE_STATUSES.map((st) => {
                      const selected = item.status === st;
                      return (
                        <Pressable
                          key={st}
                          disabled={selected || isBusy}
                          onPress={() => void handleTriage(item, st)}
                          style={[
                            styles.triageBtn,
                            selected && styles.triageBtnSelected,
                            isBusy && !selected && styles.disabled,
                          ]}
                        >
                          {selected ? (
                            <CheckCircle2 size={11} color={Theme.mint} />
                          ) : null}
                          <Text
                            style={[
                              styles.triageBtnText,
                              selected && styles.triageBtnTextSelected,
                            ]}
                          >
                            {st.charAt(0).toUpperCase() + st.slice(1)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </FadeInSection>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <MessageSquareText size={24} color={Theme.textMuted} />
              <Text style={styles.emptyTitle}>No feedback items</Text>
              <Text style={styles.emptyBody}>
                No customer feedback matches the selected status filter.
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
  tabBarWrap: {
    backgroundColor: Theme.surface,
    borderBottomWidth: 1,
    borderBottomColor: Theme.border,
    paddingHorizontal: Spacing.three,
    paddingVertical: 9,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: Theme.background,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    padding: 3,
    gap: 3,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 34,
    borderRadius: Radius.sm,
  },
  tabBtnActive: {
    backgroundColor: Theme.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.border,
  },
  tabLabel: {
    color: Theme.textSecondary,
    fontSize: 12.5,
    fontWeight: '600',
  },
  tabLabelViolet: {
    color: Theme.violet,
    fontWeight: '700',
  },
  tabLabelMint: {
    color: Theme.mint,
    fontWeight: '700',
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
  scrollContent: {
    padding: Spacing.three,
    paddingBottom: Spacing.five,
    gap: 11,
  },
  listContent: {
    padding: Spacing.three,
    paddingBottom: Spacing.five,
    gap: 10,
  },
  headerBlock: {
    gap: 10,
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
    gap: 10,
  },
  titleCol: {
    flex: 1,
    gap: 2,
  },
  headingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardHeading: {
    color: Theme.text,
    fontSize: 15,
    fontWeight: '800',
  },
  cardSub: {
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
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Theme.border,
    backgroundColor: Theme.background,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  chipVioletActive: {
    backgroundColor: Theme.violetBg,
    borderColor: Theme.violetBorder,
  },
  chipMintActive: {
    backgroundColor: Theme.mintMuted,
    borderColor: Theme.mintBorder,
  },
  chipText: {
    color: Theme.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
  },
  chipVioletText: {
    color: Theme.violet,
    fontWeight: '700',
  },
  chipMintText: {
    color: Theme.mint,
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
  openCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Theme.warningBg,
    borderWidth: 1,
    borderColor: Theme.warningBorder,
    borderRadius: Radius.lg,
    padding: 14,
  },
  openLeft: {
    gap: 2,
  },
  kpiLabel: {
    color: Theme.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
  },
  kpiVal: {
    fontSize: 22,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  triageJumpBtn: {
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Theme.warningBorder,
    backgroundColor: Theme.background,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  triageJumpText: {
    color: Theme.warning,
    fontSize: 12,
    fontWeight: '700',
  },
  sectionLabel: {
    color: Theme.textMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginLeft: 2,
    marginTop: 2,
  },
  sectionGap: {
    marginBottom: 7,
  },
  card: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  emptyInline: {
    color: Theme.textMuted,
    fontSize: 12.5,
    padding: 13,
  },
  fbCard: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    padding: 13,
    gap: 8,
  },
  fbTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  fbBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  catPill: {
    backgroundColor: Theme.neutralBg,
    borderWidth: 1,
    borderColor: Theme.neutralBorder,
    borderRadius: Radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  catPillText: {
    color: Theme.textSecondary,
    fontSize: 10,
    fontWeight: '700',
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Theme.warningBg,
    borderWidth: 1,
    borderColor: Theme.warningBorder,
    borderRadius: Radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  ratingText: {
    color: Theme.warning,
    fontSize: 10.5,
    fontWeight: '700',
  },
  statusPill: {
    borderWidth: 1,
    borderRadius: Radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  statusPillText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  fbMessage: {
    color: Theme.text,
    fontSize: 13,
    lineHeight: 18,
  },
  fbMeta: {
    color: Theme.textMuted,
    fontSize: 11,
  },
  triageRow: {
    flexDirection: 'row',
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: Theme.border,
    paddingTop: 9,
  },
  triageBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 30,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Theme.border,
    backgroundColor: Theme.background,
  },
  triageBtnSelected: {
    borderColor: Theme.mintBorder,
    backgroundColor: Theme.mintMuted,
  },
  triageBtnText: {
    color: Theme.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  triageBtnTextSelected: {
    color: Theme.mint,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.45,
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