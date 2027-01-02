import * as SplashScreen from 'expo-splash-screen';
import React, { useEffect, useState } from 'react';
import {
  LayoutChangeEvent,
  Pressable,
  PressableProps,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { Fonts, Radius, Theme } from '@/constants/theme';

/**
 * NutriKitchen "N" emblem matching the web brand mark.
 * Pure View + Text (no SVG LinearGradient / useId) to stay SSR hydration-safe.
 */
export function NutriKitchenMark({
  size = 72,
  variant = 'solid',
  glow = false,
}: {
  size?: number;
  variant?: 'solid' | 'subtle';
  glow?: boolean;
}) {
  const isSolid = variant === 'solid';
  const radius = Math.max(6, Math.round(size * 0.24));
  const fontSize = Math.max(12, Math.round(size * 0.52));

  return (
    <View
      style={[
        styles.markBase,
        glow && styles.markGlow,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: isSolid ? Theme.mint : '#0c1f16',
          borderColor: isSolid ? 'rgba(255, 255, 255, 0.28)' : Theme.mintBorder,
          borderWidth: size >= 40 ? 1.5 : 1,
        },
      ]}
    >
      <View
        pointerEvents="none"
        style={[
          styles.markSheen,
          {
            borderTopLeftRadius: radius,
            borderTopRightRadius: radius,
            backgroundColor: isSolid
              ? 'rgba(255, 255, 255, 0.22)'
              : 'rgba(92, 230, 165, 0.14)',
          },
        ]}
      />
      <Text
        style={[
          styles.markLetter,
          {
            fontSize,
            lineHeight: Math.round(fontSize * 1.08),
            color: isSolid ? Theme.onMint : Theme.mint,
          },
        ]}
      >
        N
      </Text>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/*  Deterministic Starfield, Grid & 2 Animated Horizontal Lines               */
/* -------------------------------------------------------------------------- */

interface StarSpec {
  id: string;
  left: `${number}%`;
  top: `${number}%`;
  size: number;
  color: string;
  layer: 0 | 1 | 2;
}

const STARS: readonly StarSpec[] = [
  { id: 's01', left: '4%', top: '7%', size: 2, color: '#f4f4f5', layer: 0 },
  { id: 's02', left: '13%', top: '12%', size: 1.5, color: '#c8f7df', layer: 1 },
  { id: 's03', left: '24%', top: '5%', size: 2.2, color: '#ffffff', layer: 2 },
  { id: 's04', left: '36%', top: '14%', size: 1.5, color: '#a1a1aa', layer: 0 },
  { id: 's05', left: '49%', top: '9%', size: 2.5, color: '#5ce6a5', layer: 1 },
  { id: 's06', left: '61%', top: '4%', size: 1.8, color: '#f4f4f5', layer: 2 },
  { id: 's07', left: '74%', top: '11%', size: 2.2, color: '#dcfce7', layer: 0 },
  { id: 's08', left: '88%', top: '6%', size: 1.6, color: '#ffffff', layer: 1 },
  { id: 's09', left: '95%', top: '15%', size: 2, color: '#5ce6a5', layer: 2 },
  { id: 's10', left: '8%', top: '24%', size: 1.6, color: '#d4d4d8', layer: 2 },
  { id: 's11', left: '19%', top: '29%', size: 2.4, color: '#5ce6a5', layer: 0 },
  { id: 's12', left: '31%', top: '22%', size: 1.5, color: '#f4f4f5', layer: 1 },
  { id: 's13', left: '44%', top: '27%', size: 1.8, color: '#ffffff', layer: 2 },
  { id: 's14', left: '56%', top: '21%', size: 2, color: '#a7f3d0', layer: 0 },
  { id: 's15', left: '68%', top: '26%', size: 1.5, color: '#f4f4f5', layer: 1 },
  { id: 's16', left: '81%', top: '23%', size: 2.2, color: '#ffffff', layer: 2 },
  { id: 's17', left: '92%', top: '31%', size: 1.7, color: '#d4d4d8', layer: 0 },
  { id: 's18', left: '6%', top: '41%', size: 2.2, color: '#ffffff', layer: 1 },
  { id: 's19', left: '16%', top: '46%', size: 1.5, color: '#5ce6a5', layer: 2 },
  { id: 's20', left: '28%', top: '39%', size: 2, color: '#e4e4e7', layer: 0 },
  { id: 's21', left: '41%', top: '44%', size: 1.6, color: '#c8f7df', layer: 1 },
  { id: 's22', left: '53%', top: '37%', size: 2.4, color: '#ffffff', layer: 2 },
  { id: 's23', left: '66%', top: '43%', size: 1.5, color: '#a1a1aa', layer: 0 },
  { id: 's24', left: '78%', top: '38%', size: 2.1, color: '#5ce6a5', layer: 1 },
  { id: 's25', left: '89%', top: '47%', size: 1.8, color: '#ffffff', layer: 2 },
  { id: 's26', left: '3%', top: '57%', size: 1.6, color: '#d4d4d8', layer: 0 },
  { id: 's27', left: '14%', top: '62%', size: 2.3, color: '#a7f3d0', layer: 1 },
  { id: 's28', left: '26%', top: '55%', size: 1.5, color: '#ffffff', layer: 2 },
  { id: 's29', left: '39%', top: '64%', size: 2, color: '#f4f4f5', layer: 0 },
  { id: 's30', left: '51%', top: '59%', size: 1.6, color: '#5ce6a5', layer: 1 },
  { id: 's31', left: '64%', top: '54%', size: 2.2, color: '#ffffff', layer: 2 },
  { id: 's32', left: '76%', top: '61%', size: 1.6, color: '#e4e4e7', layer: 0 },
  { id: 's33', left: '87%', top: '56%', size: 2.4, color: '#dcfce7', layer: 1 },
  { id: 's34', left: '96%', top: '66%', size: 1.5, color: '#f4f4f5', layer: 2 },
  { id: 's35', left: '10%', top: '76%', size: 2.1, color: '#ffffff', layer: 1 },
  { id: 's36', left: '23%', top: '82%', size: 1.6, color: '#5ce6a5', layer: 0 },
  { id: 's37', left: '35%', top: '78%', size: 2.4, color: '#f4f4f5', layer: 2 },
  { id: 's38', left: '48%', top: '85%', size: 1.6, color: '#a7f3d0', layer: 1 },
  { id: 's39', left: '60%', top: '74%', size: 2, color: '#ffffff', layer: 0 },
  { id: 's40', left: '73%', top: '81%', size: 1.8, color: '#5ce6a5', layer: 2 },
  { id: 's41', left: '85%', top: '77%', size: 2.2, color: '#ffffff', layer: 1 },
  { id: 's42', left: '93%', top: '89%', size: 1.7, color: '#d4d4d8', layer: 0 },
];

const SPARKLES = [
  { id: 'sp1', left: '17%', top: '14%', size: 12, duration: 2800, delay: 0, color: '#86efac' },
  { id: 'sp2', left: '79%', top: '16%', size: 14, duration: 3400, delay: 700, color: '#f4f4f5' },
  { id: 'sp3', left: '90%', top: '39%', size: 11, duration: 3100, delay: 1400, color: '#5ce6a5' },
  { id: 'sp4', left: '11%', top: '52%', size: 13, duration: 3700, delay: 400, color: '#ffffff' },
  { id: 'sp5', left: '67%', top: '71%', size: 12, duration: 2900, delay: 1100, color: '#86efac' },
  { id: 'sp6', left: '33%', top: '88%', size: 11, duration: 3500, delay: 1800, color: '#ffffff' },
] as const;

const GRID_V_LINES = ['10%', '22%', '34%', '46%', '58%', '70%', '82%', '94%'] as const;
const GRID_H_LINES = ['10%', '22%', '34%', '46%', '58%', '70%', '82%', '94%'] as const;

const GRID_DOTS = [
  { left: '22%', top: '22%' },
  { left: '46%', top: '34%' },
  { left: '70%', top: '22%' },
  { left: '34%', top: '58%' },
  { left: '82%', top: '46%' },
  { left: '58%', top: '70%' },
] as const;

const VERTICAL_BEAMS = [
  { id: 'vb1', left: '22%', height: 180, duration: 4800, delay: 0, opacity: 0.78 },
  { id: 'vb2', left: '46%', height: 220, duration: 6000, delay: 1300, opacity: 0.9 },
  { id: 'vb3', left: '70%', height: 165, duration: 5400, delay: 650, opacity: 0.72 },
  { id: 'vb4', left: '82%', height: 195, duration: 6600, delay: 2100, opacity: 0.68 },
] as const;

function TwinkleSparkle({
  left,
  top,
  size,
  duration,
  delay,
  color,
}: (typeof SPARKLES)[number]) {
  const pulse = useSharedValue(0.25);

  useEffect(() => {
    pulse.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1, { duration: duration / 2, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.2, { duration: duration / 2, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        false
      )
    );
  }, [delay, duration, pulse]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: pulse.value,
    transform: [{ scale: 0.72 + pulse.value * 0.42 }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.sparkleWrap,
        { left, top, width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2 },
        animStyle,
      ]}
    >
      <View
        style={{
          position: 'absolute',
          width: size,
          height: 1.5,
          borderRadius: 1,
          backgroundColor: color,
        }}
      />
      <View
        style={{
          position: 'absolute',
          width: 1.5,
          height: size,
          borderRadius: 1,
          backgroundColor: color,
        }}
      />
      <View
        style={{
          width: 3.5,
          height: 3.5,
          borderRadius: 2,
          backgroundColor: '#ffffff',
        }}
      />
    </Animated.View>
  );
}

function VerticalBeamStreak({
  left,
  height,
  duration,
  delay,
  opacity,
  containerHeight,
}: (typeof VERTICAL_BEAMS)[number] & { containerHeight: number }) {
  const translateY = useSharedValue(-height - 40);

  useEffect(() => {
    if (containerHeight <= 0) return;
    translateY.value = -height - 40;
    translateY.value = withDelay(
      delay,
      withRepeat(
        withTiming(containerHeight + 60, { duration, easing: Easing.linear }),
        -1,
        false
      )
    );
  }, [containerHeight, delay, duration, height, translateY]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  if (containerHeight <= 0) return null;

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.vBeamWrap, { left, height, opacity }, animStyle]}
    >
      <View style={styles.vBeamAura} />
      <View style={styles.vBeamCore} />
      <View style={styles.vBeamHead} />
    </Animated.View>
  );
}

