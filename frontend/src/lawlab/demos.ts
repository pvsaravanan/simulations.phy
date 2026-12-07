/** One interactive demo per law in the library (keyed by law ID). */
import {
  G,
  atwoodRun,
  circuitRun,
  collisionRun,
  inclineRun,
  pendulumRun,
  projectileRun,
  pushRun,
  springRun,
  trackRun,
  type Topology,
} from './sims'
import type { Demo, P, Param, Run } from './types'

const g = { g: G }
const deg = (sym: string, label: string, min: number, max: number, value: number): Param => ({
  sym, label, min, max, step: 1, value, unit: '°', deg: true,
})
const num = (sym: string, label: string, min: number, max: number, step: number, value: number, unit: string): Param => ({
  sym, label, min, max, step, value, unit,
})
const measured = (run: Run, value: number | null, how: string): Run => ({ ...run, measured: value, how })

// ------------------------------------------------------------------ kinematics

function track(
  stop: 't' | 's',
  read: 'v' | 'x',
  params: Param[],
  target: Demo['target'],
  predict: (p: P) => number,
  caption: string,
): Demo {
  return {
    kind: 'track',
    setup: stop,
    caption,
    params,
    target,
    predict,
    warn: (_p, run) => run.note ?? null,
    simulate: (p) => {
      const { run, reached } = trackRun(p.u ?? 0, p.a, stop === 't' ? { t: p.t } : { s: p.s })
      // velocity keeps its sign; the distance-based laws give a speed (v² has no direction)
      const v = stop === 's' ? Math.abs(run.extra.vEnd) : run.extra.vEnd
      const value = !reached ? null : read === 'v' ? v : run.extra.xEnd
      const how =
        stop === 't'
          ? `Stepped the cart forward 1 ms at a time for ${p.t} s and read its ${read === 'v' ? 'velocity' : 'position'}.`
          : `Stepped the cart forward 1 ms at a time until it had covered ${p.s} m, then read its speed.`
      return measured(run, value, how)
    },
    values: (p, _run, predicted) => ({ ...p, u: p.u ?? 0, [target.sym]: predicted }),
  }
}

const KIN: Record<string, Demo> = {
  'kin.v_uat': track(
    't', 'v',
    [num('u', 'Starting velocity u', -10, 20, 0.5, 5, 'm/s'), num('a', 'Acceleration a', -5, 5, 0.1, 2, 'm/s²'), num('t', 'Time t', 0.5, 10, 0.5, 4, 's')],
    { sym: 'v', label: 'velocity after t', unit: 'm/s' },
    (p) => p.u + p.a * p.t,
    'A cart on a straight track. The faded copies are where it was every half-second or so: equal steps in velocity.',
  ),
  'kin.s_uat': track(
    't', 'x',
    [num('u', 'Starting velocity u', -10, 20, 0.5, 5, 'm/s'), num('a', 'Acceleration a', -5, 5, 0.1, 2, 'm/s²'), num('t', 'Time t', 0.5, 10, 0.5, 4, 's')],
    { sym: 's', label: 'displacement after t', unit: 'm' },
    (p) => p.u * p.t + 0.5 * p.a * p.t ** 2,
    'Watch the gaps between the faded copies grow: with acceleration, each interval covers more ground than the last.',
  ),
  'kin.v2_uas': track(
    's', 'v',
    [num('u', 'Starting speed u', 0, 20, 0.5, 4, 'm/s'), num('a', 'Acceleration a', -3, 5, 0.1, 1.5, 'm/s²'), num('s', 'Distance s', 1, 100, 1, 12, 'm')],
    { sym: 'v', label: 'speed after distance s', unit: 'm/s' },
    (p) => Math.sqrt(Math.max(0, p.u ** 2 + 2 * p.a * p.s)),
    'The cart runs until it reaches the flag. No clock is needed in the law: distance alone sets the speed.',
  ),
  'kin.s_rest': track(
    't', 'x',
    [num('a', 'Acceleration a', 0.2, 5, 0.1, 3, 'm/s²'), num('t', 'Time t', 0.5, 10, 0.5, 5, 's')],
    { sym: 's', label: 'distance from rest', unit: 'm' },
    (p) => 0.5 * p.a * p.t ** 2,
    'Starting from rest, the gaps between the faded copies grow as 1, 3, 5, 7, ...: distance grows as t².',
  ),
  'kin.v_rest': track(
    's', 'v',
    [num('a', 'Acceleration a', 0.2, 5, 0.1, 2.5, 'm/s²'), num('s', 'Distance s', 1, 100, 1, 20, 'm')],
    { sym: 'v', label: 'speed reached', unit: 'm/s' },
    (p) => Math.sqrt(2 * p.a * p.s),
    'From rest to the flag. Try quadrupling the distance: the speed only doubles.',
  ),
}

