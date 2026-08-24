/**
 * AetherOS Desktop — centralized design tokens (Master 22, Phase 5).
 *
 * Single source of truth for non-color primitives consumed by Tailwind
 * utilities and component variants. Additive only: existing `themes/`
 * color palettes remain authoritative for colors; these tokens formalize
 * spacing, radius, typography scale, shadows, z-index layers, motion and
 * breakpoints so future restyling iterates here — never ad hoc in
 * components (audit backlog item #1).
 */

export const spacing = {
  px: '1px',
  0.5: '0.125rem',
  1: '0.25rem',
  2: '0.5rem',
  3: '0.75rem',
  4: '1rem',
  5: '1.25rem',
  6: '1.5rem',
  8: '2rem',
  10: '2.5rem',
  12: '3rem',
  16: '4rem',
  20: '5rem',
} as const;

export const radius = {
  none: '0',
  sm: '0.25rem',
  DEFAULT: '0.375rem',
  md: '0.5rem',
  lg: '0.75rem',
  xl: '1rem',
  panel: '0.75rem',
  dialog: '0.875rem',
  full: '9999px',
} as const;

/** Type ramp: display → heading → body → caption → metadata/code/status. */
export const fontSize = {
  display: ['2.5rem', { lineHeight: '1.1', fontWeight: '600' }],
  heading: ['1.25rem', { lineHeight: '1.35', fontWeight: '600' }],
  subheading: ['1rem', { lineHeight: '1.45', fontWeight: '500' }],
  body: ['0.875rem', { lineHeight: '1.6', fontWeight: '400' }],
  caption: ['0.75rem', { lineHeight: '1.5', fontWeight: '400' }],
  metadata: ['0.6875rem', { lineHeight: '1.4', fontWeight: '400' }],
  code: ['0.8125rem', { lineHeight: '1.55', fontWeight: '450' }],
} as const;

export const boxShadow = {
  /** Calm, technical elevations — no glow, no glass bloom. */
  panel: '0 1px 2px rgb(0 0 0 / 0.28), 0 4px 16px rgb(0 0 0 / 0.18)',
  overlay: '0 4px 12px rgb(0 0 0 / 0.32), 0 16px 48px rgb(0 0 0 / 0.28)',
  focus: '0 0 0 1px var(--ring-color, transparent)',
} as const;

/** Strict layering contract — prevents ad-hoc z-index races. */
export const zIndex = {
  base: 0,
  raised: 10,
  dropdown: 100,
  sticky: 200,
  overlay: 300,
  modal: 400,
  popover: 500,
  toast: 600,
  tooltip: 700,
} as const;

/** Consistent micro-transitions; respects reduced motion via CSS layer. */
export const duration = {
  instant: '60ms',
  fast: '120ms',
  normal: '180ms',
  slow: '260ms',
} as const;

export const easing = {
  standard: 'cubic-bezier(0.2, 0, 0, 1)',
  exit: 'cubic-bezier(0.4, 0, 1, 1)',
} as const;

/** Desktop window breakpoints (P29): small → standard → large → ultrawide. */
export const breakpoints = {
  'desktop-sm': '1024px',
  'desktop-md': '1440px',
  'desktop-lg': '1920px',
  ultrawide: '2560px',
} as const;

const tokens = {
  spacing,
  radius,
  fontSize,
  boxShadow,
  zIndex,
  duration,
  easing,
  breakpoints,
} as const;

export default tokens;
