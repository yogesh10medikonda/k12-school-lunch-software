import { useRouter, type Href } from 'expo-router';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  ExternalLink,
  Mail,
  Package,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  Utensils,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import {
  AnimatedGridBackground,
  AnimatedPressCard,
  FadeInSection,
  NutriKitchenMark,
  PulseDot,
  ShimmerCta,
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

const MODULES = [
  {
    key: 'planning',
    tag: 'PLANNING',
    title: 'Menus & nutrition rules',
    desc: 'Daily and weekly meal cycles linked to ingredients, checked against per-grade nutrition targets.',
    tone: Theme.mint,
    bg: Theme.mintMuted,
    border: Theme.mintBorder,
    icon: Utensils,
  },
  {
    key: 'safety',
    tag: 'SAFETY',
    title: 'Allergen flags',
    desc: 'Dietary notes tied to student groups behind role-checked staff access.',
    tone: Theme.warning,
    bg: Theme.warningBg,
    border: Theme.warningBorder,
    icon: ShieldCheck,
  },
  {
    key: 'stock',
    tag: 'STOCK',
    title: 'Low-stock & expiry',
    desc: 'Catch shortages and expiring batches before service.',
    tone: Theme.sky,
    bg: Theme.skyBg,
    border: Theme.skyBorder,
    icon: Package,
  },
  {
    key: 'procurement',
    tag: 'PROCUREMENT',
    title: 'Vendors & POs',
    desc: 'Supplier pricing and purchase orders in one list.',
    tone: Theme.violet,
    bg: Theme.violetBg,
    border: Theme.violetBorder,
    icon: ClipboardList,
  },
  {
    key: 'waste',
    tag: 'WASTE',
    title: 'Food waste logs',
    desc: 'Compare prepared, served, and leftover counts daily.',
    tone: Theme.danger,
    bg: Theme.dangerBg,
    border: Theme.dangerBorder,
    icon: Trash2,
  },
  {
    key: 'reports',
    tag: 'REPORTS',
    title: 'Admin summary view',
    desc: 'Menus, stock, and waste logs rolled into one report.',
    tone: Theme.mint,
    bg: Theme.mintMuted,
    border: Theme.mintBorder,
    icon: BarChart3,
  },
] as const;

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Set up school & roles',
    desc: 'Create grade groups, allergy notes, and staff logins for admins, nutritionists, and kitchen teams.',
  },
  {
    num: '02',
    title: 'Plan weekly menus',
    desc: 'Link meals to ingredient lists and check school nutrition targets before locking the week.',
  },
  {
    num: '03',
    title: 'Track stock & expiry',
    desc: 'Spot short ingredients and near-expiry batches ahead of morning prep.',
  },
  {
    num: '04',
    title: 'Order & log waste',
    desc: 'Raise vendor POs for shortages and record prepared, served, and wasted trays.',
  },
] as const;

const RECENT_UPDATES = [
  'Unified Jet Matte Obsidian background with stars and 2 animated horizontal lines across all pages.',
  'Aligned routes across menus, inventory, vendors, POs, waste logs, and admin reports.',
  'Added school-scoped auth headers to AI inventory and waste-prevention calls.',
] as const;

const FAQS = [
  {
    q: 'Who is NutriKitchen built for?',
    a: 'K-12 schools, administrators, nutritionists, and kitchen teams managing daily menus, stock alerts, vendor POs, and waste logs in one place.',
  },
  {
    q: 'Can each school set its own nutrition rules?',
    a: 'Yes. Every school tenant has its own per-grade nutrition targets, meal plans, and school-scoped data.',
  },
  {
    q: 'How is student allergy data handled?',
    a: 'Dietary flags and allergen notes are linked to student groups behind authenticated, role-checked staff access.',
  },
  {
    q: 'How can I test without an account?',
    a: 'Use the interactive NutriKitchen OS sandbox right on this screen to switch between 4 role views, toggle POs, dismiss expiry alerts, and log sample waste.',
  },
] as const;