/**
 * One of the 2 signature animated horizontal glowing lines sweeping across Obsidian.
 */
function HorizontalSweepLine({
  topPct,
  direction,
  width,
  duration,
  delay,
  intensity = 1,
}: {
  topPct: `${number}%`;
  direction: 'ltr' | 'rtl';
  width: number;
  duration: number;
  delay: number;
  intensity?: number;
}) {
  const beamWidth = Math.max(150, Math.min(280, Math.round(width * 0.42)));
  const startX = direction === 'ltr' ? -beamWidth - 40 : width + 40;
  const endX = direction === 'ltr' ? width + 40 : -beamWidth - 40;
  const translateX = useSharedValue(startX);

  useEffect(() => {
    if (width <= 0) return;
    translateX.value = startX;
    translateX.value = withDelay(
      delay,
      withRepeat(
        withTiming(endX, { duration, easing: Easing.linear }),
        -1,
        false
      )
    );
  }, [delay, duration, endX, startX, translateX, width]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <View pointerEvents="none" style={[styles.hRail, { top: topPct, opacity: intensity }]}>
      <View style={styles.hRailHairline} />
      {width > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.hBeamWrap,
            {
              width: beamWidth,
              flexDirection: direction === 'ltr' ? 'row' : 'row-reverse',
            },
            animStyle,
          ]}
        >
          <View style={styles.hBeamTailFar} />
          <View style={styles.hBeamTailMid} />
          <View style={styles.hBeamCore} />
          <View style={styles.hBeamHead} />
        </Animated.View>
      ) : null}
    </View>
  );
}

