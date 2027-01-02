import { useRouter, type Href } from 'expo-router';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Package,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Users,
  Utensils,
} from 'lucide-react-native';
import React, { useMemo, useRef, useState } from 'react';
import {
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import {
  AnimatedGridBackground,
  AnimatedPressCard,
  FadeInSection,
  NutriKitchenMark,
  PulseDot,
} from '@/components/nutrikitchen-motion';
import { Fonts, Radius, Spacing, Theme } from '@/constants/theme';

type DemoTab = 'overview' | 'students' | 'inventory' | 'menus' | 'orders' | 'waste';
type DemoRole = 'Administrator' | 'Nutritionist' | 'Kitchen Staff' | 'Viewer';

interface DemoPo {
  id: string;
  vendor: string;
  items: string;
  status: 'Pending' | 'Received';
}

const DEMO_TABS: { key: DemoTab; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'students', label: 'Students' },
  { key: 'inventory', label: 'Inventory' },
  { key: 'menus', label: 'Menus' },
  { key: 'orders', label: 'Orders' },
  { key: 'waste', label: 'Waste' },
];

const DEMO_ROLES: DemoRole[] = [
  'Administrator',
  'Nutritionist',
  'Kitchen Staff',
  'Viewer',
];

const INITIAL_POS: DemoPo[] = [
  { id: 'PO-1042', vendor: 'FreshFarm Dairy', items: 'Milk (40L), Eggs (180)', status: 'Pending' },
  { id: 'PO-1041', vendor: 'GrainHub Staples', items: 'Toor Dal (25kg), Ragi Flour (30kg)', status: 'Pending' },
  { id: 'PO-1039', vendor: 'GreenValley Produce', items: 'Spinach, Tomatoes, Carrots', status: 'Received' },
];

const SAMPLE_STUDENTS = [
  { name: 'Aarav Nair', grade: 'Grade 4A', tag: 'Peanut Allergy' },
  { name: 'Meera Iyer', grade: 'Grade 6B', tag: 'Dairy Free' },
  { name: 'Rohan Reddy', grade: 'Grade 3C', tag: 'Peanut Allergy' },
  { name: 'Diya Kulkarni', grade: 'Grade 5A', tag: 'Gluten Sensitive' },
];

const SAMPLE_INVENTORY = [
  { name: 'Eggs', stock: '180 units', alert: '24h expiry', tone: 'warn' as const },
  { name: 'Milk', stock: '18 L', alert: '24h expiry', tone: 'warn' as const },
  { name: 'Toor Dal', stock: '4 kg', alert: 'Low stock', tone: 'danger' as const },
  { name: 'Ragi Flour', stock: '28 kg', alert: 'Healthy', tone: 'ok' as const },
];

const SAMPLE_MENUS = [
  { slot: 'Breakfast', title: 'Ragi Idli & Sambar', servings: '640 planned', note: 'Peanut-free prep counter' },
  { slot: 'Lunch', title: 'Egg Fried Rice', servings: '700 planned', note: 'Veg paneer tray prepared separately' },
];

function WasteTrendSparkline({ rate }: { rate: number }) {
  const high = rate >= 2.5;
  const linePath = high
    ? 'M 0 50 L 38 46 L 76 48 L 114 40 L 152 38 L 190 28 L 228 24 L 260 16'
    : 'M 0 54 L 38 51 L 76 46 L 114 41 L 152 35 L 190 29 L 228 22 L 260 15';
  const areaPath = `${linePath} L 260 64 L 0 64 Z`;
  const endY = high ? 16 : 15;

  return (
    <Svg width="100%" height={56} viewBox="0 0 260 64" preserveAspectRatio="none">
      <Path d={areaPath} fill="rgba(92, 230, 165, 0.16)" />
      <Path d={linePath} stroke={Theme.mint} strokeWidth={2.2} fill="none" />
      <Circle cx={258} cy={endY} r={3.5} fill={Theme.mint} />
    </Svg>
  );
}

