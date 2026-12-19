import { MD3LightTheme, type MD3Theme } from 'react-native-paper';

export const colors = {
  // Surfaces & neutrals
  background: '#FAF8F5',
  surface: '#FFFFFF',
  surfaceSubtle: '#F3EFEA',
  surfacePressed: '#EAE4DC',
  border: '#E6E0D8',
  borderStrong: '#D3C9BD',

  // Brand / interactive (calm warm charcoal-umber)
  primary: '#3D352E',
  primaryHover: '#2E2722',
  primarySoft: '#EFEAE4',
  onPrimary: '#FFFFFF',
  accent: '#8C5E3C',
  accentSoft: '#F6EFE8',

  // Typography
  textPrimary: '#1F1B18',
  textSecondary: '#665E57',
  textMuted: '#8E857D',

  // Semantic muted tones (no neon/saturated colors)
  success: '#2F5D46',
  successBg: '#ECF3EF',
  successBorder: '#CFE0D6',

  warning: '#8A5A19',
  warningBg: '#FBF3E6',
  warningBorder: '#EBD9BC',

  danger: '#8B3232',
  dangerBg: '#F9ECEC',
  dangerBorder: '#E7CECE',

  info: '#3E5266',
  infoBg: '#EEF2F6',
  infoBorder: '#D1DBE4',

  neutralText: '#524B45',
  neutralBg: '#F0ECE6',
  neutralBorder: '#E0D9D0',

  overlay: 'rgba(31, 27, 24, 0.42)',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
} as const;

export const typography = {
  screenTitle: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '600' as const,
    color: colors.textPrimary,
    letterSpacing: -0.3,
  },
  sectionTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600' as const,
    color: colors.textPrimary,
    letterSpacing: -0.1,
  },
  cardTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600' as const,
    color: colors.textPrimary,
  },
  body: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '400' as const,
    color: colors.textPrimary,
  },
  bodyMedium: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '500' as const,
    color: colors.textPrimary,
  },
  caption: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '400' as const,
    color: colors.textSecondary,
  },
  label: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500' as const,
    color: colors.textSecondary,
    letterSpacing: 0.2,
  },
  metricLarge: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '600' as const,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'] as ('tabular-nums')[],
  },
  metricMedium: {
    fontSize: 19,
    lineHeight: 24,
    fontWeight: '600' as const,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'] as ('tabular-nums')[],
  },
  money: {
    fontVariant: ['tabular-nums'] as ('tabular-nums')[],
  },
};

export const paperTheme: MD3Theme = {
  ...MD3LightTheme,
  roundness: 12,
  colors: {
    ...MD3LightTheme.colors,
    primary: colors.primary,
    onPrimary: colors.onPrimary,
    primaryContainer: colors.primarySoft,
    onPrimaryContainer: colors.textPrimary,
    secondary: colors.accent,
    onSecondary: '#FFFFFF',
    secondaryContainer: colors.accentSoft,
    onSecondaryContainer: colors.textPrimary,
    background: colors.background,
    onBackground: colors.textPrimary,
    surface: colors.surface,
    onSurface: colors.textPrimary,
    surfaceVariant: colors.surfaceSubtle,
    onSurfaceVariant: colors.textSecondary,
    outline: colors.borderStrong,
    outlineVariant: colors.border,
    error: colors.danger,
    onError: '#FFFFFF',
    errorContainer: colors.dangerBg,
    onErrorContainer: colors.danger,
  },
};
