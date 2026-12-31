// Design tokens — source of truth for colors, spacing, typography.
// Mirrors CSS variables in index.css so we can use them from both JS and CSS.

export const colors = {
  // Brand — suit le thème via CSS vars
  primary: 'var(--primary)',
  primaryDark: 'var(--primary-dark)',
  primaryLight: 'var(--primary-light)',
  accent: 'var(--accent)',

  // Surfaces — suit le thème
  surface: 'var(--surface)',
  surfaceMuted: 'var(--surface-muted)',
  base: 'var(--base-bg)',
  border: 'var(--border-color)',
  borderSoft: 'var(--border-soft)',

  // Text — suit le thème
  text: 'var(--text-main)',
  textMuted: 'var(--text-muted)',
  textFaint: 'var(--text-faint)',

  // Sémantique
  success: 'var(--success)',
  successBg: 'var(--success-bg)',
  successSoft: 'var(--success-soft)',
  warning: 'var(--warning)',
  warningBg: 'var(--warning-bg)',
  warningSoft: 'var(--warning-soft)',
  danger: 'var(--danger)',
  dangerBg: 'var(--danger-bg)',
  dangerSoft: 'var(--danger-soft)',
  info: 'var(--primary)',
  infoBg: 'var(--info-bg)',
  infoSoft: 'var(--info-soft)',

  // Une couleur par type d'acte
  seance: 'var(--seance)',
  seanceBg: 'var(--seance-bg)',
  seanceSoft: 'var(--seance-soft)',
  bilan: 'var(--primary)',
  bilanBg: 'var(--info-bg)',
  bilanSoft: 'var(--info-soft)',
  interm: 'var(--interm)',
  intermBg: 'var(--interm-bg)',
  intermSoft: 'var(--interm-soft)',
} as const

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  '4xl': 40,
  '5xl': 56,
} as const

export const radius = {
  sm: 8,
  md: 10,
  lg: 14,
  xl: 18,
  '2xl': 20,
  '3xl': 28,
  full: 9999,
} as const

export const typography = {
  // Font sizes (rem)
  caption: '0.75rem',
  meta: '0.8rem',
  label: '0.85rem',
  body: '0.95rem',
  bodyLg: '1rem',
  heading: '1.15rem',
  title: '1.3rem',
  display: '1.6rem',
  hero: '2rem',

  // Weights
  regular: 400,
  medium: 500,
  semibold: 600,
  bold: 700,
  extrabold: 800,
} as const

export const shadow = {
  xs: 'var(--shadow-sm)',
  sm: 'var(--shadow-sm)',
  md: 'var(--shadow-md)',
  lg: 'var(--shadow-lg)',
  xl: 'var(--shadow-2xl)',
  primary: 'var(--primary-shadow)',
  primaryStrong: 'var(--primary-shadow-strong)',
} as const

export const motion = {
  fast: '0.15s cubic-bezier(0.22, 1, 0.36, 1)',
  normal: '0.22s cubic-bezier(0.22, 1, 0.36, 1)',
  slow: '0.35s cubic-bezier(0.22, 1, 0.36, 1)',
} as const