function StarfieldLayer({ intensity = 1 }: { intensity?: number }) {
  const layer0 = useSharedValue(0.32);
  const layer1 = useSharedValue(0.88);
  const layer2 = useSharedValue(0.5);

  useEffect(() => {
    layer0.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.22, { duration: 1500, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
    layer1.value = withRepeat(
      withSequence(
        withTiming(0.25, { duration: 1950, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.95, { duration: 1950, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
    layer2.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 2400, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.18, { duration: 2400, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
  }, [layer0, layer1, layer2]);

  const l0Style = useAnimatedStyle(() => ({ opacity: layer0.value * intensity }));
  const l1Style = useAnimatedStyle(() => ({ opacity: layer1.value * intensity }));
  const l2Style = useAnimatedStyle(() => ({ opacity: layer2.value * intensity }));

  const renderLayer = (layerIdx: 0 | 1 | 2, styleObj: StyleProp<ViewStyle>) => (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styleObj]}>
      {STARS.filter((s) => s.layer === layerIdx).map((s) => (
        <View
          key={s.id}
          style={{
            position: 'absolute',
            left: s.left,
            top: s.top,
            width: s.size,
            height: s.size,
            borderRadius: s.size,
            backgroundColor: s.color,
            shadowColor: s.color,
            shadowOffset: { width: 0, height: 0 },
            shadowOpacity: 0.9,
            shadowRadius: 3,
          }}
        />
      ))}
    </Animated.View>
  );

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {renderLayer(0, l0Style)}
      {renderLayer(1, l1Style)}
      {renderLayer(2, l2Style)}
      {SPARKLES.map((sp) => (
        <View
          key={sp.id}
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { opacity: intensity }]}
        >
          <TwinkleSparkle {...sp} />
        </View>
      ))}
    </View>
  );
}

/**
 * Full Jet Matte Obsidian backdrop: layered emerald aurora glows, crisp grid,
 * twinkling starfield, 4-point sparkles, vertical light beams, and 2 signature
 * animated horizontal sweep lines.
 */
export function AnimatedGridBackground() {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const aurora = useSharedValue(0.65);

  useEffect(() => {
    aurora.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 4200, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.6, { duration: 4200, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
  }, [aurora]);

  const auroraStyle = useAnimatedStyle(() => ({
    opacity: aurora.value,
    transform: [{ scale: 0.96 + aurora.value * 0.08 }],
  }));

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    const h = Math.round(e.nativeEvent.layout.height);
    if (w !== size.width || h !== size.height) {
      setSize({ width: w, height: h });
    }
  };

  return (
    <View pointerEvents="none" onLayout={handleLayout} style={styles.gridRoot}>
      {/* Multi-layered emerald aurora halos */}
      <Animated.View pointerEvents="none" style={[styles.auroraTopOuter, auroraStyle]} />
      <Animated.View pointerEvents="none" style={[styles.auroraTopCore, auroraStyle]} />
      <View pointerEvents="none" style={styles.auroraRightOuter} />
      <View pointerEvents="none" style={styles.auroraBottomLeft} />

      {/* Crisp subtle grid */}
      {GRID_V_LINES.map((pct) => (
        <View key={`v-${pct}`} style={[styles.gridV, { left: pct }]} />
      ))}
      {GRID_H_LINES.map((pct) => (
        <View key={`h-${pct}`} style={[styles.gridH, { top: pct }]} />
      ))}
      {GRID_DOTS.map((d) => (
        <View
          key={`d-${d.left}-${d.top}`}
          style={[styles.gridDot, { left: d.left, top: d.top }]}
        />
      ))}

      {/* Twinkling multi-layer starfield + sparkles */}
      <StarfieldLayer intensity={1} />

      {/* 2 Signature animated horizontal sweep lines */}
      <HorizontalSweepLine
        topPct="24%"
        direction="ltr"
        width={size.width}
        duration={5200}
        delay={0}
        intensity={1}
      />
      <HorizontalSweepLine
        topPct="68%"
        direction="rtl"
        width={size.width}
        duration={6400}
        delay={900}
        intensity={0.92}
      />

      {/* Glowing vertical light trails */}
      {VERTICAL_BEAMS.map((beam) => (
        <VerticalBeamStreak key={beam.id} {...beam} containerHeight={size.height} />
      ))}
    </View>
  );
}

/**
 * Subtle non-interactive Obsidian stars + 2 animated horizontal lines overlay
 * applied globally across authenticated & login screens for brand continuity.
 */
export function ObsidianAmbientOverlay() {
  const [size, setSize] = useState({ width: 0, height: 0 });

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    const h = Math.round(e.nativeEvent.layout.height);
    if (w !== size.width || h !== size.height) {
      setSize({ width: w, height: h });
    }
  };

  return (
    <View pointerEvents="none" onLayout={handleLayout} style={styles.ambientRoot}>
      <StarfieldLayer intensity={0.42} />
      <HorizontalSweepLine
        topPct="22%"
        direction="ltr"
        width={size.width}
        duration={6200}
        delay={300}
        intensity={0.45}
      />
      <HorizontalSweepLine
        topPct="78%"
        direction="rtl"
        width={size.width}
        duration={7400}
        delay={1500}
        intensity={0.42}
      />
    </View>
  );
}

/**
 * Animated splash/launch reveal synced to auth hydration.
 */
export function NutriSplashOverlay({ ready }: { ready: boolean }) {
  const [visible, setVisible] = useState(true);
  const [exiting, setExiting] = useState(false);

  const overlayOpacity = useSharedValue(1);
  const logoScale = useSharedValue(0.84);
  const logoOpacity = useSharedValue(0);
  const ringScale = useSharedValue(0.92);
  const ringOpacity = useSharedValue(0.5);
  const shimmerX = useSharedValue(-64);

  useEffect(() => {
    logoOpacity.value = withTiming(1, {
      duration: 420,
      easing: Easing.out(Easing.cubic),
    });
    logoScale.value = withSpring(1, { damping: 14, stiffness: 140 });

    ringScale.value = withRepeat(
      withSequence(
        withTiming(1.22, { duration: 920, easing: Easing.out(Easing.quad) }),
        withTiming(0.92, { duration: 920, easing: Easing.in(Easing.quad) })
      ),
      -1,
      false
    );
    ringOpacity.value = withRepeat(
      withSequence(
        withTiming(0.14, { duration: 920, easing: Easing.out(Easing.quad) }),
        withTiming(0.55, { duration: 920, easing: Easing.in(Easing.quad) })
      ),
      -1,
      false
    );
    shimmerX.value = withRepeat(
      withTiming(140, { duration: 980, easing: Easing.inOut(Easing.cubic) }),
      -1,
      false
    );
  }, [logoOpacity, logoScale, ringOpacity, ringScale, shimmerX]);

  useEffect(() => {
    if (!ready) return;
    const enterTimer = setTimeout(() => {
      setExiting(true);
      overlayOpacity.value = withTiming(0, {
        duration: 420,
        easing: Easing.out(Easing.cubic),
      });
      logoScale.value = withTiming(1.08, {
        duration: 420,
        easing: Easing.out(Easing.cubic),
      });
    }, 480);

    const unmountTimer = setTimeout(() => {
      setVisible(false);
    }, 950);

    return () => {
      clearTimeout(enterTimer);
      clearTimeout(unmountTimer);
    };
  }, [ready, overlayOpacity, logoScale]);

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
  }));

  const logoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }],
  }));

  const ringStyle = useAnimatedStyle(() => ({
    opacity: ringOpacity.value,
    transform: [{ scale: ringScale.value }],
  }));

  const shimmerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shimmerX.value }],
  }));

  if (!visible) return null;

  return (
    <Animated.View
      pointerEvents={exiting ? 'none' : 'auto'}
      onLayout={() => {
        SplashScreen.hideAsync().catch(() => {});
      }}
      style={[styles.splashOverlay, overlayStyle]}
    >
      <AnimatedGridBackground />
      <View style={styles.splashCenter}>
        <View style={styles.markWrap}>
          <Animated.View style={[styles.glowRingOuter, ringStyle]} />
          <Animated.View style={[styles.glowRing, ringStyle]} />
          <Animated.View style={logoStyle}>
            <NutriKitchenMark size={86} variant="solid" glow />
          </Animated.View>
        </View>

        <Animated.View style={[styles.brandTextWrap, logoStyle]}>
          <Text style={styles.brandTitle}>
            <Text style={styles.brandMint}>Nutri</Text>Kitchen
          </Text>
          <Text style={styles.brandSubtitle}>
            K-12 meal planning, stock alerts, and daily waste logs.
          </Text>
        </Animated.View>

        <View style={styles.shimmerTrack}>
          <Animated.View style={[styles.shimmerBar, shimmerStyle]} />
        </View>
      </View>
    </Animated.View>
  );
}

