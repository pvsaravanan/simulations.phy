/** Simulation runs for each picture kind. Measurements are read off the motion, not computed from the law. */
import { currents, downCrossings, integrate, solveNetwork, type Resistor } from './physics'
import type { Run } from './types'

export const G = 9.81

function series(y: number[][], names: string[]): Record<string, number[]> {
  const out: Record<string, number[]> = {}
  names.forEach((n, i) => (out[n] = y.map((s) => s[i])))
  return out
}

// ------------------------------------------------------------------ track (constant acceleration)

/** Cart on a straight track. Stops at time `until.t`, or when it reaches distance `until.s`. */
export function trackRun(u: number, a: number, until: { t?: number; s?: number }) {
  let turned = false // distance mode: the cart stopped and started back before reaching s
  const sim = integrate((_t, [, v]) => [v, a], [0, u], {
    dt: 1e-3,
    tMax: until.t ?? 30,
    event: until.s !== undefined ? (y) => y[0] - until.s! : undefined,
    onStep: (_t, y) => {
      if (until.s !== undefined && y[1] < 0) turned = true
    },
    stop: () => turned,
  })
  const reached = until.s === undefined || sim.hit
  return {
    sim,
    run: {
      t: sim.t,
      f: series(sim.y, ['x', 'v']),
      duration: sim.tEnd,
      measured: null,
      how: '',
      note: reached ? undefined : 'The cart stops and turns back before it reaches that distance.',
      extra: { a, u, tEnd: sim.tEnd, xEnd: sim.yEnd[0], vEnd: sim.yEnd[1], s: until.s ?? NaN },
    } as Run,
    reached,
  }
}

// ------------------------------------------------------------------ projectile

export function projectileRun(v0: number, theta: number, h: number): Run {
  let maxY = h
  const sim = integrate((_t, [, , vx, vy]) => [vx, vy, 0, -G], [0, h, v0 * Math.cos(theta), v0 * Math.sin(theta)], {
    dt: 5e-4,
    tMax: 60,
    event: (y) => -y[1],
    onStep: (_t, y) => {
      if (y[1] > maxY) maxY = y[1]
    },
  })
  return {
    t: sim.t,
    f: series(sim.y, ['x', 'y', 'vx', 'vy']),
    duration: sim.tEnd,
    measured: null,
    how: '',
    extra: { R: sim.yEnd[0], H: maxY - h, Hy: maxY, T: sim.tEnd, h, v0, theta },
  }
}

// ------------------------------------------------------------------ incline

export const SLOPE_L = 4 // metres of slope in the picture

/** Block released from rest at the top of a slope. Forces are added as 2-D vectors each step. */
export function inclineRun(theta: number, mu: number): Run {
  const gvec = [0, -G]
  const tHat = [Math.cos(theta), -Math.sin(theta)] // down the slope
  const nHat = [Math.sin(theta), Math.cos(theta)] // out of the surface
  const gAlong = gvec[0] * tHat[0] + gvec[1] * tHat[1]
  const N = -(gvec[0] * nHat[0] + gvec[1] * nHat[1]) // surface pushes back just enough
  const accel = (v: number) => {
    if (v <= 1e-12 && gAlong <= mu * N) return 0 // static friction holds it
    return gAlong - mu * N
  }
  const sim = integrate((_t, [, v]) => [v, accel(v)], [0, 0], { dt: 1e-3, tMax: 6, event: (y) => y[0] - SLOPE_L })
  const stuck = !sim.hit && sim.yEnd[0] < 1e-9
  return {
    t: sim.t,
    f: series(sim.y, ['s', 'v']),
    duration: sim.tEnd,
    measured: null,
    how: '',
    note: stuck ? 'Friction holds the block still: it never slides.' : undefined,
    extra: { stuck: stuck ? 1 : 0, N, gAlong, friction: mu * N, a: sim.hit ? (2 * SLOPE_L) / sim.tEnd ** 2 : 0, tEnd: sim.tEnd },
  }
}

// ------------------------------------------------------------------ Atwood machine

