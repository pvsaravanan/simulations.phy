/**
 * Numerical machinery for the law demos. Nothing here knows the law formulas:
 * motion comes from stepping forces forward in time (RK4), circuits from
 * relaxing node voltages (Gauss–Seidel). The demo then *measures* the law's
 * quantity from the result, so the law and the simulation are two separate
 * routes to the same number, like PhysGate's G2 cross-check.
 */

export type Deriv = (t: number, y: number[]) => number[]

export interface Integration {
  t: number[] // recorded sample times
  y: number[][] // recorded states
  tEnd: number
  yEnd: number[]
  hit: boolean // the event fired
}

function rk4(f: Deriv, t: number, y: number[], h: number): number[] {
  const k1 = f(t, y)
  const k2 = f(t + h / 2, y.map((v, i) => v + (h / 2) * k1[i]))
  const k3 = f(t + h / 2, y.map((v, i) => v + (h / 2) * k2[i]))
  const k4 = f(t + h, y.map((v, i) => v + h * k3[i]))
  return y.map((v, i) => v + (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]))
}

/**
 * Step `f` from y0. Stops at tMax, when `stop()` returns true, or when
 * `event(y)` crosses from negative to >= 0 (the crossing is located by
 * linear interpolation inside the step).
 */
export function integrate(
  f: Deriv,
  y0: number[],
  o: {
    dt: number
    tMax: number
    every?: number
    event?: (y: number[], t: number) => number
    onStep?: (t: number, y: number[], tPrev: number, yPrev: number[]) => void
    stop?: () => boolean
  },
): Integration {
  const every = o.every ?? 1 / 120
  let t = 0
  let y = y0.slice()
  const T = [0]
  const Y = [y.slice()]
  let nextRec = every
  let ePrev = o.event ? o.event(y, t) : 0
  while (t < o.tMax - 1e-12) {
    const h = Math.min(o.dt, o.tMax - t)
    const yn = rk4(f, t, y, h)
    const tn = t + h
    if (o.event) {
      const e = o.event(yn, tn)
      if (ePrev < 0 && e >= 0) {
        const s = ePrev / (ePrev - e)
        const yi = y.map((v, i) => v + (yn[i] - v) * s)
        const ti = t + h * s
        o.onStep?.(ti, yi, t, y)
        T.push(ti)
        Y.push(yi)
        return { t: T, y: Y, tEnd: ti, yEnd: yi, hit: true }
      }
      ePrev = e
    }
    o.onStep?.(tn, yn, t, y)
    t = tn
    y = yn
    if (t >= nextRec - 1e-12) {
      T.push(t)
      Y.push(y.slice())
      nextRec += every
    }
    if (o.stop?.()) break
  }
  if (T[T.length - 1] < t) {
    T.push(t)
    Y.push(y.slice())
  }
  return { t: T, y: Y, tEnd: t, yEnd: y, hit: false }
}

/** Times at which component `i` crosses zero going downward (+ to −), interpolated. */
export function downCrossings(): { onStep: (t: number, y: number[], tp: number, yp: number[]) => void; times: number[] } {
  const times: number[] = []
  return {
    times,
    onStep: (t, y, tp, yp) => {
      if (yp[0] > 0 && y[0] <= 0) times.push(tp + ((t - tp) * yp[0]) / (yp[0] - y[0]))
    },
  }
}

export interface Resistor {
  name: string
  a: number
  b: number
  R: number
}

/** Node voltages by Gauss–Seidel relaxation (Kirchhoff's current law at every free node). */
export function solveNetwork(nodes: number, fixed: Record<number, number>, res: Resistor[]): number[] {
  const V = new Array<number>(nodes).fill(0)
  for (const [k, v] of Object.entries(fixed)) V[Number(k)] = v
  for (let it = 0; it < 100000; it++) {
    let delta = 0
    for (let i = 0; i < nodes; i++) {
      if (i in fixed) continue
      let num = 0
      let den = 0
      for (const r of res) {
        if (r.a === i) {
          num += V[r.b] / r.R
          den += 1 / r.R
        } else if (r.b === i) {
          num += V[r.a] / r.R
          den += 1 / r.R
        }
      }
      const nv = den ? num / den : 0
      delta = Math.max(delta, Math.abs(nv - V[i]))
      V[i] = nv
    }
    if (delta < 1e-14) break
  }
  return V
}

/** Current a→b through each resistor. */
export function currents(V: number[], res: Resistor[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const r of res) out[r.name] = (V[r.a] - V[r.b]) / r.R
  return out
}

/** A "nice" step (1, 2, 5 × 10ⁿ) for tick marks. */
export function niceStep(raw: number): number {
  if (!(raw > 0)) return 1
  const p = Math.pow(10, Math.floor(Math.log10(raw)))
  const m = raw / p
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p
}
