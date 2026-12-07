import type { Family, Label } from './types'

export const FAMILY_LABEL: Record<Family, string> = {
  projectile: 'Projectile',
  incline: 'Incline',
  atwood: 'Atwood Machine',
  collision: 'Collision',
  dc_circuit: 'DC Circuit',
  oscillator: 'Oscillator',
  formula_only: 'Formula Only',
}

/** Hover accent used by the reference design, cycled per category. */
export const FAMILY_HOVER: Record<Family, 'blue' | 'green' | 'purple'> = {
  projectile: 'blue',
  incline: 'green',
  atwood: 'purple',
  collision: 'purple',
  dc_circuit: 'green',
  oscillator: 'blue',
  formula_only: 'purple',
}

export const LABEL_STYLE: Record<Label, { bg: string; fg: string; border: string; icon: string }> = {
  cross_checked: { bg: '#10b981', fg: '#ffffff', border: '#059669', icon: 'check' },
  solved: { bg: '#fbbf24', fg: '#000000', border: '#b45309', icon: 'alert' },
  inconsistent: { bg: '#ef4444', fg: '#ffffff', border: '#b91c1c', icon: 'split' },
  abstained: { bg: '#e5e7eb', fg: '#000000', border: '#000000', icon: 'stop' },
}

const PRETTY: Record<string, string> = {
  theta: 'θ',
  theta0: 'θ₀',
  mu_k: 'μₖ',
  mu_s: 'μₛ',
  v0: 'v₀',
  u1: 'u₁',
  u2: 'u₂',
  v1: 'v₁',
  v2: 'v₂',
  m1: 'm₁',
  m2: 'm₂',
  R1: 'R₁',
  R2: 'R₂',
  R3: 'R₃',
  R_eq: 'R_eq',
  v_max: 'v_max',
  v_f: 'v_f',
  omega: 'ω',
}

export function sym(s: string): string {
  return PRETTY[s] ?? s
}

export function unitText(u: string): string {
  return u
    .replace('m/s^2', 'm/s²')
    .replace('ohm', 'Ω')
    .replace(/^1$/, '')
}

export function fmt(v: number | null | undefined, digits = 4): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—'
  if (v === 0) return '0'
  const a = Math.abs(v)
  if (a >= 1e-3 && a < 1e5) return Number(v.toPrecision(digits)).toString()
  return v.toExponential(digits - 1)
}

/** Value as shown to a student: angles in degrees. */
export function displayValue(value: number, unit: string): { value: number; unit: string } {
  if (unit === 'rad') return { value: (value * 180) / Math.PI, unit: '°' }
  return { value, unit: unitText(unit) }
}

export function toSI(display: number, unit: string): number {
  return unit === 'rad' ? (display * Math.PI) / 180 : display
}
