export const GLASS_TOKENS = {
  '--glass-blur': '12px',
  '--glass-opacity': '0.85',
  '--glass-border-opacity': '0.12',
  '--glass-saturate': '1.4'
} as const

export const ANIMATION_TOKENS = {
  '--anim-duration-fast': '150ms',
  '--anim-duration-normal': '250ms',
  '--anim-duration-slow': '400ms',
  '--anim-ease-out': 'cubic-bezier(0.16, 1, 0.3, 1)',
  '--anim-ease-in-out': 'cubic-bezier(0.65, 0, 0.35, 1)',
  '--anim-ease-spring': 'cubic-bezier(0.34, 1.56, 0.64, 1)'
} as const

export const FOCUS_RING_TOKENS = {
  '--focus-ring-width': '2px',
  '--focus-ring-offset': '2px'
} as const

export const SURFACE_TOKENS = {
  '--surface-raised': 'color-mix(in srgb, var(--theme-background-seed) 60%, var(--theme-primary) 2%)',
  '--surface-overlay': 'color-mix(in srgb, var(--theme-background-seed) 80%, var(--theme-primary) 1%)',
  '--surface-sunken': 'color-mix(in srgb, var(--theme-background-seed) 100%, #000 3%)'
} as const

export function applyEnhancedTheme(root: HTMLElement) {
  const isDark = root.classList.contains('dark')

  for (const [key, value] of Object.entries(GLASS_TOKENS)) {
    root.style.setProperty(key, value)
  }
  for (const [key, value] of Object.entries(ANIMATION_TOKENS)) {
    root.style.setProperty(key, value)
  }
  for (const [key, value] of Object.entries(FOCUS_RING_TOKENS)) {
    root.style.setProperty(key, value)
  }
  for (const [key, value] of Object.entries(SURFACE_TOKENS)) {
    root.style.setProperty(key, value)
  }

  root.style.setProperty('--glass-bg', isDark
    ? 'color-mix(in srgb, var(--theme-background-seed) 70%, transparent)'
    : 'color-mix(in srgb, var(--theme-background-seed) 80%, transparent)'
  )
  root.style.setProperty('--glass-border', isDark
    ? 'color-mix(in srgb, var(--theme-primary) 15%, transparent)'
    : 'color-mix(in srgb, var(--theme-primary) 10%, transparent)'
  )
  root.style.setProperty('--glass-shadow', isDark
    ? '0 8px 32px color-mix(in srgb, #000 30%, transparent)'
    : '0 4px 24px color-mix(in srgb, #000 8%, transparent)'
  )
}

export function setCustomAccentColor(root: HTMLElement, color: string) {
  root.style.setProperty('--accent-custom', color)
  root.style.setProperty('--theme-primary', color)
}

export function getAnimationDuration(name: 'fast' | 'normal' | 'slow'): string {
  const map = { fast: '--anim-duration-fast', normal: '--anim-duration-normal', slow: '--anim-duration-slow' }
  if (typeof document === 'undefined') return map[name]
  return getComputedStyle(document.documentElement).getPropertyValue(map[name]).trim() || '250ms'
}
