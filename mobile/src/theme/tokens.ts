export const colors = {
  primaryGreen: '#16834A',
  deepGreen: '#0E4728',
  botanicalDark: '#0F2A1B',
  secondaryGreen: '#70B77E',
  lightGreen: '#E8F5EC',
  mintTint: '#D2EFE0',
  background: '#FAF8F3',
  creamSurface: '#F3EFE4',
  surface: '#FFFFFF',
  textPrimary: '#1C241E',
  textSecondary: '#69746B',
  border: '#E6E2D8',
  success: '#1D8F4E',
  warning: '#E9A23B',
  warningBg: '#FFF4DF',
  warningText: '#925A0A',
  terracotta: '#C66A4B',
  terracottaBg: '#FBECE7',
  danger: '#D64545',
  dangerBg: '#FCEBEB',
  white: '#FFFFFF',
  overlay: 'rgba(15, 42, 27, 0.52)',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 14,
  lg: 20,
  xl: 28,
  full: 9999,
} as const;

export const typography = {
  display: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '800' as const,
    color: colors.textPrimary,
    letterSpacing: -0.5,
  },
  h1: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800' as const,
    color: colors.textPrimary,
    letterSpacing: -0.3,
  },
  h2: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700' as const,
    color: colors.textPrimary,
  },
  h3: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '700' as const,
    color: colors.textPrimary,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '400' as const,
    color: colors.textPrimary,
  },
  bodyMedium: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '600' as const,
    color: colors.textPrimary,
  },
  caption: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '400' as const,
    color: colors.textSecondary,
  },
  label: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700' as const,
    color: colors.textPrimary,
  },
} as const;

export const shadows = {
  card: {
    shadowColor: '#1C241E',
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.07,
    shadowRadius: 12,
    elevation: 3,
  },
  elevated: {
    shadowColor: '#0E4728',
    shadowOffset: {width: 0, height: 8},
    shadowOpacity: 0.18,
    shadowRadius: 18,
    elevation: 8,
  },
} as const;