// ------------------------------------------------------------------ projectile

const v0p = (value = 20) => num('v0', 'Launch speed v₀', 2, 40, 0.5, value, 'm/s')

const PROJ: Record<string, Demo> = {
  'proj.range_level': {
    kind: 'projectile', caption: 'Green arrow: horizontal velocity (never changes). Blue: vertical velocity (gravity reverses it).',
    params: [v0p(), deg('theta', 'Launch angle θ', 5, 85, 30)], consts: g,
    target: { sym: 'R', label: 'range', unit: 'm' },
    predict: (p) => (p.v0 ** 2 * Math.sin(2 * p.theta)) / G,
    simulate: (p) => {
      const r = projectileRun(p.v0, p.theta, 0)
      return measured(r, r.extra.R, 'Stepped the ball 0.5 ms at a time under gravity alone and read where it touched the ground.')
    },
  },
  'proj.max_height': {
    kind: 'projectile', caption: 'At the top the blue (vertical) arrow vanishes: the ball is moving purely sideways.',
    params: [v0p(), deg('theta', 'Launch angle θ', 5, 90, 30)], consts: g,
    target: { sym: 'H', label: 'maximum height', unit: 'm' },
    predict: (p) => (p.v0 ** 2 * Math.sin(p.theta) ** 2) / (2 * G),
    simulate: (p) => {
      const r = projectileRun(p.v0, p.theta, 0)
      return measured(r, r.extra.H, 'Tracked the highest point the stepped ball reached.')
    },
  },
  'proj.time_level': {
    kind: 'projectile', caption: 'Going up and coming down take the same time on level ground.',
    params: [v0p(), deg('theta', 'Launch angle θ', 5, 90, 30)], consts: g,
    target: { sym: 'T', label: 'time of flight', unit: 's' },
    predict: (p) => (2 * p.v0 * Math.sin(p.theta)) / G,
    simulate: (p) => {
      const r = projectileRun(p.v0, p.theta, 0)
      return measured(r, r.extra.T, 'Timed the stepped ball from launch to touchdown.')
    },
  },
  'proj.horiz_time': {
    kind: 'projectile', setup: 'cliff',
    caption: 'Change the launch speed: the ball lands further away, but the fall time doesn\'t change.',
    params: [num('h', 'Cliff height h', 1, 100, 1, 45, 'm'), num('v0', 'Horizontal speed v₀', 0, 30, 0.5, 12, 'm/s')], consts: g,
    target: { sym: 'T', label: 'fall time', unit: 's' },
    predict: (p) => Math.sqrt((2 * p.h) / G),
    simulate: (p) => {
      const r = projectileRun(p.v0, 0, p.h)
      return measured(r, r.extra.T, 'Timed the stepped ball from the cliff edge to the ground.')
    },
  },
  'proj.horiz_range': {
    kind: 'projectile', setup: 'cliff',
    caption: 'The green horizontal arrow stays the same length the whole way down: horizontal speed is constant.',
    params: [num('v0', 'Horizontal speed v₀', 1, 30, 0.5, 12, 'm/s'), num('h', 'Cliff height h', 1, 100, 1, 45, 'm')], consts: g,
    target: { sym: 'R', label: 'horizontal distance', unit: 'm' },
    predict: (p, run) => p.v0 * run.extra.T,
    simulate: (p) => {
      const r = projectileRun(p.v0, 0, p.h)
      return measured(r, r.extra.R, 'Read where the stepped ball landed. The law uses the simulated fall time T.')
    },
    values: (p, run, predicted) => ({ ...p, T: run.extra.T, R: predicted }),
  },
}

