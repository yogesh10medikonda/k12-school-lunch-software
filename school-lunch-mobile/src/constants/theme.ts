import { Platform } from 'react-native';

/**
 * Jet Matte Obsidian design tokens for NutriKitchen Mobile.
 */
export const Theme = {
  background: '#0a0a0b',
  surface: '#121214',
  surfaceElevated: '#18181b',
  border: '#26262a',
  mint: '#5ce6a5',
  mintPressed: '#45d18f',
  mintMuted: 'rgba(92, 230, 165, 0.14)',
  mintBorder: 'rgba(92, 230, 165, 0.35)',
  onMint: '#051b11',
  text: '#f4f4f5',
  textSecondary: '#a1a1aa',
  textMuted: '#71717a',
  danger: '#f87171',
  dangerBg: 'rgba(248, 113, 113, 0.12)',
  dangerBorder: 'rgba(248, 113, 113, 0.35)',
  warning: '#fbbf24',
  warningBg: 'rgba(251, 191, 36, 0.12)',
  warningBorder: 'rgba(251, 191, 36, 0.35)',
  sky: '#38bdf8',
  skyBg: 'rgba(56, 189, 248, 0.12)',
  skyBorder: 'rgba(56, 189, 248, 0.3)',
  violet: '#c4b5fd',
  violetBg: 'rgba(167, 139, 250, 0.12)',
  violetBorder: 'rgba(167, 139, 250, 0.3)',
  neutralBg: 'rgba(255, 255, 255, 0.06)',
  neutralBorder: 'rgba(255, 255, 255, 0.14)',
} as const;

export const Colors = {
  light: {
    text: Theme.text,
    background: Theme.background,
    backgroundElement: Theme.surface,
    backgroundSelected: Theme.surfaceElevated,
    textSecondary: Theme.textSecondary,
  },
  dark: {
    text: Theme.text,
    background: Theme.background,
    backgroundElement: Theme.surface,
    backgroundSelected: Theme.surfaceElevated,
    textSecondary: Theme.textSecondary,
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    serif: 'Georgia, serif',
    rounded: 'system-ui, sans-serif',
    mono: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