/**
 * Staggered entrance wrapper for cards, KPI blocks, and list items.
 */
export function FadeInSection({
  children,
  delay = 0,
  duration = 400,
  offsetY = 16,
  style,
}: {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  offsetY?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(
      delay,
      withTiming(1, { duration, easing: Easing.out(Easing.cubic) })
    );
  }, [delay, duration, progress]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * offsetY }],
  }));

  return <Animated.View style={[style, animStyle]}>{children}</Animated.View>;
}

/**
 * Pressable card/button with tactile spring feedback.
 */
export function AnimatedPressCard({
  children,
  style,
  scaleTo = 0.972,
  onPressIn,
  onPressOut,
  ...rest
}: Omit<PressableProps, 'style'> & {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
}) {
  const scale = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Pressable
      {...rest}
      onPressIn={(e) => {
        scale.value = withSpring(scaleTo, { damping: 18, stiffness: 320 });
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.value = withSpring(1, { damping: 14, stiffness: 260 });
        onPressOut?.(e);
      }}
    >
      <Animated.View style={[style, animStyle]}>{children}</Animated.View>
    </Pressable>
  );
}

/**
 * Primary mint CTA button with a sleek periodic diagonal sheen sweep.
 */
export function ShimmerCta({
  children,
  onPress,
  style,
  disabled = false,
}: {
  children: React.ReactNode;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
}) {
  const [btnW, setBtnW] = useState(0);
  const sheenX = useSharedValue(-80);

  useEffect(() => {
    if (btnW <= 0) return;
    sheenX.value = -80;
    sheenX.value = withRepeat(
      withSequence(
        withTiming(btnW + 80, { duration: 950, easing: Easing.inOut(Easing.ease) }),
        withDelay(2200, withTiming(-80, { duration: 0 }))
      ),
      -1,
      false
    );
  }, [btnW, sheenX]);

  const sheenStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: sheenX.value }, { skewX: '-22deg' }],
  }));

  return (
    <AnimatedPressCard
      disabled={disabled}
      onPress={onPress}
      scaleTo={0.96}
      onLayout={(e) => {
        const w = Math.round(e.nativeEvent.layout.width);
        if (w !== btnW) setBtnW(w);
      }}
      style={[styles.shimmerCta, style]}
    >
      {btnW > 0 ? (
        <Animated.View pointerEvents="none" style={[styles.ctaSheen, sheenStyle]} />
      ) : null}
      {children}
    </AnimatedPressCard>
  );
}