/** Two masses on a stiff, critically damped rope over a pulley. d1, d2 are downward displacements. */
export function atwoodRun(m1: number, m2: number): Run {
  const K = 2e5
  const lam = 1 / m1 + 1 / m2
  const c = 2 * Math.sqrt(K / lam)
  const tension = (y: number[]) => Math.max(0, K * (y[0] + y[2]) + c * (y[1] + y[3]))
  const sim = integrate(
    (_t, y) => {
      const T = tension(y)
      return [y[1], G - T / m1, y[3], G - T / m2]
    },
    [0, 0, 0, 0],
    { dt: 1e-4, tMax: m1 === m2 ? 2 : 3, every: 1 / 120, event: (y) => Math.abs(y[0]) - 1.2 },
  )
  const T = sim.y.map(tension)
  // acceleration: change in v1 over the second half of the run (after the rope settles)
  const iHalf = sim.t.findIndex((t) => t >= Math.max(0.15, sim.tEnd / 2))
  const i0 = iHalf < 0 ? 0 : iHalf
  const n = sim.t.length - 1
  const a = n > i0 ? (sim.y[n][1] - sim.y[i0][1]) / (sim.t[n] - sim.t[i0]) : 0
  const late = T.filter((_, i) => sim.t[i] >= Math.min(0.15, sim.tEnd / 2))
  const Tavg = late.reduce((s, x) => s + x, 0) / Math.max(late.length, 1)
  return {
    t: sim.t,
    f: { ...series(sim.y, ['d1', 'v1', 'd2', 'v2']), T },
    duration: sim.tEnd,
    measured: null,
    how: '',
    extra: { a, T: Tavg, m1, m2 },
  }
}

// ------------------------------------------------------------------ collision

export const CART_LEN = 0.6

/** Two carts with a stiff contact spring; `sticky` carts latch together with a critically damped coupling. */
export function collisionRun(m1: number, u1: number, m2: number, u2: number, sticky: boolean): Run {
  const meet = u1 > u2
  const gap = meet ? Math.max(0.3, (u1 - u2) * 1.0) : 1.5
  const mu = (m1 * m2) / (m1 + m2)
  const K = 4e4 * mu
  const c = 2 * Math.sqrt(K * mu)
  let bonded = false
  const force = (y: number[]) => {
    const sep = y[2] - y[0]
    if (bonded) return K * (CART_LEN - sep) + c * (y[1] - y[3])
    return sep < CART_LEN ? K * (CART_LEN - sep) : 0
  }
  const sim = integrate(
    (_t, y) => {
      const F = force(y)
      return [y[1], -F / m1, y[3], F / m2]
    },
    [0, u1, CART_LEN + gap, u2],
    {
      dt: 2e-4,
      tMax: 2.6,
      onStep: (_t, y) => {
        if (sticky && !bonded && y[2] - y[0] < CART_LEN) bonded = true
      },
    },
  )
  const [, v1, , v2] = sim.yEnd
  return {
    t: sim.t,
    f: series(sim.y, ['x1', 'v1', 'x2', 'v2']),
    duration: sim.tEnd,
    measured: null,
    how: '',
    note: meet ? undefined : 'Cart 1 never catches cart 2, so they never collide.',
    extra: { v1, v2, m1, m2, u1, u2, sticky: sticky ? 1 : 0, pBefore: m1 * u1 + m2 * u2, pAfter: m1 * v1 + m2 * v2 },
  }
}

// ------------------------------------------------------------------ circuits

export type Topology = 'single' | 'series2' | 'series3' | 'parallel2' | 'emf'

