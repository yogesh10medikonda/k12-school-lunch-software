import * as SplashScreen from 'expo-splash-screen';
import React, { useEffect, useState } from 'react';
import {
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
 * Pure View + Text (no SVG LinearGradient / useId) to prevent Web SSR hydration warnings.
 */
export function NutriKitchenMark({
  size = 72,
  variant = 'solid',
}: {
  size?: number;
  variant?: 'solid' | 'subtle';
}) {
  const isSolid = variant === 'solid';
  const radius = Math.max(6, Math.round(size * 0.24));
  const fontSize = Math.max(12, Math.round(size * 0.52));

  return (
    <View
      style={[
        styles.markBase,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: isSolid ? Theme.mint : '#0e1f17',
          borderColor: isSolid ? 'rgba(255, 255, 255, 0.2)' : Theme.mintBorder,
          borderWidth: size >= 40 ? 1.5 : 1,
        },
      ]}
    >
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

const GRID_V_LINES = ['10%', '22%', '34%', '46%', '58%', '70%', '82%', '94%'] as const;
const GRID_H_LINES = ['8%', '18%', '28%', '38%', '48%', '58%', '68%', '78%', '88%'] as const;

const GRID_DOTS = [
  { left: '22%', top: '18%' },
  { left: '46%', top: '28%' },
  { left: '70%', top: '18%' },
  { left: '34%', top: '58%' },
  { left: '82%', top: '48%' },
] as const;

const GRID_BEAMS = [
  { id: 'b1', left: '22%', height: 150, duration: 5400, delay: 0, opacity: 0.65 },
  { id: 'b2', left: '46%', height: 190, duration: 6800, delay: 1400, opacity: 0.8 },
  { id: 'b3', left: '70%', height: 130, duration: 5900, delay: 700, opacity: 0.55 },
  { id: 'b4', left: '82%', height: 165, duration: 7200, delay: 2200, opacity: 0.5 },
] as const;

function BeamStreak({
  left,
  height,
  duration,
  delay,
  opacity,
}: (typeof GRID_BEAMS)[number]) {
  const translateY = useSharedValue(-220);

  useEffect(() => {
    translateY.value = withDelay(
      delay,
      withRepeat(
        withTiming(920, { duration, easing: Easing.linear }),
        -1,
        false
      )
    );
  }, [delay, duration, translateY]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.beamWrap,
        { left, height, opacity },
        animStyle,
      ]}
    >
      <View style={styles.beamTail} />
      <View style={styles.beamHead} />
    </Animated.View>
  );
}

/**
 * Deterministic Obsidian emerald grid + drifting light beams matching the web hero.
 * Zero Math.random() / Dimensions.get() so SSR and client trees match identically.
 */
export function AnimatedGridBackground() {
  return (
    <View pointerEvents="none" style={styles.gridRoot}>
      <View style={styles.glowTopLeft} />
      <View style={styles.glowRight} />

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

      {GRID_BEAMS.map((beam) => (
        <BeamStreak key={beam.id} {...beam} />
      ))}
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
  const logoScale = useSharedValue(0.86);
  const logoOpacity = useSharedValue(0);
  const ringScale = useSharedValue(0.92);
  const ringOpacity = useSharedValue(0.45);
  const shimmerX = useSharedValue(-64);

  useEffect(() => {
    logoOpacity.value = withTiming(1, {
      duration: 420,
      easing: Easing.out(Easing.cubic),
    });
    logoScale.value = withSpring(1, { damping: 14, stiffness: 140 });

    ringScale.value = withRepeat(
      withSequence(
        withTiming(1.18, { duration: 950, easing: Easing.out(Easing.quad) }),
        withTiming(0.92, { duration: 950, easing: Easing.in(Easing.quad) })
      ),
      -1,
      false
    );
    ringOpacity.value = withRepeat(
      withSequence(
        withTiming(0.14, { duration: 950, easing: Easing.out(Easing.quad) }),
        withTiming(0.5, { duration: 950, easing: Easing.in(Easing.quad) })
      ),
      -1,
      false
    );
    shimmerX.value = withRepeat(
      withTiming(128, { duration: 1050, easing: Easing.inOut(Easing.cubic) }),
      -1,
      false
    );
  }, [logoOpacity, logoScale, ringOpacity, ringScale, shimmerX]);

  useEffect(() => {
    if (!ready) return;
    const enterTimer = setTimeout(() => {
      setExiting(true);
      overlayOpacity.value = withTiming(0, {
        duration: 400,
        easing: Easing.out(Easing.cubic),
      });
      logoScale.value = withTiming(1.06, {
        duration: 400,
        easing: Easing.out(Easing.cubic),
      });
    }, 420);

    const unmountTimer = setTimeout(() => {
      setVisible(false);
    }, 880);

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
          <Animated.View style={[styles.glowRing, ringStyle]} />
          <Animated.View style={logoStyle}>
            <NutriKitchenMark size={84} variant="solid" />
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
  duration = 380,
  offsetY = 14,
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
  scaleTo = 0.975,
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
    opacity: (1 - pulse.value) * 0.55,
    transform: [{ scale: 1 + pulse.value * 1.4 }],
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
  glowTopLeft: {
    position: 'absolute',
    width: 340,
    height: 340,
    borderRadius: 170,
    top: -120,
    left: -90,
    backgroundColor: 'rgba(92, 230, 165, 0.08)',
  },
  glowRight: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
    top: 120,
    right: -120,
    backgroundColor: 'rgba(92, 230, 165, 0.05)',
  },
  gridV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: 'rgba(92, 230, 165, 0.055)',
  },
  gridH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(92, 230, 165, 0.05)',
  },
  gridDot: {
    position: 'absolute',
    width: 3,
    height: 3,
    marginLeft: -1,
    marginTop: -1,
    borderRadius: 2,
    backgroundColor: 'rgba(92, 230, 165, 0.35)',
  },
  beamWrap: {
    position: 'absolute',
    top: 0,
    width: 2,
    marginLeft: -0.5,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  beamTail: {
    flex: 1,
    width: 1.5,
    borderRadius: 2,
    backgroundColor: 'rgba(92, 230, 165, 0.24)',
  },
  beamHead: {
    width: 4,
    height: 20,
    borderRadius: 3,
    backgroundColor: Theme.mint,
    opacity: 0.72,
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
    width: 112,
    height: 112,
    alignItems: 'center',
    justifyContent: 'center',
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
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: -0.5,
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
    width: 128,
    height: 3,
    borderRadius: 999,
    backgroundColor: Theme.surfaceElevated,
    overflow: 'hidden',
    marginTop: 4,
  },
  shimmerBar: {
    width: 56,
    height: 3,
    borderRadius: 999,
    backgroundColor: Theme.mint,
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