// ------------------------------------------------------------------ incline

const INCL: Record<string, Demo> = {
  'incline.newton2_frictionless': {
    kind: 'incline', caption: 'Blue: gravity. Green: the surface pushing back. Only the part of gravity along the slope is left over.',
    params: [deg('theta', 'Slope angle θ', 5, 85, 30)], consts: g,
    target: { sym: 'a', label: 'acceleration down the slope', unit: 'm/s²' },
    predict: (p) => G * Math.sin(p.theta),
    simulate: (p) => {
      const r = inclineRun(p.theta, 0)
      return measured(r, r.extra.a, 'Timed the block over 4 m of slope from rest and used a = 2s/t².')
    },
  },
  'incline.newton2_kinetic': {
    kind: 'incline', caption: 'Red: friction, μₖ times the normal force, pointing up the slope. Make μₖ bigger than tan θ and the block won\'t move.',
    params: [deg('theta', 'Slope angle θ', 5, 85, 40), num('mu_k', 'Friction coefficient μₖ', 0, 1.5, 0.01, 0.3, '')], consts: g,
    target: { sym: 'a', label: 'acceleration down the slope', unit: 'm/s²' },
    predict: (p) => G * (Math.sin(p.theta) - p.mu_k * Math.cos(p.theta)),
    warn: (p) =>
      Math.tan(p.theta) <= p.mu_k
        ? `tan θ = ${Math.tan(p.theta).toFixed(2)} ≤ μₖ: friction can hold the block, so the law's condition "block is sliding down" fails. The formula gives a negative number, but the block just stays put.`
        : null,
    simulate: (p) => {
      const r = inclineRun(p.theta, p.mu_k)
      return measured(r, r.extra.a, r.extra.stuck ? 'The block never moved, so its measured acceleration is 0.' : 'Timed the block over 4 m of slope from rest and used a = 2s/t².')
    },
  },
}

// ------------------------------------------------------------------ Atwood

const mass = (sym: string, label: string, value: number) => num(sym, label, 0.5, 10, 0.1, value, 'kg')

const ATW: Record<string, Demo> = {
  'atwood.accel': {
    kind: 'atwood', caption: 'Green: rope tension (same on both sides). Blue: weights. The difference in weights drives both masses.',
    params: [mass('m1', 'Heavier mass m₁', 5), mass('m2', 'Lighter mass m₂', 3)], consts: g,
    target: { sym: 'a', label: 'acceleration', unit: 'm/s²' },
    predict: (p) => ((p.m1 - p.m2) * G) / (p.m1 + p.m2),
    warn: (p) => (p.m1 < p.m2 ? 'm₁ is lighter than m₂, so m₁ rises: the law then gives a negative acceleration (m₁ accelerating upward).' : null),
    simulate: (p) => {
      const r = atwoodRun(p.m1, p.m2)
      return measured(r, r.extra.a, 'Modelled the rope as a very stiff spring and measured how fast m₁\'s velocity changed.')
    },
  },
  'atwood.tension': {
    kind: 'atwood', caption: 'The tension (green) is always between the two weights (blue).',
    params: [mass('m1', 'Mass m₁', 5), mass('m2', 'Mass m₂', 3)], consts: g,
    target: { sym: 'T', label: 'rope tension', unit: 'N' },
    predict: (p) => (2 * p.m1 * p.m2 * G) / (p.m1 + p.m2),
    simulate: (p) => {
      const r = atwoodRun(p.m1, p.m2)
      return measured(r, r.extra.T, 'Read the force in the stiff-spring rope, averaged once it settled.')
    },
  },
}

// ------------------------------------------------------------------ collision

const cm = (sym: string, label: string, value: number) => num(sym, label, 0.5, 10, 0.1, value, 'kg')
const cu = (sym: string, label: string, value: number) => num(sym, label, -10, 10, 0.5, value, 'm/s')