function WasteTrendSparkline({ rate, animKey }: { rate: number; animKey: string }) {
  const [plotW, setPlotW] = useState(0);
  const reveal = useSharedValue(0);

  useEffect(() => {
    reveal.value = 0;
    reveal.value = withTiming(1, { duration: 760, easing: Easing.out(Easing.cubic) });
  }, [animKey, rate, reveal]);

  const clipStyle = useAnimatedStyle(() => ({
    width: plotW > 0 ? plotW * reveal.value : 0,
  }));

  const high = rate >= 2.5;
  const linePath = high
    ? 'M 0 50 L 38 46 L 76 48 L 114 40 L 152 38 L 190 28 L 228 24 L 260 15'
    : 'M 0 54 L 38 51 L 76 46 L 114 41 L 152 35 L 190 29 L 228 22 L 260 14';
  const areaPath = `${linePath} L 260 64 L 0 64 Z`;
  const endY = high ? 15 : 14;

  return (
    <View
      style={styles.sparkContainer}
      onLayout={(e) => {
        const w = Math.round(e.nativeEvent.layout.width);
        if (w !== plotW) setPlotW(w);
      }}
    >
      {plotW > 0 ? (
        <Animated.View style={[{ overflow: 'hidden' }, clipStyle]}>
          <Svg width={plotW} height={60} viewBox="0 0 260 64" preserveAspectRatio="none">
            <Line x1="0" y1="20" x2="260" y2="20" stroke="rgba(255,255,255,0.06)" strokeWidth={1} />
            <Line x1="0" y1="42" x2="260" y2="42" stroke="rgba(255,255,255,0.06)" strokeWidth={1} />
            <Path d={areaPath} fill="rgba(92, 230, 165, 0.2)" />
            <Path d={linePath} stroke={Theme.mint} strokeWidth={2.4} fill="none" />
            <Circle cx={256} cy={endY} r={7} fill="rgba(92, 230, 165, 0.25)" />
            <Circle cx={256} cy={endY} r={3.5} fill="#e7fff3" />
          </Svg>
        </Animated.View>
      ) : null}
    </View>
  );
}