export default function WelcomeScreen() {
  const router = useRouter();
  const scrollRef = useRef<ScrollView>(null);
  const demoYRef = useRef(0);

  const [demoTab, setDemoTab] = useState<DemoTab>('overview');
  const [role, setRole] = useState<DemoRole>('Administrator');
  const [warningDismissed, setWarningDismissed] = useState(false);
  const [pos, setPos] = useState<DemoPo[]>(INITIAL_POS);
  const [wasteLoggedCount, setWasteLoggedCount] = useState(0);
  const [expandedOpen, setExpandedOpen] = useState(false);

  const wasteRate = useMemo(() => {
    const base = 3.8 + wasteLoggedCount * 0.2;
    return Number(base.toFixed(1));
  }, [wasteLoggedCount]);

  const weeklyTrend = useMemo(() => {
    const base = 1.4 + wasteLoggedCount * 0.1;
    return Number(base.toFixed(1));
  }, [wasteLoggedCount]);

  const readiness = useMemo(() => {
    const receivedBonus = pos.filter((p) => p.status === 'Received').length - 1;
    return Math.min(99, 94 + receivedBonus * 2);
  }, [pos]);

  const handleResetDemo = () => {
    setDemoTab('overview');
    setRole('Administrator');
    setWarningDismissed(false);
    setPos(INITIAL_POS);
    setWasteLoggedCount(0);
  };

  const togglePoReceived = (id: string) => {
    if (role === 'Viewer') return;
    setPos((prev) =>
      prev.map((po) =>
        po.id === id
          ? { ...po, status: po.status === 'Received' ? 'Pending' : 'Received' }
          : po
      )
    );
  };

  const scrollToDemo = () => {
    scrollRef.current?.scrollTo({
      y: Math.max(0, demoYRef.current - 12),
      animated: true,
    });
  };

  const openOnboarding = () => {
    void Linking.openURL('https://nutrikitchen.cv/onboarding');
  };

  const renderSandboxBody = (compact: boolean) => (
    <View style={styles.sandboxInner}>
      {/* Browser chrome */}
      <View style={styles.chromeBar}>
        <View style={styles.dotsRow}>
          <View style={[styles.winDot, { backgroundColor: '#f87171' }]} />
          <View style={[styles.winDot, { backgroundColor: '#fbbf24' }]} />
          <View style={[styles.winDot, { backgroundColor: '#4ade80' }]} />
        </View>
        <View style={styles.urlPill}>
          <Text style={styles.urlText} numberOfLines={1}>
            nutrikitchen.cv/demo
          </Text>
        </View>
      </View>

      {/* OS header */}
      <View style={styles.osHeader}>
        <View style={styles.osBrandLeft}>
          <NutriKitchenMark size={30} variant="solid" />
          <View style={styles.osTitleCol}>
            <Text style={styles.osTitle}>NutriKitchen OS</Text>
            <Text style={styles.osSub} numberOfLines={1}>
              Greenfield Public School {'\u00B7'} Sample sandbox
            </Text>
          </View>
        </View>

        <AnimatedPressCard
          onPress={handleResetDemo}
          style={styles.resetBtn}
          scaleTo={0.94}
        >
          <RefreshCw size={12} color={Theme.textSecondary} />
          <Text style={styles.resetText}>Reset Demo</Text>
        </AnimatedPressCard>
      </View>

      {/* Role switcher (4 role views) */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.roleRow}
      >
        {DEMO_ROLES.map((r) => {
          const active = role === r;
          return (
            <Pressable
              key={r}
              onPress={() => setRole(r)}
              style={[styles.roleChip, active && styles.roleChipActive]}
            >
              <Text style={[styles.roleChipText, active && styles.roleChipTextActive]}>
                {r}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Interactive module tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.demoTabsRow}
      >
        {DEMO_TABS.map((t) => {
          const active = demoTab === t.key;
          return (
            <Pressable
              key={t.key}
              onPress={() => setDemoTab(t.key)}
              style={[styles.demoTabBtn, active && styles.demoTabBtnActive]}
            >
              <Text style={[styles.demoTabText, active && styles.demoTabTextActive]}>
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.sandboxContent}>
        {demoTab === 'overview' ? (
          <>
            {!warningDismissed ? (
              <Pressable
                onPress={() => setWarningDismissed(true)}
                style={styles.warnBanner}
              >
                <AlertCircle size={13} color={Theme.warning} />
                <Text style={styles.warnText} numberOfLines={2}>
                  Expiry Warning: Eggs &amp; Milk expiring in 48h
                </Text>
                <Text style={styles.warnDismiss}>Dismiss</Text>
              </Pressable>
            ) : null}

            <View style={styles.kpiGrid}>
              <View style={styles.kpiTile}>
                <Users size={13} color={Theme.textSecondary} />
                <Text style={styles.kpiNum}>840</Text>
                <Text style={styles.kpiLabel}>Students (14 Allergies)</Text>
              </View>
              <View style={styles.kpiTile}>
                <ShieldCheck size={13} color={Theme.textSecondary} />
                <Text style={styles.kpiNum}>{readiness}%</Text>
                <Text style={styles.kpiLabel}>Stock Readiness</Text>
              </View>
              <View style={styles.kpiTile}>
                <Utensils size={13} color={Theme.textSecondary} />
                <Text style={styles.kpiNum}>1,340</Text>
                <Text style={styles.kpiLabel}>Planned Servings</Text>
              </View>
              <View style={styles.kpiTile}>
                <View style={styles.kpiTopRow}>
                  <Trash2 size={13} color={Theme.textSecondary} />
                  <Text style={styles.kpiGood}>
                    {wasteRate < 5 ? 'Under 5%' : 'Watch'}
                  </Text>
                </View>
                <Text style={styles.kpiNum}>{wasteRate}%</Text>
                <Text style={styles.kpiLabel}>Food Waste Rate</Text>
              </View>
            </View>

            <View style={styles.panelRow}>
              <View style={styles.infoPanel}>
                <Text style={styles.panelHeading}>Today&apos;s Menu</Text>
                <Text style={styles.panelBody}>
                  Ragi Idli &amp; Sambar (Breakfast), Egg Fried Rice (Lunch)
                </Text>
                <View style={styles.safeguardRow}>
                  <ShieldCheck size={12} color={Theme.mint} />
                  <Text style={styles.safeguardTitle}>Allergy Safeguards</Text>
                </View>
                <Text style={styles.panelMuted}>
                  14 students flagged, peanut-free prep counter
                </Text>
              </View>

              <View style={styles.infoPanel}>
                <Text style={styles.panelHeading}>Inventory Expiry</Text>
                <Text style={styles.panelBody}>
                  Eggs, Milk (24h) {'\u00B7'} Toor Dal (low stock)
                </Text>
                <View style={styles.trendHead}>
                  <Text style={styles.trendLabel}>Weekly Waste Trend</Text>
                  <Text style={styles.trendVal}>{weeklyTrend}%</Text>
                </View>
                <WasteTrendSparkline rate={weeklyTrend} />
              </View>
            </View>
          </>
        ) : null}

        {demoTab === 'students' ? (
          <View style={styles.subListCard}>
            <Text style={styles.subListHeader}>
              Flagged Dietary Profiles (14 total)
            </Text>
            {SAMPLE_STUDENTS.map((s, idx) => (
              <View
                key={s.name}
                style={[styles.subListRow, idx > 0 && styles.subListBorder]}
              >
                <View style={styles.subListCol}>
                  <Text style={styles.subListTitle}>{s.name}</Text>
                  <Text style={styles.subListMeta}>{s.grade}</Text>
                </View>
                <View style={styles.tagWarn}>
                  <Text style={styles.tagWarnText}>{s.tag}</Text>
                </View>
              </View>
            ))}
          </View>
        ) : null}

        {demoTab === 'inventory' ? (
          <View style={styles.subListCard}>
            <Text style={styles.subListHeader}>Live Pantry Watchlist</Text>
            {SAMPLE_INVENTORY.map((item, idx) => (
              <View
                key={item.name}
                style={[styles.subListRow, idx > 0 && styles.subListBorder]}
              >
                <View style={styles.subListCol}>
                  <Text style={styles.subListTitle}>{item.name}</Text>
                  <Text style={styles.subListMeta}>{item.stock}</Text>
                </View>
                <View
                  style={[
                    styles.tagNeutral,
                    item.tone === 'warn' && styles.tagWarn,
                    item.tone === 'danger' && styles.tagDanger,
                    item.tone === 'ok' && styles.tagOk,
                  ]}
                >
                  <Text
                    style={[
                      styles.tagNeutralText,
                      item.tone === 'warn' && styles.tagWarnText,
                      item.tone === 'danger' && styles.tagDangerText,
                      item.tone === 'ok' && styles.tagOkText,
                    ]}
                  >
                    {item.alert}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        ) : null}

        {demoTab === 'menus' ? (
          <View style={styles.subListCard}>
            <Text style={styles.subListHeader}>Today&apos;s Meal Plan</Text>
            {SAMPLE_MENUS.map((m, idx) => (
              <View
                key={m.slot}
                style={[styles.subListRow, idx > 0 && styles.subListBorder]}
              >
                <View style={styles.subListCol}>
                  <Text style={styles.menuSlot}>{m.slot.toUpperCase()}</Text>
                  <Text style={styles.subListTitle}>{m.title}</Text>
                  <Text style={styles.subListMeta}>{m.note}</Text>
                </View>
                <Text style={styles.servingsBadge}>{m.servings}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {demoTab === 'orders' ? (
          <View style={styles.subListCard}>
            <Text style={styles.subListHeader}>
              Purchase Orders ({role === 'Viewer' ? 'read-only view' : 'tap to toggle'})
            </Text>
            {pos.map((po, idx) => (
              <Pressable
                key={po.id}
                onPress={() => togglePoReceived(po.id)}
                style={[styles.subListRow, idx > 0 && styles.subListBorder]}
              >
                <View style={styles.subListCol}>
                  <Text style={styles.subListTitle}>
                    {po.id} {'\u00B7'} {po.vendor}
                  </Text>
                  <Text style={styles.subListMeta}>{po.items}</Text>
                </View>
                <View
                  style={[
                    styles.poPill,
                    po.status === 'Received' ? styles.tagOk : styles.tagWarn,
                  ]}
                >
                  {po.status === 'Received' ? (
                    <CheckCircle2 size={11} color={Theme.mint} />
                  ) : (
                    <ClipboardList size={11} color={Theme.warning} />
                  )}
                  <Text
                    style={
                      po.status === 'Received'
                        ? styles.tagOkText
                        : styles.tagWarnText
                    }
                  >
                    {po.status}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}

        {demoTab === 'waste' ? (
          <View style={styles.subListCard}>
            <Text style={styles.subListHeader}>Daily Food Waste Sandbox</Text>
            <View style={styles.wasteBox}>
              <Text style={styles.kpiNum}>{wasteRate}%</Text>
              <Text style={styles.panelMuted}>
                {wasteLoggedCount} sample batch{wasteLoggedCount === 1 ? '' : 'es'} added in this session
              </Text>
              <AnimatedPressCard
                disabled={role === 'Viewer'}
                onPress={() => setWasteLoggedCount((c) => c + 1)}
                style={[
                  styles.logWasteBtn,
                  role === 'Viewer' && styles.btnDisabled,
                ]}
              >
                <Trash2 size={13} color={Theme.onMint} />
                <Text style={styles.logWasteText}>
                  {role === 'Viewer' ? 'Read-only as Viewer' : 'Log sample waste (+0.2%)'}
                </Text>
              </AnimatedPressCard>
            </View>
            <WasteTrendSparkline rate={weeklyTrend} />
          </View>
        ) : null}
      </View>

      {/* Footer */}
      <View style={styles.osFooter}>
        <Text style={styles.osFooterLeft}>Sample school workspace</Text>
        <Pressable
          onPress={() => setExpandedOpen(compact)}
          style={styles.openDemoLink}
          hitSlop={8}
        >
          <Text style={styles.openDemoText}>
            {compact ? 'Open demo' : 'Close sandbox'}
          </Text>
          <ArrowRight size={12} color={Theme.mint} />
        </Pressable>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      <AnimatedGridBackground />

      {/* Top Navigation Bar */}
      <View style={styles.topNav}>
        <View style={styles.navBrand}>
          <NutriKitchenMark size={26} variant="subtle" />
          <Text style={styles.navWordmark}>NutriKitchen</Text>
        </View>

        <View style={styles.navActions}>
          <Pressable onPress={scrollToDemo} hitSlop={8}>
            <Text style={styles.navGhost}>Demo</Text>
          </Pressable>
          <AnimatedPressCard
            onPress={() => router.push('/(auth)/login' as Href)}
            style={styles.navLoginBtn}
            scaleTo={0.95}
          >
            <Text style={styles.navLoginText}>Staff login</Text>
          </AnimatedPressCard>
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Block */}
        <FadeInSection delay={40} style={styles.heroBlock}>
          <View style={styles.previewPill}>
            <PulseDot color={Theme.mint} size={6} />
            <Text style={styles.previewPillText}>EARLY PREVIEW</Text>
          </View>

          <Text style={styles.heroTitle}>
            <Text style={styles.heroMint}>Nutri</Text>Kitchen
          </Text>

          <Text style={styles.heroSubtitle}>
            K-12 meal planning, stock alerts, and daily waste logs.
          </Text>

          <View style={styles.ctaRow}>
            <AnimatedPressCard
              onPress={scrollToDemo}
              style={styles.ctaPrimary}
            >
              <Text style={styles.ctaPrimaryText}>Try live demo</Text>
              <ArrowRight size={15} color={Theme.onMint} />
            </AnimatedPressCard>

            <AnimatedPressCard
              onPress={openOnboarding}
              style={styles.ctaSecondary}
            >
              <Text style={styles.ctaSecondaryText}>Set up school</Text>
              <ExternalLink size={13} color={Theme.textSecondary} />
            </AnimatedPressCard>
          </View>

          <Pressable
            onPress={() => router.push('/(auth)/login' as Href)}
            style={styles.staffTextLink}
            hitSlop={8}
          >
            <Text style={styles.staffTextLinkLabel}>Staff login</Text>
          </Pressable>

          <Text style={styles.heroFootnote}>
            Sample school data {'\u00B7'} 4 role views {'\u00B7'} No account needed
          </Text>
        </FadeInSection>

        {/* Interactive NutriKitchen OS Frame */}
        <View
          onLayout={(e) => {
            demoYRef.current = e.nativeEvent.layout.y;
          }}
        >
          <FadeInSection delay={160} style={styles.sandboxFrame}>
            {renderSandboxBody(true)}
          </FadeInSection>
        </View>
      </ScrollView>

      {/* Fullscreen Sandbox Modal */}
      <Modal
        visible={expandedOpen}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setExpandedOpen(false)}
      >
        <SafeAreaView style={styles.modalSafe} edges={['top', 'bottom', 'left', 'right']}>
          <AnimatedGridBackground />
          <ScrollView contentContainerStyle={styles.modalScroll}>
            <View style={styles.sandboxFrame}>{renderSandboxBody(false)}</View>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Theme.background,
  },
  topNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
    backgroundColor: 'rgba(10, 10, 11, 0.85)',
  },
  navBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  navWordmark: {
    color: Theme.text,
    fontFamily: Fonts?.serif,
    fontSize: 17,
    fontWeight: '700',
  },
  navActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  navGhost: {
    color: Theme.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  navLoginBtn: {
    backgroundColor: Theme.mint,
    borderRadius: Radius.sm,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  navLoginText: {
    color: Theme.onMint,
    fontSize: 12.5,
    fontWeight: '800',
  },
  scrollContent: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.five,
    gap: 24,
  },
  heroBlock: {
    gap: 14,
    paddingTop: 6,
  },
  previewPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(18, 18, 20, 0.9)',
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  previewPillText: {
    color: Theme.text,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  heroTitle: {
    color: Theme.text,
    fontFamily: Fonts?.serif,
    fontSize: 48,
    lineHeight: 52,
    fontWeight: '700',
    letterSpacing: -1,
  },
  heroMint: {
    color: Theme.mint,
  },
  heroSubtitle: {
    color: Theme.textSecondary,
    fontSize: 16,
    lineHeight: 23,
  },
  ctaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
  },
  ctaPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Theme.mint,
    borderRadius: Radius.sm,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  ctaPrimaryText: {
    color: Theme.onMint,
    fontSize: 14,
    fontWeight: '800',
  },
  ctaSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  ctaSecondaryText: {
    color: Theme.text,
    fontSize: 14,
    fontWeight: '700',
  },
  staffTextLink: {
    alignSelf: 'flex-start',
    borderBottomWidth: 1,
    borderBottomColor: Theme.textMuted,
    paddingBottom: 2,
  },
  staffTextLinkLabel: {
    color: Theme.textSecondary,
    fontSize: 13.5,
    fontWeight: '600',
  },
  heroFootnote: {
    color: Theme.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  sandboxFrame: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: '#2a2a2f',
    backgroundColor: 'rgba(14, 14, 16, 0.96)',
    overflow: 'hidden',
  },
  sandboxInner: {
    gap: 0,
  },
  chromeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: Theme.border,
    backgroundColor: '#111113',
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 5,
  },
  winDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  urlPill: {
    flex: 1,
    backgroundColor: Theme.background,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 3,
    alignItems: 'center',
  },
  urlText: {
    color: Theme.textMuted,
    fontSize: 11,
  },
  osHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 11,
    gap: 8,
  },
  osBrandLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  osTitleCol: {
    flex: 1,
  },
  osTitle: {
    color: Theme.text,
    fontSize: 14,
    fontWeight: '800',
  },
  osSub: {
    color: Theme.textMuted,
    fontSize: 11,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: Theme.border,
    backgroundColor: Theme.surface,
    borderRadius: Radius.sm,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  resetText: {
    color: Theme.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  roleRow: {
    paddingHorizontal: 12,
    paddingBottom: 8,
    gap: 6,
  },
  roleChip: {
    borderWidth: 1,
    borderColor: Theme.border,
    backgroundColor: Theme.background,
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  roleChipActive: {
    borderColor: Theme.mintBorder,
    backgroundColor: Theme.mintMuted,
  },
  roleChipText: {
    color: Theme.textMuted,
    fontSize: 10.5,
    fontWeight: '600',
  },
  roleChipTextActive: {
    color: Theme.mint,
    fontWeight: '700',
  },
  demoTabsRow: {
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: Theme.border,
    gap: 14,
  },
  demoTabBtn: {
    paddingBottom: 8,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  demoTabBtnActive: {
    borderBottomColor: Theme.mint,
  },
  demoTabText: {
    color: Theme.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  demoTabTextActive: {
    color: Theme.mint,
    fontWeight: '800',
  },
  sandboxContent: {
    padding: 12,
    gap: 10,
  },
  warnBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: Theme.warningBg,
    borderWidth: 1,
    borderColor: Theme.warningBorder,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  warnText: {
    flex: 1,
    color: Theme.warning,
    fontSize: 11.5,
    fontWeight: '600',
  },
  warnDismiss: {
    color: Theme.textMuted,
    fontSize: 10.5,
    fontWeight: '700',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  kpiTile: {
    width: '48.5%',
    flexGrow: 1,
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    padding: 11,
    gap: 3,
  },
  kpiTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  kpiGood: {
    color: Theme.mint,
    fontSize: 10,
    fontWeight: '700',
  },
  kpiNum: {
    color: Theme.text,
    fontSize: 21,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  kpiLabel: {
    color: Theme.textMuted,
    fontSize: 11,
  },
  panelRow: {
    gap: 8,
  },
  infoPanel: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    padding: 12,
    gap: 5,
  },
  panelHeading: {
    color: Theme.text,
    fontSize: 12.5,
    fontWeight: '800',
  },
  panelBody: {
    color: Theme.textSecondary,
    fontSize: 11.5,
    lineHeight: 17,
  },
  safeguardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
  },
  safeguardTitle: {
    color: Theme.text,
    fontSize: 11.5,
    fontWeight: '700',
  },
  panelMuted: {
    color: Theme.textMuted,
    fontSize: 11,
  },
  trendHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  trendLabel: {
    color: Theme.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
  },
  trendVal: {
    color: Theme.mint,
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  subListCard: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    padding: 12,
    gap: 8,
  },
  subListHeader: {
    color: Theme.textMuted,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  subListRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 8,
  },
  subListBorder: {
    borderTopWidth: 1,
    borderTopColor: Theme.border,
  },
  subListCol: {
    flex: 1,
    gap: 2,
  },
  subListTitle: {
    color: Theme.text,
    fontSize: 12.5,
    fontWeight: '700',
  },
  subListMeta: {
    color: Theme.textMuted,
    fontSize: 11,
  },
  menuSlot: {
    color: Theme.mint,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  servingsBadge: {
    color: Theme.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  tagNeutral: {
    backgroundColor: Theme.neutralBg,
    borderWidth: 1,
    borderColor: Theme.neutralBorder,
    borderRadius: Radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  tagNeutralText: {
    color: Theme.textSecondary,
    fontSize: 10.5,
    fontWeight: '700',
  },
  tagWarn: {
    backgroundColor: Theme.warningBg,
    borderWidth: 1,
    borderColor: Theme.warningBorder,
    borderRadius: Radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  tagWarnText: {
    color: Theme.warning,
    fontSize: 10.5,
    fontWeight: '700',
  },
  tagDanger: {
    backgroundColor: Theme.dangerBg,
    borderWidth: 1,
    borderColor: Theme.dangerBorder,
  },
  tagDangerText: {
    color: Theme.danger,
  },
  tagOk: {
    backgroundColor: Theme.mintMuted,
    borderWidth: 1,
    borderColor: Theme.mintBorder,
    borderRadius: Radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  tagOkText: {
    color: Theme.mint,
    fontSize: 10.5,
    fontWeight: '700',
  },
  poPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  wasteBox: {
    alignItems: 'flex-start',
    gap: 6,
  },
  logWasteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Theme.mint,
    borderRadius: Radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 2,
  },
  logWasteText: {
    color: Theme.onMint,
    fontSize: 12,
    fontWeight: '800',
  },
  btnDisabled: {
    opacity: 0.45,
  },
  osFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: Theme.border,
    backgroundColor: '#111113',
  },
  osFooterLeft: {
    color: Theme.textMuted,
    fontSize: 11.5,
  },
  openDemoLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  openDemoText: {
    color: Theme.mint,
    fontSize: 12,
    fontWeight: '700',
  },
  modalSafe: {
    flex: 1,
    backgroundColor: Theme.background,
  },
  modalScroll: {
    padding: Spacing.three,
    paddingBottom: Spacing.five,
  },
});