const COLL: Record<string, Demo> = {
  'coll.momentum': {
    kind: 'collision', caption: 'The total momentum readout stays the same before and after the crash, bouncy or sticky.',
    params: [
      cm('m1', 'Mass m₁', 2), cu('u1', 'Velocity u₁', 6), cm('m2', 'Mass m₂', 4), cu('u2', 'Velocity u₂', 0),
      { sym: 'sticky', label: 'Collision type', min: 0, max: 1, step: 1, value: 0, unit: '', options: [{ value: 0, label: 'Bouncy (elastic)' }, { value: 1, label: 'Sticky (they latch)' }] },
    ],
    target: { sym: 'p', label: 'total momentum after', unit: 'kg·m/s' },
    predict: (p) => p.m1 * p.u1 + p.m2 * p.u2,
    warn: (_p, run) => run.note ?? null,
    simulate: (p) => {
      const r = collisionRun(p.m1, p.u1, p.m2, p.u2, p.sticky === 1)
      return measured(r, r.extra.pAfter, 'Stepped two carts with a stiff contact spring and added up m·v for both afterwards.')
    },
    values: (p, run) => ({ ...p, v1: run.extra.v1, v2: run.extra.v2 }),
  },
  'coll.elastic_rel': {
    kind: 'collision', caption: 'In an elastic collision the carts separate exactly as fast as they approached.',
    params: [cm('m1', 'Mass m₁', 2), cu('u1', 'Velocity u₁', 6), cm('m2', 'Mass m₂', 4), cu('u2', 'Velocity u₂', 0)],
    target: { sym: 'v2 − v1', label: 'separation speed after', unit: 'm/s' },
    predict: (p) => p.u1 - p.u2,
    warn: (_p, run) => run.note ?? null,
    simulate: (p) => {
      const r = collisionRun(p.m1, p.u1, p.m2, p.u2, false)
      return measured(r, r.note ? null : r.extra.v2 - r.extra.v1, 'Stepped two carts with an undamped contact spring (no energy lost) and read v₂ − v₁ afterwards.')
    },
    values: (p, run) => ({ ...p, v1: run.extra.v1, v2: run.extra.v2 }),
  },
  'coll.perfectly_inelastic': {
    kind: 'collision', setup: 'sticky', caption: 'The carts latch on contact and roll away together.',
    params: [cm('m1', 'Mass m₁', 3), cu('u1', 'Velocity u₁', 4), cm('m2', 'Mass m₂', 1), cu('u2', 'Velocity u₂', 0)],
    target: { sym: 'v', label: 'common velocity after', unit: 'm/s' },
    predict: (p) => (p.m1 * p.u1 + p.m2 * p.u2) / (p.m1 + p.m2),
    warn: (_p, run) => run.note ?? null,
    simulate: (p) => {
      const r = collisionRun(p.m1, p.u1, p.m2, p.u2, true)
      return measured(r, r.note ? null : (r.extra.v1 + r.extra.v2) / 2, 'Stepped two carts that latch on contact and read their shared velocity afterwards.')
    },
  },
}

// ------------------------------------------------------------------ DC circuits

const ohms = (sym: string, label: string, value: number, max = 50) => num(sym, label, 0.5, max, 0.5, value, 'Ω')
const volts = (sym: string, label: string, value: number) => num(sym, label, 1, 24, 0.5, value, 'V')
const RELAX = 'Relaxed the node voltages until the current into every junction balanced (Kirchhoff), then'

function circuitDemo(topo: Topology, d: Omit<Demo, 'kind' | 'setup' | 'simulate'> & { read: (run: Run, p: P) => number; how: string; build: (p: P) => [number, Record<string, number>] }): Demo {
  const { read, how, build, ...rest } = d
  return {
    kind: 'circuit',
    setup: topo,
    ...rest,
    simulate: (p) => {
      const [E, R] = build(p)
      const r = circuitRun(topo, E, R)
      return measured(r, read(r, p), `${RELAX} ${how}`)
    },
  }
}