/** Build and relax the network. Node 0 is the cell's − terminal (0 V); node 1 is + (E). */
export function circuitRun(topo: Topology, E: number, R: Record<string, number>): Run {
  let nodes = 2
  let res: Resistor[] = []
  if (topo === 'single') res = [{ name: 'R', a: 1, b: 0, R: R.R }]
  if (topo === 'series2') {
    nodes = 3
    res = [{ name: 'R1', a: 1, b: 2, R: R.R1 }, { name: 'R2', a: 2, b: 0, R: R.R2 }]
  }
  if (topo === 'series3') {
    nodes = 4
    res = [{ name: 'R1', a: 1, b: 2, R: R.R1 }, { name: 'R2', a: 2, b: 3, R: R.R2 }, { name: 'R3', a: 3, b: 0, R: R.R3 }]
  }
  if (topo === 'parallel2') res = [{ name: 'R1', a: 1, b: 0, R: R.R1 }, { name: 'R2', a: 1, b: 0, R: R.R2 }]
  if (topo === 'emf') {
    nodes = 3 // node 1 = ideal EMF, node 2 = the cell's outside terminal
    res = [{ name: 'r', a: 1, b: 2, R: R.r }, { name: 'R', a: 2, b: 0, R: R.R }]
  }
  const V = solveNetwork(nodes, { 0: 0, 1: E }, res)
  const I = currents(V, res)
  const Isrc = res.filter((r) => r.a === 1).reduce((s, r) => s + I[r.name], 0)
  const extra: Record<string, number> = { E, Isrc, Vterm: topo === 'emf' ? V[2] : E }
  for (const r of res) {
    extra[`I_${r.name}`] = I[r.name]
    extra[`V_${r.name}`] = V[r.a] - V[r.b]
    extra[`R_${r.name}`] = r.R
  }
  // heat released, added up step by step over the 4 s loop
  let heat = 0
  const dt = 0.01
  for (let t = 0; t < 4 - 1e-9; t += dt) for (const r of res) heat += I[r.name] ** 2 * r.R * dt
  extra.heat = heat
  extra.Pheat = heat / 4
  return { t: [0, 4], f: {}, duration: 4, loop: true, measured: null, how: '', extra }
}

// ------------------------------------------------------------------ oscillators

export function springRun(m: number, k: number, A: number): Run {
  const cr = downCrossings()
  let vmax = 0
  const sim = integrate((_t, [x, v]) => [v, (-k / m) * x], [A, 0], {
    dt: 2e-4,
    tMax: 20,
    onStep: (t, y, tp, yp) => {
      cr.onStep(t, y, tp, yp)
      vmax = Math.max(vmax, Math.abs(y[1]))
    },
    stop: () => cr.times.length >= 2,
  })
  const T = cr.times.length >= 2 ? (cr.times[cr.times.length - 1] - cr.times[0]) / (cr.times.length - 1) : NaN
  return { t: sim.t, f: series(sim.y, ['x', 'v']), duration: sim.tEnd, loop: true, measured: null, how: '', extra: { T, vmax, A } }
}

export function pendulumRun(L: number, theta0: number): Run {
  const cr = downCrossings()
  const sim = integrate((_t, [th, w]) => [w, (-G / L) * Math.sin(th)], [theta0, 0], {
    dt: 5e-4,
    tMax: 30,
    onStep: cr.onStep,
    stop: () => cr.times.length >= 2,
  })
  const T = cr.times.length >= 2 ? (cr.times[cr.times.length - 1] - cr.times[0]) / (cr.times.length - 1) : NaN
  return { t: sim.t, f: series(sim.y, ['th', 'w']), duration: sim.tEnd, loop: true, measured: null, how: '', extra: { T, theta0, L } }
}

// ------------------------------------------------------------------ push (force on a block)

/** Constant force F on mass m on a frictionless floor, for `tMax` s or until speed `vStop`. W tracks work done. */
export function pushRun(F: number, m: number, o: { tMax?: number; vStop?: number }): Run {
  const sim = integrate((_t, [, v]) => [v, F / m, F * v], [0, 0, 0], {
    dt: 1e-3,
    tMax: o.tMax ?? 10,
    event: o.vStop !== undefined ? (y) => y[1] - o.vStop! : undefined,
  })
  const [x, v, W] = sim.yEnd
  return {
    t: sim.t,
    f: series(sim.y, ['x', 'v', 'W']),
    duration: sim.tEnd,
    measured: null,
    how: '',
    extra: { x, v, W, F, m, a: (2 * x) / sim.tEnd ** 2, tEnd: sim.tEnd },
  }
}
