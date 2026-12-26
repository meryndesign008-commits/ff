/**
 * Design tokens. Screens and components only ever reference these keys -
 * no raw colours, sizes or durations appear outside this file.
 */

export const palette = {
  clay: '#B4472B',
  clayDeep: '#8E3520',
  claySoft: '#F6E3DB',
  forest: '#1E4D40',
  forestSoft: '#DCEBE5',
  gold: '#9A6B12',
  goldSoft: '#F6EBD2',
  cream: '#FBF7F1',
  sand: '#F3ECE2',
  ink: '#1F1A17',
  white: '#FFFFFF',
  black: '#000000',
};

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceAlt: string;
  surfaceInverse: string;
  text: string;
  textMuted: string;
  textOnPrimary: string;
  textInverse: string;
  border: string;
  borderStrong: string;
  primary: string;
  primaryPressed: string;
  primarySoft: string;
  secondary: string;
  secondarySoft: string;
  accent: string;
  accentSoft: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  info: string;
  infoSoft: string;
  star: string;
  overlay: string;
  skeleton: string;
  skeletonHighlight: string;
  transparent: string;
  white: string;
  black: string;
}

export const lightColors: ThemeColors = {
  background: palette.cream,
  surface: palette.white,
  surfaceAlt: palette.sand,
  surfaceInverse: palette.ink,
  text: palette.ink,
  textMuted: '#655A52',
  textOnPrimary: palette.white,
  textInverse: '#F7F1E9',
  border: '#E6DCCF',
  borderStrong: '#B8AA9A',
  primary: palette.clay,
  primaryPressed: palette.clayDeep,
  primarySoft: palette.claySoft,
  secondary: palette.forest,
  secondarySoft: palette.forestSoft,
  accent: palette.gold,
  accentSoft: palette.goldSoft,
  success: '#22693F',
  successSoft: '#DDF0E4',
  warning: '#8A5200',
  warningSoft: '#FBEBCF',
  danger: '#B3261E',
  dangerSoft: '#FADCD9',
  info: '#255A8A',
  infoSoft: '#DCE9F5',
  star: '#C98A0B',
  overlay: 'rgba(20, 14, 10, 0.55)',
  skeleton: '#EDE4D8',
  skeletonHighlight: '#F7F1E9',
  transparent: 'transparent',
  white: palette.white,
  black: palette.black,
};

export const darkColors: ThemeColors = {
  background: '#141110',
  surface: '#1E1A18',
  surfaceAlt: '#2A2421',
  surfaceInverse: '#F5EEE6',
  text: '#F5EEE6',
  textMuted: '#B9ACA0',
  textOnPrimary: '#1B100B',
  textInverse: '#1F1A17',
  border: '#3A322D',
  borderStrong: '#6B5E55',
  primary: '#EE8A6B',
  primaryPressed: '#D9714F',
  primarySoft: '#40241B',
  secondary: '#84CDB6',
  secondarySoft: '#1B332C',
  accent: '#E6BB66',
  accentSoft: '#3A2E16',
  success: '#7FD3A0',
  successSoft: '#173524',
  warning: '#F2C06B',
  warningSoft: '#3D2E12',
  danger: '#FF9A90',
  dangerSoft: '#4A1D19',
  info: '#93C2EC',
  infoSoft: '#1A2F42',
  star: '#F0B84A',
  overlay: 'rgba(0, 0, 0, 0.68)',
  skeleton: '#2A2421',
  skeletonHighlight: '#3A322D',
  transparent: 'transparent',
  white: palette.white,
  black: palette.black,
};

export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

export const radius = {
  none: 0,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

export const typography = {
  display: { fontSize: 30, lineHeight: 36, fontWeight: '800', letterSpacing: -0.6 },
  h1: { fontSize: 24, lineHeight: 30, fontWeight: '700', letterSpacing: -0.4 },
  h2: { fontSize: 20, lineHeight: 26, fontWeight: '700', letterSpacing: -0.2 },
  h3: { fontSize: 17, lineHeight: 23, fontWeight: '600', letterSpacing: -0.1 },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400', letterSpacing: 0 },
  bodyStrong: { fontSize: 15, lineHeight: 22, fontWeight: '600', letterSpacing: 0 },
  small: { fontSize: 13, lineHeight: 18, fontWeight: '400', letterSpacing: 0 },
  smallStrong: { fontSize: 13, lineHeight: 18, fontWeight: '600', letterSpacing: 0 },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500', letterSpacing: 0.1 },
  overline: { fontSize: 11, lineHeight: 14, fontWeight: '700', letterSpacing: 0.9 },
} as const;

export const elevation = {
  none: 'none',
  sm: '0px 1px 3px rgba(31, 26, 23, 0.08)',
  md: '0px 4px 12px rgba(31, 26, 23, 0.10)',
  lg: '0px 10px 28px rgba(31, 26, 23, 0.18)',
} as const;

export const motion = {
  fast: 140,
  base: 220,
  slow: 380,
  splash: 1400,
  carousel: 4500,
  toast: 3200,
  toastWithAction: 5200,
  debounce: 320,
  shimmer: 1100,
  spring: { damping: 18, stiffness: 220, mass: 0.9 },
  pressScale: 0.97,
} as const;

/** Fixed component dimensions. */
export const sizes = {
  hairline: 1,
  touch: 44,
  iconXs: 14,
  iconSm: 16,
  iconMd: 20,
  iconLg: 24,
  iconXl: 32,
  iconHero: 56,
  avatarSm: 32,
  avatar: 44,
  avatarLg: 72,
  thumbSm: 56,
  thumb: 76,
  thumbLg: 104,
  railCard: 158,
  railCardWide: 264,
  categoryTile: 68,
  banner: 172,
  sellerBanner: 148,
  gallery: 380,
  inputHeight: 50,
  buttonSm: 36,
  buttonMd: 48,
  buttonLg: 54,
  tabBar: 62,
  header: 54,
  dot: 8,
  handleWidth: 40,
  handleHeight: 4,
  timelineDot: 18,
  routeTrack: 4,
  maxContentWidth: 560,
  sheetMaxHeightPct: 0.86,
  chatBubbleMaxPct: 0.78,
  logo: 84,
  stepper: 36,
  otpCell: 48,
  progressBar: 6,
  listImage: 112,
} as const;

export const opacity = {
  disabled: 0.45,
  pressed: 0.85,
  muted: 0.7,
  scrim: 0.92,
} as const;

export type SpaceKey = keyof typeof spacing;
export type RadiusKey = keyof typeof radius;
export type ColorKey = keyof ThemeColors;
export type TypeKey = keyof typeof typography;
export type ElevationKey = keyof typeof elevation;
export type SizeKey = keyof typeof sizes;

export interface Theme {
  dark: boolean;
  colors: ThemeColors;
  spacing: typeof spacing;
  radius: typeof radius;
  typography: typeof typography;
  elevation: typeof elevation;
  motion: typeof motion;
  sizes: typeof sizes;
  opacity: typeof opacity;
}

export const buildTheme = (dark: boolean): Theme => ({
  dark,
  colors: dark ? darkColors : lightColors,
  spacing,
  radius,
  typography,
  elevation,
  motion,
  sizes,
  opacity,
});

export const lightTheme = buildTheme(false);
export const darkTheme = buildTheme(true);