const DC: Record<string, Demo> = {
  'dc.ohm': circuitDemo('single', {
    caption: 'Yellow dots are moving charge: they flow faster when there is more current.',
    params: [volts('V', 'Voltage V', 12), ohms('R', 'Resistance R', 6)],
    target: { sym: 'I', label: 'current', unit: 'A' },
    predict: (p) => p.V / p.R,
    build: (p) => [p.V, { R: p.R }], read: (r) => r.extra.I_R, how: 'read the current through the resistor.',
  }),
  'dc.series2': circuitDemo('series2', {
    caption: 'One path: the same current flows through both resistors.',
    params: [volts('V', 'Battery voltage V', 6), ohms('R1', 'R₁', 10), ohms('R2', 'R₂', 20)],
    target: { sym: 'R_eq', label: 'equivalent resistance', unit: 'Ω' },
    predict: (p) => p.R1 + p.R2,
    build: (p) => [p.V, { R1: p.R1, R2: p.R2 }], read: (r, p) => p.V / r.extra.Isrc, how: 'took R_eq = V / (battery current).',
  }),
  'dc.series3': circuitDemo('series3', {
    caption: 'Three resistors in a chain: one current, three voltage drops.',
    params: [volts('V', 'Battery voltage V', 6), ohms('R1', 'R₁', 2), ohms('R2', 'R₂', 3), ohms('R3', 'R₃', 5)],
    target: { sym: 'R_eq', label: 'equivalent resistance', unit: 'Ω' },
    predict: (p) => p.R1 + p.R2 + p.R3,
    build: (p) => [p.V, { R1: p.R1, R2: p.R2, R3: p.R3 }], read: (r, p) => p.V / r.extra.Isrc, how: 'took R_eq = V / (battery current).',
  }),
  'dc.parallel2': circuitDemo('parallel2', {
    caption: 'Two paths side by side: more dots flow through the smaller resistor.',
    params: [volts('V', 'Battery voltage V', 9), ohms('R1', 'R₁', 6), ohms('R2', 'R₂', 3)],
    target: { sym: 'R_eq', label: 'equivalent resistance', unit: 'Ω' },
    predict: (p) => (p.R1 * p.R2) / (p.R1 + p.R2),
    build: (p) => [p.V, { R1: p.R1, R2: p.R2 }], read: (r, p) => p.V / r.extra.Isrc, how: 'took R_eq = V / (battery current).',
  }),
  'dc.power': circuitDemo('single', {
    caption: 'The heater glows hotter as the power rises. The heat counter adds up the energy released.',
    params: [volts('V', 'Voltage V', 12), num('I', 'Current I', 0.1, 5, 0.1, 0.5, 'A')],
    target: { sym: 'P', label: 'power', unit: 'W' },
    predict: (p) => p.V * p.I,
    build: (p) => [p.V, { R: p.V / p.I }], read: (r) => r.extra.Pheat, how: 'added up the heat I²R·Δt released over 4 s and divided by 4 s.',
  }),
  'dc.emf_internal': circuitDemo('emf', {
    caption: 'The dashed box is the inside of the cell: its own resistance r is in the loop too.',
    params: [num('E', 'EMF E', 0.5, 12, 0.1, 1.5, 'V'), ohms('R', 'Load R', 2.5, 20), num('r', 'Internal r', 0, 5, 0.1, 0.5, 'Ω')],
    target: { sym: 'I', label: 'current', unit: 'A' },
    predict: (p) => p.E / (p.R + p.r),
    build: (p) => [p.E, { R: p.R, r: Math.max(p.r, 1e-6) }], read: (r) => r.extra.Isrc, how: 'read the current leaving the cell.',
  }),
}

// ------------------------------------------------------------------ oscillators