/**
 * Subtle pulsing live status indicator dot.
 */
export function PulseDot({
  color = Theme.mint,
  size = 8,
}: {
  color?: string;
  size?: number;
}) {
  const pulse = useSharedValue(0);

  useEffect(() => {
    pulse.value = withRepeat(
      withTiming(1, { duration: 1500, easing: Easing.out(Easing.cubic) }),
      -1,
      false
    );
  }, [pulse]);

  const haloStyle = useAnimatedStyle(() => ({
    opacity: (1 - pulse.value) * 0.65,
    transform: [{ scale: 1 + pulse.value * 1.65 }],
  }));

  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Animated.View
        style={[
          {
            position: 'absolute',
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: color,
          },
          haloStyle,
        ]}
      />
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

/**
 * Pulsing dark-mode skeleton placeholder card for loading states.
 */
export function SkeletonCard({
  height = 84,
  style,
}: {
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const opacity = useSharedValue(0.45);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.85, { duration: 700, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.45, { duration: 700, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
  }, [opacity]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View style={[styles.skeleton, { height }, style, animStyle]} />
  );
}

/**
 * Animated horizontal progress bar row for breakdowns/sources.
 */
export function AnimatedProgressRow({
  label,
  value,
  maxValue,
  valueText,
  color = Theme.mint,
  delay = 0,
  borderTop = false,
}: {
  label: string;
  value: number;
  maxValue: number;
  valueText?: string;
  color?: string;
  delay?: number;
  borderTop?: boolean;
}) {
  const [trackW, setTrackW] = useState(0);
  const progress = useSharedValue(0);
  const ratio =
    maxValue > 0 ? Math.min(1, Math.max(value > 0 ? 0.05 : 0, value / maxValue)) : 0;

  useEffect(() => {
    progress.value = 0;
    progress.value = withDelay(
      delay,
      withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) })
    );
  }, [delay, progress, value, maxValue]);

  const barStyle = useAnimatedStyle(() => ({
    width: trackW * ratio * progress.value,
  }));

  return (
    <View style={[styles.progRow, borderTop && styles.progRowBorder]}>
      <View style={styles.progTop}>
        <Text style={styles.progLabel} numberOfLines={1}>
          {label}
        </Text>
        <Text style={[styles.progVal, { color }]}>
          {valueText ?? value.toLocaleString('en-IN')}
        </Text>
      </View>
      <View
        style={styles.progTrack}
        onLayout={(e) => setTrackW(e.nativeEvent.layout.width)}
      >
        <Animated.View
          style={[styles.progFill, { backgroundColor: color }, barStyle]}
        />
      </View>
    </View>
  );
}