function FaqAccordionItem({
  question,
  answer,
  open,
  onToggle,
  borderTop,
}: {
  question: string;
  answer: string;
  open: boolean;
  onToggle: () => void;
  borderTop: boolean;
}) {
  const rot = useSharedValue(open ? 180 : 0);

  useEffect(() => {
    rot.value = withTiming(open ? 180 : 0, {
      duration: 220,
      easing: Easing.out(Easing.cubic),
    });
  }, [open, rot]);

  const chevStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rot.value}deg` }],
  }));

  return (
    <View style={[styles.faqItem, borderTop && styles.faqBorder]}>
      <Pressable onPress={onToggle} style={styles.faqHead}>
        <Text style={styles.faqQ}>{question}</Text>
        <Animated.View style={chevStyle}>
          <ChevronDown size={17} color={open ? Theme.mint : Theme.textMuted} />
        </Animated.View>
      </Pressable>
      {open ? (
        <FadeInSection duration={220} offsetY={6}>
          <Text style={styles.faqA}>{answer}</Text>
        </FadeInSection>
      ) : null}
    </View>
  );
}

export default function WelcomeScreen() {
  const router = useRouter();
  const scrollRef = useRef<ScrollView>(null);
  const demoYRef = useRef(0);
  const modulesYRef = useRef(0);
  const workflowYRef = useRef(0);
  const faqYRef = useRef(0);

  const [demoTab, setDemoTab] = useState<DemoTab>('overview');
  const [role, setRole] = useState<DemoRole>('Administrator');
  const [warningDismissed, setWarningDismissed] = useState(false);
  const [pos, setPos] = useState<DemoPo[]>(INITIAL_POS);
  const [wasteLoggedCount, setWasteLoggedCount] = useState(0);
  const [expandedOpen, setExpandedOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [resetEpoch, setResetEpoch] = useState(0);

  const wasteRate = useMemo(() => Number((3.8 + wasteLoggedCount * 0.2).toFixed(1)), [wasteLoggedCount]);
  const weeklyTrend = useMemo(() => Number((1.4 + wasteLoggedCount * 0.1).toFixed(1)), [wasteLoggedCount]);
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
    setResetEpoch((n) => n + 1);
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

  const jumpTo = (y: number) => {
    scrollRef.current?.scrollTo({ y: Math.max(0, y - 14), animated: true });
  };

  const openUrl = (url: string) => {
    void Linking.openURL(url);
  };

  const renderSandboxBody = (compact: boolean) => (
    <View style={styles.sandboxInner}>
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

      <View style={styles.osHeader}>
        <View style={styles.osBrandLeft}>
          <NutriKitchenMark size={32} variant="solid" glow />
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
          <FadeInSection key={`ov-${resetEpoch}`} duration={280} offsetY={8} style={{ gap: 10 }}>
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
                <Users size={13} color={Theme.mint} />
                <Text style={styles.kpiNum}>840</Text>
                <Text style={styles.kpiLabel}>Students (14 Allergies)</Text>
              </View>
              <View style={styles.kpiTile}>
                <ShieldCheck size={13} color={Theme.sky} />
                <Text style={styles.kpiNum}>{readiness}%</Text>
                <Text style={styles.kpiLabel}>Stock Readiness</Text>
              </View>
              <View style={styles.kpiTile}>
                <Utensils size={13} color={Theme.violet} />
                <Text style={styles.kpiNum}>1,340</Text>
                <Text style={styles.kpiLabel}>Planned Servings</Text>
              </View>
              <View style={styles.kpiTile}>
                <View style={styles.kpiTopRow}>
                  <Trash2 size={13} color={Theme.warning} />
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
                <WasteTrendSparkline rate={weeklyTrend} animKey={`ov-${resetEpoch}`} />
              </View>
            </View>
          </FadeInSection>
        ) : null}

        {demoTab === 'students' ? (
          <FadeInSection key="st" duration={260} offsetY={8} style={styles.subListCard}>
            <Text style={styles.subListHeader}>Flagged Dietary Profiles (14 total)</Text>
            {SAMPLE_STUDENTS.map((s, idx) => (
              <View key={s.name} style={[styles.subListRow, idx > 0 && styles.subListBorder]}>
                <View style={styles.subListCol}>
                  <Text style={styles.subListTitle}>{s.name}</Text>
                  <Text style={styles.subListMeta}>{s.grade}</Text>
                </View>
                <View style={styles.tagWarn}>
                  <Text style={styles.tagWarnText}>{s.tag}</Text>
                </View>
              </View>
            ))}
          </FadeInSection>
        ) : null}

        {demoTab === 'inventory' ? (
          <FadeInSection key="in" duration={260} offsetY={8} style={styles.subListCard}>
            <Text style={styles.subListHeader}>Live Pantry Watchlist</Text>
            {SAMPLE_INVENTORY.map((item, idx) => (
              <View key={item.name} style={[styles.subListRow, idx > 0 && styles.subListBorder]}>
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
          </FadeInSection>
        ) : null}

        {demoTab === 'menus' ? (
          <FadeInSection key="mn" duration={260} offsetY={8} style={styles.subListCard}>
            <Text style={styles.subListHeader}>Today&apos;s Meal Plan</Text>
            {SAMPLE_MENUS.map((m, idx) => (
              <View key={m.slot} style={[styles.subListRow, idx > 0 && styles.subListBorder]}>
                <View style={styles.subListCol}>
                  <Text style={styles.menuSlot}>{m.slot.toUpperCase()}</Text>
                  <Text style={styles.subListTitle}>{m.title}</Text>
                  <Text style={styles.subListMeta}>{m.note}</Text>
                </View>
                <Text style={styles.servingsBadge}>{m.servings}</Text>
              </View>
            ))}
          </FadeInSection>
        ) : null}

        {demoTab === 'orders' ? (
          <FadeInSection key="po" duration={260} offsetY={8} style={styles.subListCard}>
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
                <View style={[styles.poPill, po.status === 'Received' ? styles.tagOk : styles.tagWarn]}>
                  {po.status === 'Received' ? (
                    <CheckCircle2 size={11} color={Theme.mint} />
                  ) : (
                    <ClipboardList size={11} color={Theme.warning} />
                  )}
                  <Text style={po.status === 'Received' ? styles.tagOkText : styles.tagWarnText}>
                    {po.status}
                  </Text>
                </View>
              </Pressable>
            ))}
          </FadeInSection>
        ) : null}

        {demoTab === 'waste' ? (
          <FadeInSection key="ws" duration={260} offsetY={8} style={styles.subListCard}>
            <Text style={styles.subListHeader}>Daily Food Waste Sandbox</Text>
            <View style={styles.wasteBox}>
              <Text style={styles.kpiNum}>{wasteRate}%</Text>
              <Text style={styles.panelMuted}>
                {wasteLoggedCount} sample batch{wasteLoggedCount === 1 ? '' : 'es'} added in this session
              </Text>
              <AnimatedPressCard
                disabled={role === 'Viewer'}
                onPress={() => setWasteLoggedCount((c) => c + 1)}
                style={[styles.logWasteBtn, role === 'Viewer' && styles.btnDisabled]}
              >
                <Trash2 size={13} color={Theme.onMint} />
                <Text style={styles.logWasteText}>
                  {role === 'Viewer' ? 'Read-only as Viewer' : 'Log sample waste (+0.2%)'}
                </Text>
              </AnimatedPressCard>
            </View>
            <WasteTrendSparkline rate={weeklyTrend} animKey={`ws-${wasteLoggedCount}`} />
          </FadeInSection>
        ) : null}
      </View>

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

      {/* Crisp Glass Top Navigation */}
      <View style={styles.topNav}>
        <View style={styles.navBrand}>
          <NutriKitchenMark size={26} variant="subtle" glow />
          <Text style={styles.navWordmark}>NutriKitchen</Text>
        </View>

        <View style={styles.navLinks}>
          <Pressable onPress={() => jumpTo(demoYRef.current)} hitSlop={6}>
            <Text style={styles.navLinkText}>Demo</Text>
          </Pressable>
          <Pressable onPress={() => jumpTo(modulesYRef.current)} hitSlop={6}>
            <Text style={styles.navLinkText}>Modules</Text>
          </Pressable>
          <Pressable onPress={() => jumpTo(faqYRef.current)} hitSlop={6}>
            <Text style={styles.navLinkText}>FAQs</Text>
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
        {/* HERO */}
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
            <ShimmerCta onPress={() => jumpTo(demoYRef.current)}>
              <Text style={styles.ctaPrimaryText}>Try live demo</Text>
              <ArrowRight size={15} color={Theme.onMint} />
            </ShimmerCta>

            <AnimatedPressCard
              onPress={() => openUrl('https://nutrikitchen.cv/onboarding')}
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

        {/* INTERACTIVE DEMO */}
        <View
          onLayout={(e) => {
            demoYRef.current = e.nativeEvent.layout.y;
          }}
        >
          <FadeInSection delay={140} style={styles.sandboxFrame}>
            {renderSandboxBody(true)}
          </FadeInSection>
        </View>

        {/* MODULES */}
        <View
          style={styles.sectionBlock}
          onLayout={(e) => {
            modulesYRef.current = e.nativeEvent.layout.y;
          }}
        >
          <FadeInSection delay={60} style={styles.sectionHead}>
            <Text style={styles.eyebrow}>MODULES</Text>
            <Text style={styles.sectionTitle}>Built for daily service</Text>
            <Text style={styles.sectionSub}>
              Six core workflows kitchen staff and admins check every morning.
            </Text>
          </FadeInSection>

          <View style={styles.modulesGrid}>
            {MODULES.map((mod, idx) => {
              const Icon = mod.icon;
              return (
                <FadeInSection
                  key={mod.key}
                  delay={80 + idx * 45}
                  style={styles.moduleCardOuter}
                >
                  <AnimatedPressCard
                    onPress={() => jumpTo(demoYRef.current)}
                    style={styles.moduleCard}
                  >
                    <View style={styles.moduleTop}>
                      <View
                        style={[
                          styles.modIconBox,
                          { backgroundColor: mod.bg, borderColor: mod.border },
                        ]}
                      >
                        <Icon size={16} color={mod.tone} />
                      </View>
                      <Text style={[styles.modTag, { color: mod.tone }]}>{mod.tag}</Text>
                    </View>
                    <Text style={styles.modTitle}>{mod.title}</Text>
                    <Text style={styles.modDesc}>{mod.desc}</Text>
                  </AnimatedPressCard>
                </FadeInSection>
              );
            })}
          </View>

          <AnimatedPressCard
            onPress={() => jumpTo(demoYRef.current)}
            style={styles.exploreBtn}
          >
            <Text style={styles.exploreBtnText}>Explore modules</Text>
            <ArrowRight size={14} color={Theme.mint} />
          </AnimatedPressCard>
        </View>

        {/* WORKFLOW */}
        <View
          style={styles.sectionBlock}
          onLayout={(e) => {
            workflowYRef.current = e.nativeEvent.layout.y;
          }}
        >
          <FadeInSection delay={60} style={styles.sectionHead}>
            <Text style={styles.eyebrow}>WORKFLOW</Text>
            <Text style={styles.sectionTitle}>Four steps from setup to service</Text>
          </FadeInSection>

          <View style={styles.timelineCard}>
            <View pointerEvents="none" style={styles.timelineRail} />
            {WORKFLOW_STEPS.map((step, idx) => (
              <FadeInSection
                key={step.num}
                delay={70 + idx * 55}
                style={[styles.stepRow, idx > 0 && styles.stepGap]}
              >
                <View style={styles.stepBadge}>
                  <Text style={styles.stepBadgeText}>{step.num}</Text>
                </View>
                <View style={styles.stepBody}>
                  <Text style={styles.stepTitle}>{step.title}</Text>
                  <Text style={styles.stepDesc}>{step.desc}</Text>
                </View>
              </FadeInSection>
            ))}
          </View>
        </View>

        {/* ABOUT + RECENT UPDATES */}
        <View style={styles.sectionBlock}>
          <FadeInSection delay={60} style={styles.aboutCard}>
            <Text style={styles.eyebrow}>ABOUT</Text>
            <Text style={styles.sectionTitle}>Why NutriKitchen</Text>
            <Text style={styles.aboutBody}>
              Allergies, weekly menus, vendor prices, and leftovers belong in one
              workspace, not four disconnected sheets. Active early build{'\u2014'}
              feedback is welcome.
            </Text>

            <View style={styles.aboutMetaRow}>
              <Pressable
                onPress={() => openUrl('mailto:care@nutrikitchen.cv')}
                style={styles.mailChip}
              >
                <Mail size={12} color={Theme.mint} />
                <Text style={styles.mailChipText}>care@nutrikitchen.cv</Text>
              </Pressable>
              <Text style={styles.versionText}>
                Yogesh Medikonda {'\u00B7'} v0.2
              </Text>
            </View>
          </FadeInSection>

          <FadeInSection delay={110} style={styles.updatesCard}>
            <View style={styles.updatesHead}>
              <Sparkles size={14} color={Theme.mint} />
              <Text style={styles.eyebrowMint}>RECENT UPDATES</Text>
            </View>
            {RECENT_UPDATES.map((u, idx) => (
              <View key={u} style={[styles.updateRow, idx > 0 && styles.updateBorder]}>
                <View style={styles.updateDot} />
                <Text style={styles.updateText}>{u}</Text>
              </View>
            ))}
          </FadeInSection>
        </View>

        {/* FAQ */}
        <View
          style={styles.sectionBlock}
          onLayout={(e) => {
            faqYRef.current = e.nativeEvent.layout.y;
          }}
        >
          <FadeInSection delay={60} style={styles.sectionHead}>
            <Text style={styles.eyebrow}>FAQ</Text>
            <Text style={styles.sectionTitle}>Plain answers</Text>
          </FadeInSection>

          <View style={styles.faqCard}>
            {FAQS.map((item, idx) => (
              <FaqAccordionItem
                key={item.q}
                question={item.q}
                answer={item.a}
                open={openFaq === idx}
                onToggle={() => setOpenFaq((cur) => (cur === idx ? null : idx))}
                borderTop={idx > 0}
              />
            ))}
          </View>
        </View>

        {/* BOTTOM CTA */}
        <FadeInSection delay={60} style={styles.bottomCta}>
          <Text style={styles.bottomCtaTitle}>
            Try the live demo or request a sandbox.
          </Text>
          <Text style={styles.bottomCtaSub}>
            Test every module in the browser, or share your school details to get started.
          </Text>
          <View style={styles.ctaRow}>
            <ShimmerCta onPress={() => jumpTo(demoYRef.current)}>
              <Text style={styles.ctaPrimaryText}>Try live demo</Text>
              <ArrowRight size={15} color={Theme.onMint} />
            </ShimmerCta>
            <AnimatedPressCard
              onPress={() => openUrl('https://nutrikitchen.cv/onboarding')}
              style={styles.ctaSecondary}
            >
              <Text style={styles.ctaSecondaryText}>Set up school</Text>
              <ExternalLink size={13} color={Theme.textSecondary} />
            </AnimatedPressCard>
          </View>
        </FadeInSection>

        {/* FOOTER */}
        <View style={styles.footer}>
          <View style={styles.footerBrandRow}>
            <NutriKitchenMark size={30} variant="solid" />
            <Text style={styles.footerWordmark}>NutriKitchen</Text>
          </View>

          <Text style={styles.footerBlurb}>
            Early preview product by Ricoz Innovation (FIRSTRICOZ PRIVATE LIMITED)
            for school meal planning, stock alerts, and waste logs. Not a full
            production release yet.
          </Text>

          <View style={styles.footerLinksRow}>
            <Pressable onPress={() => openUrl('mailto:care@nutrikitchen.cv')}>
              <Text style={styles.footerLinkMint}>care@nutrikitchen.cv</Text>
            </Pressable>
            <Text style={styles.footerSep}>{'\u00B7'}</Text>
            <Pressable onPress={() => openUrl('https://ricoz.in')}>
              <Text style={styles.footerLink}>ricoz.in</Text>
            </Pressable>
            <Text style={styles.footerSep}>{'\u00B7'}</Text>
            <Pressable onPress={() => openUrl('https://innovation.ricoz.in')}>
              <Text style={styles.footerLink}>innovation.ricoz.in</Text>
            </Pressable>
          </View>

          <View style={styles.footerCols}>
            <View style={styles.footerCol}>
              <Text style={styles.footerColHead}>COMPANY</Text>
              <Pressable onPress={() => openUrl('https://nutrikitchen.cv')}>
                <Text style={styles.footerColLink}>About</Text>
              </Pressable>
              <Pressable onPress={() => openUrl('https://nutrikitchen.cv')}>
                <Text style={styles.footerColLink}>Careers</Text>
              </Pressable>
              <Pressable onPress={() => openUrl('https://nutrikitchen.cv')}>
                <Text style={styles.footerColLink}>Clients &amp; Partners</Text>
              </Pressable>
              <Pressable onPress={() => openUrl('https://nutrikitchen.cv')}>
                <Text style={styles.footerColLink}>Reviews</Text>
              </Pressable>
            </View>

            <View style={styles.footerCol}>
              <Text style={styles.footerColHead}>PRODUCT</Text>
              <Pressable onPress={() => jumpTo(modulesYRef.current)}>
                <Text style={styles.footerColLink}>Modules</Text>
              </Pressable>
              <Pressable onPress={() => jumpTo(demoYRef.current)}>
                <Text style={styles.footerColLink}>Interactive demo</Text>
              </Pressable>
              <Pressable onPress={() => jumpTo(workflowYRef.current)}>
                <Text style={styles.footerColLink}>Workflow</Text>
              </Pressable>
              <Pressable onPress={() => jumpTo(faqYRef.current)}>
                <Text style={styles.footerColLink}>FAQs</Text>
              </Pressable>
            </View>

            <View style={styles.footerCol}>
              <Text style={styles.footerColHead}>ACCESS</Text>
              <Pressable onPress={() => router.push('/(auth)/login' as Href)}>
                <Text style={styles.footerColLink}>Staff login</Text>
              </Pressable>
              <Pressable onPress={() => openUrl('https://nutrikitchen.cv/onboarding')}>
                <Text style={styles.footerColLink}>Set up school</Text>
              </Pressable>
              <Pressable onPress={() => openUrl('mailto:care@nutrikitchen.cv')}>
                <Text style={styles.footerColLink}>Contact</Text>
              </Pressable>
              <Pressable onPress={() => openUrl('https://nutrikitchen.cv')}>
                <Text style={styles.footerColLink}>Privacy &amp; Terms</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.legalBlock}>
            <Text style={styles.legalLine}>
              {'\u00A9'} 2027 NutriKitchen {'\u00B7'} Ricoz Innovation (FIRSTRICOZ PRIVATE LIMITED).
            </Text>
            <Text style={styles.legalMuted}>
              CIN: U72900DL2021PTC384199 {'\u00B7'} Lodha Signet 1, Unit 815, Premier Colony Ground, Manpada, Kalyan
            </Text>
          </View>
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
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
    backgroundColor: 'rgba(10, 10, 11, 0.86)',
    zIndex: 10,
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
  navLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  navLinkText: {
    color: Theme.textSecondary,
    fontSize: 12.5,
    fontWeight: '600',
  },
  navLoginBtn: {
    backgroundColor: Theme.mint,
    borderRadius: Radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  navLoginText: {
    color: Theme.onMint,
    fontSize: 12,
    fontWeight: '800',
  },
  scrollContent: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.five,
    gap: 28,
  },
  heroBlock: {
    gap: 14,
    paddingTop: 10,
  },
  previewPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(18, 18, 22, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(92, 230, 165, 0.28)',
    borderRadius: Radius.pill,
    paddingHorizontal: 13,
    paddingVertical: 6,
  },
  previewPillText: {
    color: Theme.text,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  heroTitle: {
    color: Theme.text,
    fontFamily: Fonts?.serif,
    fontSize: 52,
    lineHeight: 56,
    fontWeight: '700',
    letterSpacing: -1.1,
  },
  heroMint: {
    color: Theme.mint,
  },
  heroSubtitle: {
    color: '#c4c4cc',
    fontSize: 16.5,
    lineHeight: 24,
  },
  ctaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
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
    backgroundColor: 'rgba(20, 20, 24, 0.94)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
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
    borderBottomColor: 'rgba(255, 255, 255, 0.35)',
    paddingBottom: 2,
  },
  staffTextLinkLabel: {
    color: '#d4d4d8',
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
    borderColor: 'rgba(92, 230, 165, 0.24)',
    borderTopColor: 'rgba(92, 230, 165, 0.42)',
    backgroundColor: 'rgba(13, 13, 16, 0.96)',
    overflow: 'hidden',
    shadowColor: Theme.mint,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 10,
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
    backgroundColor: '#101013',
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
    backgroundColor: Theme.surfaceElevated,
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
    borderColor: 'rgba(255, 255, 255, 0.08)',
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
    fontSize: 22,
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
    borderColor: 'rgba(255, 255, 255, 0.08)',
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
    fontSize: 12.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  sparkContainer: {
    width: '100%',
    height: 60,
    marginTop: 2,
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
    backgroundColor: '#101013',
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
  sectionBlock: {
    gap: 12,
  },
  sectionHead: {
    gap: 4,
  },
  eyebrow: {
    color: Theme.textMuted,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  eyebrowMint: {
    color: Theme.mint,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  sectionTitle: {
    color: Theme.text,
    fontFamily: Fonts?.serif,
    fontSize: 27,
    lineHeight: 32,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  sectionSub: {
    color: Theme.textSecondary,
    fontSize: 13.5,
    lineHeight: 20,
  },
  modulesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  moduleCardOuter: {
    width: '48.3%',
    flexGrow: 1,
  },
  moduleCard: {
    flex: 1,
    backgroundColor: 'rgba(18, 18, 22, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderTopColor: 'rgba(255, 255, 255, 0.16)',
    borderRadius: Radius.lg,
    padding: 13,
    gap: 7,
    minHeight: 146,
  },
  moduleTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  modIconBox: {
    width: 32,
    height: 32,
    borderRadius: Radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modTag: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  modTitle: {
    color: Theme.text,
    fontSize: 14,
    fontWeight: '800',
    marginTop: 2,
  },
  modDesc: {
    color: Theme.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  exploreBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderWidth: 1,
    borderColor: Theme.mintBorder,
    backgroundColor: Theme.mintMuted,
    borderRadius: Radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  exploreBtnText: {
    color: Theme.mint,
    fontSize: 12.5,
    fontWeight: '700',
  },
  timelineCard: {
    position: 'relative',
    backgroundColor: 'rgba(18, 18, 22, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.09)',
    borderTopColor: 'rgba(92, 230, 165, 0.25)',
    borderRadius: Radius.lg,
    padding: 16,
  },
  timelineRail: {
    position: 'absolute',
    left: 33,
    top: 32,
    bottom: 32,
    width: 1.5,
    backgroundColor: 'rgba(92, 230, 165, 0.28)',
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  stepGap: {
    marginTop: 18,
  },
  stepBadge: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#0e1e16',
    borderWidth: 1,
    borderColor: Theme.mintBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBadgeText: {
    color: Theme.mint,
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  stepBody: {
    flex: 1,
    gap: 3,
  },
  stepTitle: {
    color: Theme.text,
    fontSize: 14.5,
    fontWeight: '800',
  },
  stepDesc: {
    color: Theme.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
  },
  aboutCard: {
    backgroundColor: 'rgba(18, 18, 22, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.09)',
    borderTopColor: 'rgba(255, 255, 255, 0.16)',
    borderRadius: Radius.lg,
    padding: 16,
    gap: 8,
  },
  aboutBody: {
    color: Theme.textSecondary,
    fontSize: 13.5,
    lineHeight: 20,
  },
  aboutMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  mailChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: Theme.mintBorder,
    backgroundColor: Theme.mintMuted,
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  mailChipText: {
    color: Theme.mint,
    fontSize: 12,
    fontWeight: '700',
  },
  versionText: {
    color: Theme.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  updatesCard: {
    backgroundColor: 'rgba(16, 22, 19, 0.94)',
    borderWidth: 1,
    borderColor: Theme.mintBorder,
    borderRadius: Radius.lg,
    padding: 15,
    gap: 8,
  },
  updatesHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 2,
  },
  updateRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    paddingTop: 8,
  },
  updateBorder: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(92, 230, 165, 0.14)',
  },
  updateDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Theme.mint,
    marginTop: 6,
  },
  updateText: {
    flex: 1,
    color: '#d9f5e6',
    fontSize: 12.5,
    lineHeight: 18,
  },
  faqCard: {
    backgroundColor: 'rgba(18, 18, 22, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.09)',
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  faqItem: {
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 8,
  },
  faqBorder: {
    borderTopWidth: 1,
    borderTopColor: Theme.border,
  },
  faqHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  faqQ: {
    flex: 1,
    color: Theme.text,
    fontSize: 13.5,
    fontWeight: '700',
  },
  faqA: {
    color: Theme.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
  },
  bottomCta: {
    backgroundColor: 'rgba(14, 24, 19, 0.95)',
    borderWidth: 1,
    borderColor: Theme.mintBorder,
    borderRadius: Radius.lg,
    padding: 18,
    gap: 10,
  },
  bottomCtaTitle: {
    color: Theme.text,
    fontFamily: Fonts?.serif,
    fontSize: 24,
    lineHeight: 29,
    fontWeight: '700',
  },
  bottomCtaSub: {
    color: Theme.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
    paddingTop: 22,
    gap: 14,
  },
  footerBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  footerWordmark: {
    color: Theme.text,
    fontFamily: Fonts?.serif,
    fontSize: 20,
    fontWeight: '700',
  },
  footerBlurb: {
    color: Theme.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
  },
  footerLinksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  footerLinkMint: {
    color: Theme.mint,
    fontSize: 12.5,
    fontWeight: '700',
  },
  footerLink: {
    color: Theme.textSecondary,
    fontSize: 12.5,
    fontWeight: '600',
  },
  footerSep: {
    color: Theme.textMuted,
  },
  footerCols: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 20,
    paddingTop: 4,
  },
  footerCol: {
    minWidth: 96,
    gap: 7,
  },
  footerColHead: {
    color: Theme.textMuted,
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.9,
    marginBottom: 2,
  },
  footerColLink: {
    color: '#d4d4d8',
    fontSize: 12.5,
  },
  legalBlock: {
    borderTopWidth: 1,
    borderTopColor: Theme.border,
    paddingTop: 12,
    gap: 4,
  },
  legalLine: {
    color: Theme.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
  },
  legalMuted: {
    color: Theme.textMuted,
    fontSize: 11,
    lineHeight: 16,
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