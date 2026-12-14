/** Semantic TALA tokens. Legacy names are aliases to preserve consumers. */
export const palette = {
  background: '#0e1012',
  surface: '#191b1e',
  raised: '#242629',
  text: '#ffffff',
  secondary: '#a4a4a8',
  accent: '#ffc64b',
  onAccent: '#0e1012',
  border: '#303236',
  controlBorder: '#657080',
  success: '#ffc64b',
  successSurface: '#2b2114',
  danger: '#ff9db2',
  dangerSurface: '#351b26',
} as const;
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  page: 32,
} as const;
export const radius = { control: 10, panel: 20, pill: 999 } as const;
/** Superposed chrome on top of media. Kept translucent by design. */
export const overlay = {
  primary: 'rgba(255,255,255,0.94)',
  body: 'rgba(255,255,255,0.86)',
  secondary: 'rgba(255,255,255,0.72)',
  control: 'rgba(16,18,20,0.72)',
  controlBorder: 'rgba(255,255,255,0.14)',
  track: 'rgba(255,255,255,0.18)',
  sheet: 'rgba(14,16,18,0.97)',
  scrim: 'rgba(0,0,0,0.56)',
} as const;
export const iconSize = {
  nav: 24,
  rail: 34,
  control: 20,
  glyph: 18,
  pause: 30,
} as const;
export const layout = {
  header: 52,
  control: 44,
  utility: 44,
  rail: 46,
  composer: 48,
} as const;
/** Milliseconds; gesture tracking itself follows the finger without a tween. */
export const motion = {
  press: 90,
  micro: 180,
  state: 220,
  sheet: 280,
} as const;
export const touch = { minimum: 48 } as const;
export const typography = {
  title: { fontSize: 28, lineHeight: 34, fontWeight: '800' as const },
  heading: { fontSize: 18, lineHeight: 24, fontWeight: '700' as const },
  body: { fontSize: 15, lineHeight: 22 },
  caption: { fontSize: 12, lineHeight: 18 },
  overlayTitle: { fontSize: 15, lineHeight: 20, fontWeight: '700' as const },
  overlayBody: { fontSize: 13, lineHeight: 19 },
  overlayMeta: { fontSize: 12, lineHeight: 16 },
  micro: { fontSize: 11, lineHeight: 15 },
} as const;
/** Shared social surfaces: profile, Explorer and the unified inbox. */
export const social = {
  gutter: 16,
  header: 56,
  avatar: 76,
  avatarSmall: 46,
  gridGap: 2,
  divider: '#292c30',
  accentSurface: '#2b2517',
  mutedSurface: '#202327',
} as const;
export const colors = {
  ...palette,
  ink: palette.text,
  muted: palette.secondary,
  blue: palette.accent,
  bg: palette.background,
  line: palette.border,
  red: palette.danger,
  green: palette.success,
} as const;