export interface BarChartDatum {
  key: string;
  label: string;
  value: number;
  secondaryValue?: number;
  primaryLabel?: string;
  secondaryLabel?: string;
  tooltipTitle?: string;
}

function AnimatedSingleBar({
  heightPx,
  widthPx,
  color,
  delay,
  dimmed,
}: {
  heightPx: number;
  widthPx: number;
  color: string;
  delay: number;
  dimmed: boolean;
}) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = 0;
    progress.value = withDelay(
      delay,
      withTiming(1, { duration: 500, easing: Easing.out(Easing.cubic) })
    );
  }, [delay, heightPx, progress]);

  const animStyle = useAnimatedStyle(() => ({
    height: heightPx * progress.value,
    opacity: dimmed ? 0.38 : 1,
  }));

  return (
    <Animated.View
      style={[
        {
          width: widthPx,
          borderTopLeftRadius: 5,
          borderTopRightRadius: 5,
          backgroundColor: color,
        },
        animStyle,
      ]}
    />
  );
}

/**
 * Interactive tappable bar chart with animated bar growth and live tooltip readout.
 */
export function AnimatedBarChart({
  data,
  height = 132,
  primaryColor = Theme.mint,
  secondaryColor = Theme.sky,
  primaryLegend = 'Primary',
  secondaryLegend,
  emptyText = 'No data in this window.',
}: {
  data: BarChartDatum[];
  height?: number;
  primaryColor?: string;
  secondaryColor?: string;
  primaryLegend?: string;
  secondaryLegend?: string;
  emptyText?: string;
}) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const hasSecondary =
    Boolean(secondaryLegend) || data.some((d) => d.secondaryValue !== undefined);

  useEffect(() => {
    if (data.length === 0) {
      setSelectedKey(null);
      return;
    }
    const stillExists = data.some((d) => d.key === selectedKey);
    if (!stillExists) {
      setSelectedKey(data[data.length - 1].key);
    }
  }, [data, selectedKey]);

  if (data.length === 0) {
    return (
      <View style={styles.chartEmpty}>
        <Text style={styles.chartEmptyText}>{emptyText}</Text>
      </View>
    );
  }

  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.value, d.secondaryValue ?? 0))
  );
  const selected = data.find((d) => d.key === selectedKey) ?? data[data.length - 1];
  const barWidth = hasSecondary ? 10 : 18;
  const colWidth = hasSecondary ? 44 : 40;

  return (
    <View style={styles.chartCard}>
      <View style={styles.chartHeader}>
        <View style={styles.tooltipBox}>
          <Text style={styles.tooltipTitle}>
            {selected.tooltipTitle ?? selected.label}
          </Text>
          <Text style={styles.tooltipMeta}>
            {selected.primaryLabel ?? primaryLegend}:{' '}
            <Text style={{ color: primaryColor, fontWeight: '800' }}>
              {selected.value}
            </Text>
            {hasSecondary && selected.secondaryValue !== undefined ? (
              <>
                {'  \u00B7  '}
                {selected.secondaryLabel ?? secondaryLegend ?? 'Secondary'}:{' '}
                <Text style={{ color: secondaryColor, fontWeight: '800' }}>
                  {selected.secondaryValue}
                </Text>
              </>
            ) : null}
          </Text>
        </View>

        <View style={styles.legendCol}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: primaryColor }]} />
            <Text style={styles.legendText}>{primaryLegend}</Text>
          </View>
          {hasSecondary && secondaryLegend ? (
            <View style={styles.legendItem}>
              <View
                style={[styles.legendDot, { backgroundColor: secondaryColor }]}
              />
              <Text style={styles.legendText}>{secondaryLegend}</Text>
            </View>
          ) : null}
        </View>
      </View>

      <View style={styles.plotOuter}>
        <View pointerEvents="none" style={[styles.gridLayer, { height }]}>
          <View style={styles.gridLine} />
          <View style={styles.gridLine} />
          <View style={styles.gridLine} />
          <View style={[styles.gridLine, styles.gridLineBase]} />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.barsScroll}
        >
          {data.map((item, idx) => {
            const isSelected = item.key === selected.key;
            const pHeight = Math.max(
              item.value > 0 ? 6 : 2,
              (item.value / maxVal) * (height - 14)
            );
            const sVal = item.secondaryValue ?? 0;
            const sHeight = Math.max(
              sVal > 0 ? 6 : 2,
              (sVal / maxVal) * (height - 14)
            );

            return (
              <Pressable
                key={item.key}
                onPress={() => setSelectedKey(item.key)}
                style={[
                  styles.barCol,
                  { width: colWidth },
                  isSelected && styles.barColActive,
                ]}
              >
                <View style={[styles.barsPair, { height }]}>
                  <AnimatedSingleBar
                    heightPx={pHeight}
                    widthPx={barWidth}
                    color={primaryColor}
                    delay={Math.min(idx * 35, 350)}
                    dimmed={Boolean(selectedKey) && !isSelected}
                  />
                  {hasSecondary ? (
                    <AnimatedSingleBar
                      heightPx={sHeight}
                      widthPx={barWidth}
                      color={secondaryColor}
                      delay={Math.min(idx * 35 + 60, 420)}
                      dimmed={Boolean(selectedKey) && !isSelected}
                    />
                  ) : null}
                </View>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.barLabel,
                    isSelected && styles.barLabelActive,
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <Text style={styles.chartHint}>Tap any bar to inspect exact counts</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  markBase: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  markSheen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '44%',
  },
  markGlow: {
    shadowColor: Theme.mint,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.48,
    shadowRadius: 18,
    elevation: 8,
  },
  markLetter: {
    fontWeight: '900',
    fontFamily: Fonts?.sans,
    includeFontPadding: false,
  },
  gridRoot: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
    backgroundColor: Theme.background,
  },
  ambientRoot: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
    zIndex: 5,
  },
  auroraTopOuter: {
    position: 'absolute',
    width: 440,
    height: 440,
    borderRadius: 220,
    top: -190,
    left: -130,
    backgroundColor: 'rgba(92, 230, 165, 0.055)',
  },
  auroraTopCore: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    top: -90,
    left: -30,
    backgroundColor: 'rgba(92, 230, 165, 0.085)',
  },
  auroraRightOuter: {
    position: 'absolute',
    width: 360,
    height: 360,
    borderRadius: 180,
    top: 130,
    right: -170,
    backgroundColor: 'rgba(92, 230, 165, 0.05)',
  },
  auroraBottomLeft: {
    position: 'absolute',
    width: 320,
    height: 320,
    borderRadius: 160,
    bottom: -140,
    left: -100,
    backgroundColor: 'rgba(56, 189, 248, 0.035)',
  },
  gridV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: 'rgba(92, 230, 165, 0.065)',
  },
  gridH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(92, 230, 165, 0.06)',
  },
  gridDot: {
    position: 'absolute',
    width: 3,
    height: 3,
    marginLeft: -1,
    marginTop: -1,
    borderRadius: 2,
    backgroundColor: 'rgba(92, 230, 165, 0.55)',
    shadowColor: Theme.mint,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 4,
  },
  sparkleWrap: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hRail: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 6,
    justifyContent: 'center',
  },
  hRailHairline: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(92, 230, 165, 0.14)',
  },
  hBeamWrap: {
    height: 4,
    alignItems: 'center',
  },
  hBeamTailFar: {
    flex: 2,
    height: 1.5,
    backgroundColor: 'rgba(92, 230, 165, 0.16)',
  },
  hBeamTailMid: {
    flex: 2,
    height: 2,
    backgroundColor: 'rgba(92, 230, 165, 0.45)',
  },
  hBeamCore: {
    flex: 1.4,
    height: 2.2,
    backgroundColor: '#9cf6ca',
    shadowColor: Theme.mint,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.95,
    shadowRadius: 8,
  },
  hBeamHead: {
    width: 10,
    height: 3.5,
    borderRadius: 4,
    backgroundColor: '#ffffff',
    shadowColor: Theme.mint,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 10,
  },
  vBeamWrap: {
    position: 'absolute',
    top: 0,
    width: 4,
    marginLeft: -1.5,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  vBeamAura: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 3,
    backgroundColor: 'rgba(92, 230, 165, 0.14)',
    borderRadius: 3,
  },
  vBeamCore: {
    flex: 1,
    width: 1.5,
    backgroundColor: 'rgba(92, 230, 165, 0.42)',
    borderRadius: 2,
  },
  vBeamHead: {
    width: 3.5,
    height: 22,
    borderRadius: 3,
    backgroundColor: '#d9fbe9',
    shadowColor: Theme.mint,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 9,
  },
  splashOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: Theme.background,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
    elevation: 99,
  },
  splashCenter: {
    alignItems: 'center',
    gap: 18,
    paddingHorizontal: 24,
  },
  markWrap: {
    width: 124,
    height: 124,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glowRingOuter: {
    position: 'absolute',
    width: 118,
    height: 118,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: 'rgba(92, 230, 165, 0.35)',
  },
  glowRing: {
    position: 'absolute',
    width: 102,
    height: 102,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: Theme.mint,
    backgroundColor: Theme.mintMuted,
  },
  brandTextWrap: {
    alignItems: 'center',
    gap: 6,
  },
  brandTitle: {
    color: Theme.text,
    fontFamily: Fonts?.serif,
    fontSize: 32,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  brandMint: {
    color: Theme.mint,
  },
  brandSubtitle: {
    color: Theme.textSecondary,
    fontSize: 12.5,
    textAlign: 'center',
    fontWeight: '500',
  },
  shimmerTrack: {
    width: 140,
    height: 3,
    borderRadius: 999,
    backgroundColor: Theme.surfaceElevated,
    overflow: 'hidden',
    marginTop: 4,
  },
  shimmerBar: {
    width: 62,
    height: 3,
    borderRadius: 999,
    backgroundColor: Theme.mint,
  },
  shimmerCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    overflow: 'hidden',
    backgroundColor: Theme.mint,
    borderRadius: Radius.sm,
    paddingHorizontal: 18,
    paddingVertical: 12,
    shadowColor: Theme.mint,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.32,
    shadowRadius: 12,
    elevation: 6,
  },
  ctaSheen: {
    position: 'absolute',
    top: -10,
    bottom: -10,
    width: 34,
    backgroundColor: 'rgba(255, 255, 255, 0.38)',
  },
  skeleton: {
    backgroundColor: Theme.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
  },
  progRow: {
    paddingHorizontal: 13,
    paddingVertical: 11,
    gap: 7,
  },
  progRowBorder: {
    borderTopWidth: 1,
    borderTopColor: Theme.border,
  },
  progTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  progLabel: {
    color: Theme.text,
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
  },
  progVal: {
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  progTrack: {
    height: 6,
    borderRadius: Radius.pill,
    backgroundColor: Theme.background,
    borderWidth: 1,
    borderColor: Theme.border,
    overflow: 'hidden',
  },
  progFill: {
    height: '100%',
    borderRadius: Radius.pill,
  },
  chartCard: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    padding: 13,
    gap: 10,
  },
  chartEmpty: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    padding: 16,
  },
  chartEmptyText: {
    color: Theme.textMuted,
    fontSize: 12.5,
  },
  chartHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  tooltipBox: {
    flex: 1,
    backgroundColor: Theme.background,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 2,
  },
  tooltipTitle: {
    color: Theme.text,
    fontSize: 12,
    fontWeight: '700',
  },
  tooltipMeta: {
    color: Theme.textSecondary,
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
  },
  legendCol: {
    gap: 4,
    alignItems: 'flex-end',
    paddingTop: 2,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  legendText: {
    color: Theme.textMuted,
    fontSize: 10.5,
    fontWeight: '600',
  },
  plotOuter: {
    position: 'relative',
  },
  gridLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 4,
    justifyContent: 'space-between',
  },
  gridLine: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  gridLineBase: {
    backgroundColor: Theme.border,
  },
  barsScroll: {
    flexGrow: 1,
    gap: 6,
    paddingHorizontal: 2,
  },
  barCol: {
    alignItems: 'center',
    gap: 6,
    paddingTop: 4,
    paddingBottom: 4,
    borderRadius: Radius.sm,
  },
  barColActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  barsPair: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 3,
  },
  barLabel: {
    color: Theme.textMuted,
    fontSize: 10,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  barLabelActive: {
    color: Theme.text,
    fontWeight: '800',
  },
  chartHint: {
    color: Theme.textMuted,
    fontSize: 10.5,
    textAlign: 'right',
  },
});