const OSC: Record<string, Demo> = {
  'osc.spring_period': {
    kind: 'spring', caption: 'The trace below records position against time. Change the amplitude: the period doesn\'t move.',
    params: [num('m', 'Mass m', 0.1, 5, 0.1, 0.5, 'kg'), num('k', 'Spring constant k', 5, 500, 5, 200, 'N/m'), num('A', 'Amplitude A', 0.02, 0.5, 0.01, 0.1, 'm')],
    target: { sym: 'T', label: 'period', unit: 's' },
    predict: (p) => 2 * Math.PI * Math.sqrt(p.m / p.k),
    simulate: (p) => {
      const r = springRun(p.m, p.k, p.A)
      return measured(r, r.extra.T, 'Stepped F = −kx forward in time and timed the gaps between passes through the middle.')
    },
  },
  'osc.pendulum_small': {
    kind: 'pendulum', caption: 'The simulation uses the full sin θ, not the small-angle shortcut. Push the release angle up and watch them part ways.',
    params: [num('L', 'Length L', 0.2, 3, 0.05, 1, 'm'), deg('theta0', 'Release angle θ₀', 2, 85, 10)], consts: g,
    target: { sym: 'T', label: 'period', unit: 's' },
    predict: (p) => 2 * Math.PI * Math.sqrt(p.L / G),
    warn: (p) =>
      p.theta0 > (15 * Math.PI) / 180
        ? `A swing of ${Math.round((p.theta0 * 180) / Math.PI)}° is not small: the law's condition (sin θ ≈ θ) fails and the real period is longer.`
        : null,
    simulate: (p) => {
      const r = pendulumRun(p.L, p.theta0)
      return measured(r, r.extra.T, 'Stepped the full swing equation (with sin θ) and timed passes through the bottom.')
    },
  },
  'osc.spring_vmax': {
    kind: 'spring', setup: 'vmax', caption: 'The velocity arrow is longest as the block passes through the middle (x = 0).',
    params: [num('A', 'Amplitude A', 0.02, 0.5, 0.01, 0.1, 'm'), num('k', 'Spring constant k', 5, 500, 5, 50, 'N/m'), num('m', 'Mass m', 0.1, 5, 0.1, 2, 'kg')],
    target: { sym: 'v_max', label: 'top speed', unit: 'm/s' },
    predict: (p) => p.A * Math.sqrt(p.k / p.m),
    simulate: (p) => {
      const r = springRun(p.m, p.k, p.A)
      return measured(r, r.extra.vmax, 'Stepped F = −kx forward in time and recorded the fastest speed.')
    },
  },
}

// ------------------------------------------------------------------ general

const GEN: Record<string, Demo> = {
  'energy.kinetic': {
    kind: 'push', setup: 'energy', caption: 'A steady push brings the block from rest up to speed. The bar shows the work done so far (force × distance).',
    params: [num('m', 'Mass m', 0.5, 50, 0.5, 4, 'kg'), num('v', 'Final speed v', 0.5, 30, 0.5, 6, 'm/s')],
    target: { sym: 'K', label: 'kinetic energy', unit: 'J' },
    predict: (p) => 0.5 * p.m * p.v ** 2,
    simulate: (p) => {
      const F = (p.m * p.v) / 3 // reaches v in about 3 s
      const r = pushRun(F, p.m, { vStop: p.v })
      return measured(r, r.extra.W, 'Pushed with a constant force until the block reached v, adding up force × distance (work) every step.')
    },
  },
  'mech.newton2': {
    kind: 'push', caption: 'Red: the applied force (the only horizontal force; the floor is frictionless).',
    params: [num('F', 'Net force F', 1, 50, 0.5, 12, 'N'), num('m', 'Mass m', 0.5, 20, 0.5, 3, 'kg')],
    target: { sym: 'a', label: 'acceleration', unit: 'm/s²' },
    predict: (p) => p.F / p.m,
    simulate: (p) => {
      const r = pushRun(p.F, p.m, { tMax: 3 })
      return measured(r, r.extra.a, 'Pushed the block for 3 s and measured a = 2x/t² from how far it went.')
    },
  },
}

export const DEMOS: Record<string, Demo> = { ...KIN, ...PROJ, ...INCL, ...ATW, ...COLL, ...DC, ...OSC, ...GEN }

/** SI values from slider positions. */
export function toSIParams(demo: Demo, vals: Record<string, number>): P {
  const p: P = { ...(demo.consts ?? {}) }
  for (const prm of demo.params) {
    const v = vals[prm.sym] ?? prm.value
    p[prm.sym] = prm.deg ? (v * Math.PI) / 180 : v
  }
  return p
}
