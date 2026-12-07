/**
 * Smooth transitions between two snapshots of plain data (a scene, a simulation result, a law-demo run).
 * Numbers are interpolated, numeric arrays of different lengths are resampled onto the new length,
 * objects are blended key by key, and anything else (strings, flags) switches to the new value.
 */

function sampleAt(arr: number[], f: number): number {
  if (arr.length === 1) return arr[0]
  const x = Math.min(Math.max(f, 0), 1) * (arr.length - 1)
  const i = Math.floor(x)
  const j = Math.min(i + 1, arr.length - 1)
  return arr[i] + (arr[j] - arr[i]) * (x - i)
}

function mixNum(a: number, b: number, k: number): number {
  return Number.isFinite(a) && Number.isFinite(b) ? a + (b - a) * k : b
}

export function mix<T>(a: T, b: T, k: number): T {
  if (k >= 1 || a === undefined || a === null || b === undefined || b === null) return b
  if (typeof a === 'number' && typeof b === 'number') return mixNum(a, b, k) as T
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length && b.length && typeof a[0] === 'number' && typeof b[0] === 'number' && a.length !== b.length) {
      const n = b.length
      return b.map((v: number, i: number) => mixNum(sampleAt(a as number[], n === 1 ? 0 : i / (n - 1)), v, k)) as T
    }
    if (a.length !== b.length) return b
    return b.map((v, i) => mix(a[i], v, k)) as T
  }
  if (typeof a === 'object' && typeof b === 'object') {
    const out: Record<string, unknown> = {}
    const ao = a as Record<string, unknown>
    for (const [key, bv] of Object.entries(b as Record<string, unknown>)) out[key] = mix(ao[key], bv, k)
    return out as T
  }
  return b
}

/** Eases from whatever is on screen now to the latest value set. */
export class Morph<T> {
  private from: T | null = null
  private to: T
  private start = 0
  private readonly dur: number

  constructor(value: T, durationMs = 350) {
    this.to = value
    this.dur = durationMs
  }

  /** Start easing toward `value` (from the currently displayed blend). */
  set(value: T, now = performance.now()) {
    if (value === this.to) return
    this.from = this.get(now)
    this.to = value
    this.start = now
  }

  /** Jump straight to `value` (no transition). */
  snap(value: T) {
    this.from = null
    this.to = value
  }

  get target(): T {
    return this.to
  }

  get moving(): boolean {
    return this.from !== null
  }

  /** The blended value to draw at time `now`. */
  get(now = performance.now()): T {
    if (this.from === null) return this.to
    const x = (now - this.start) / this.dur
    if (x >= 1) {
      this.from = null
      return this.to
    }
    const k = 1 - (1 - Math.max(0, x)) ** 3 // ease-out cubic
    return mix(this.from, this.to, k)
  }
}
