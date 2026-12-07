/** Comic-style canvas drawings for the law demos. */
import { fmt } from '../lib/format'
import { AMBER, BLUE, FONT, GREEN, INK, PURPLE, RED, YELLOW, arrow, background, box, readout, tag } from '../workbench/renderers'
import { niceStep } from './physics'
import { CART_LEN, G, SLOPE_L, type Topology } from './sims'
import type { Demo, P, Run } from './types'

export interface LabDraw {
  ctx: CanvasRenderingContext2D
  w: number
  h: number
  demo: Demo
  p: P
  run: Run
  t: number
  wall: number
}

/** Interpolated state at time t. */
export function frameAt(run: Run, t: number): Record<string, number> {
  const ts = run.t
  const out: Record<string, number> = {}
  const n = ts.length
  if (n === 0) return out
  let lo = 0
  let hi = n - 1
  if (t <= ts[0]) hi = 0
  else if (t >= ts[n - 1]) lo = hi = n - 1
  else {
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if (ts[mid] <= t) lo = mid
      else hi = mid
    }
  }
  const a = hi === lo ? 0 : (t - ts[lo]) / (ts[hi] - ts[lo])
  for (const [k, arr] of Object.entries(run.f)) out[k] = arr[lo] + (arr[hi] - arr[lo]) * a
  return out
}

const u = (v: number, unit: string, d = 3) => `${fmt(Math.abs(v) < 1e-9 ? 0 : v, d)}${unit ? ' ' + unit : ''}`

// ------------------------------------------------------------------ track

function track(a: LabDraw) {
  const { ctx, w, h, run, p, t } = a
  const fr = frameAt(run, t)
  const xs = run.f.x
  const target = a.demo.setup === 's' ? p.s : NaN
  const lo = Math.min(0, ...xs)
  const hi = Math.max(...xs, Number.isFinite(target) ? target : 0, 1e-6)
  // leave room for the velocity arrow (up to 110 px) on whichever side the cart heads
  const room = Math.min(120, w * 0.18)
  const mL = 40 + (run.f.v.some((v) => v < 0) ? room : 20)
  const mR = 40 + (run.f.v.some((v) => v > 0) ? room : 20)
  const X = (x: number) => mL + ((x - lo) / (hi - lo || 1)) * (w - mL - mR)
  const yT = h * 0.62
  // track
  ctx.fillStyle = '#e5e7eb'
  ctx.fillRect(0, yT + 16, w, h - yT - 16)
  ctx.strokeStyle = INK
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(0, yT + 16)
  ctx.lineTo(w, yT + 16)
  ctx.stroke()
  // ticks
  const step = niceStep((hi - lo) / Math.max(3, Math.min(8, (w - mL - mR) / 70))) // ~70 px between ticks
  ctx.font = `700 11px ${FONT}`
  ctx.fillStyle = '#4b5563'
  ctx.textAlign = 'center'
  for (let x = Math.ceil(lo / step) * step; x <= hi + 1e-9; x += step) {
    ctx.fillRect(X(x) - 1, yT + 16, 2, 8)
    ctx.fillText(`${fmt(x, 3)} m`, X(x), yT + 34)
  }
  // start + target flags
  const flag = (x: number, label: string, color: string) => {
    ctx.strokeStyle = INK
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(X(x), yT + 16)
    ctx.lineTo(X(x), yT - 60)
    ctx.stroke()
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(X(x), yT - 60)
    ctx.lineTo(X(x) + 26, yT - 52)
    ctx.lineTo(X(x), yT - 44)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    tag(ctx, label, X(x), yT - 76, { align: 'center', size: 12 })
  }
  flag(0, 'start', GREEN)
  if (Number.isFinite(target)) flag(target, `s = ${fmt(target)} m`, RED)
  // ghosts at equal time steps
  const dt = niceStep(run.duration / 8)
  let lastLabel = -Infinity
  for (let k = 1; k * dt < Math.min(t, run.duration) - 1e-9; k++) {
    const g = frameAt(run, k * dt)
    ctx.globalAlpha = 0.28
    box(ctx, X(g.x), yT - 6, 44, 28, BLUE)
    ctx.globalAlpha = 1
    ctx.fillStyle = '#374151'
    ctx.font = `700 10px ${FONT}`
    ctx.textAlign = 'center'
    if (Math.abs(X(g.x) - lastLabel) > 34) {
      ctx.fillText(`${fmt(k * dt, 3)} s`, X(g.x), yT + 52)
      lastLabel = X(g.x)
    }
  }
  // cart
  box(ctx, X(fr.x), yT - 6, 44, 28, BLUE)
  for (const dx of [-12, 12]) {
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    ctx.arc(X(fr.x) + dx, yT + 10, 6, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.lineWidth = 2
    ctx.stroke()
  }
  const vmax = Math.max(...run.f.v.map(Math.abs), 1e-6)
  const L = (fr.v / vmax) * 110
  if (Math.abs(L) > 3) arrow(ctx, X(fr.x), yT - 34, X(fr.x) + L, yT - 34, PURPLE)
  readout(ctx, [`t = ${u(t, 's')}`, `x = ${u(fr.x, 'm')}`, `v = ${u(fr.v, 'm/s')}`, `a = ${u(run.extra.a, 'm/s²')}`], 12, 12)
}

// ------------------------------------------------------------------ projectile

function projectile(a: LabDraw) {
  const { ctx, w, h, run, t } = a
  const fr = frameAt(run, t)
  const { h: h0 } = run.extra
  const xMax = Math.max(...run.f.x, 1e-6)
  const yMax = Math.max(...run.f.y, 1e-6)
  const ml = h0 > 0 ? 90 : 50
  const mr = 90
  const mt = 60
  const mb = 50
  const s = Math.min((w - ml - mr) / xMax, (h - mt - mb) / yMax)
  const X = (x: number) => ml + x * s
  const Y = (y: number) => h - mb - y * s
  // ground
  ctx.fillStyle = '#bbf7d0'
  ctx.fillRect(0, Y(0), w, h - Y(0))
  ctx.strokeStyle = INK
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(0, Y(0))
  ctx.lineTo(w, Y(0))
  ctx.stroke()
  if (h0 > 0) {
    ctx.fillStyle = '#d6d3d1'
    ctx.fillRect(0, Y(h0), X(0), Y(0) - Y(h0))
    ctx.strokeRect(0, Y(h0), X(0), Y(0) - Y(h0))
    tag(ctx, `h = ${fmt(h0)} m`, X(0) - 8, (Y(h0) + Y(0)) / 2, { align: 'right', size: 12 })
  }
  // full path (dashed) and travelled path (solid)
  ctx.setLineDash([6, 6])
  ctx.strokeStyle = '#9ca3af'
  ctx.lineWidth = 2
  ctx.beginPath()
  run.f.x.forEach((x, i) => (i ? ctx.lineTo(X(x), Y(run.f.y[i])) : ctx.moveTo(X(x), Y(run.f.y[i]))))
  ctx.stroke()
  ctx.setLineDash([])
  ctx.strokeStyle = BLUE
  ctx.lineWidth = 3
  ctx.beginPath()
  for (let i = 0; i < run.t.length && run.t[i] <= t; i++) (i ? ctx.lineTo : ctx.moveTo).call(ctx, X(run.f.x[i]), Y(run.f.y[i]))
  ctx.lineTo(X(fr.x), Y(fr.y))
  ctx.stroke()
  // apex line once passed
  const done = t >= run.duration - 1e-9
  if (fr.vy <= 0 && run.extra.H > 1e-6) {
    const yA = Y(run.extra.Hy)
    ctx.setLineDash([4, 4])
    ctx.strokeStyle = AMBER
    ctx.beginPath()
    ctx.moveTo(X(0), yA)
    ctx.lineTo(w - mr, yA)
    ctx.stroke()
    ctx.setLineDash([])
    tag(ctx, `top: ${fmt(run.extra.H)} m above launch`, w - mr, yA - 14, { align: 'right', size: 12 })
  }
  if (done) {
    const yb = Y(0) + 24
    ctx.strokeStyle = INK
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(X(0), yb)
    ctx.lineTo(X(run.extra.R), yb)
    ctx.stroke()
    tag(ctx, `${fmt(run.extra.R)} m`, (X(0) + X(run.extra.R)) / 2, yb, { align: 'center', size: 12, fill: '#e0f2fe' })
  }
  // velocity components
  const vs = 3.2
  arrow(ctx, X(fr.x), Y(fr.y), X(fr.x) + fr.vx * vs, Y(fr.y), GREEN, 3)
  arrow(ctx, X(fr.x), Y(fr.y), X(fr.x), Y(fr.y) - fr.vy * vs, BLUE, 3)
  ctx.fillStyle = YELLOW
  ctx.strokeStyle = INK
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(X(fr.x), Y(fr.y), 9, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  readout(ctx, [`t = ${u(t, 's')}`, `x = ${u(fr.x, 'm')}`, `y = ${u(fr.y, 'm')}`, `vx = ${u(fr.vx, 'm/s')}`, `vy = ${u(fr.vy, 'm/s')}`], 12, 12)
}

// ------------------------------------------------------------------ incline

function incline(a: LabDraw) {
  const { ctx, w, h, run, p, t } = a
  const fr = frameAt(run, t)
  const th = p.theta
  const mu = p.mu_k ?? 0
  const base = SLOPE_L * Math.cos(th)
  const rise = SLOPE_L * Math.sin(th)
  const s = Math.min((w - 240) / base, (h - 150) / rise)
  const x0 = (w - base * s) / 2 - 40
  const yB = h - 80
  const top = [x0, yB - rise * s]
  const bot = [x0 + base * s, yB]
  // ground + wedge
  ctx.strokeStyle = INK
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(0, yB)
  ctx.lineTo(w, yB)
  ctx.stroke()
  ctx.fillStyle = '#fde68a'
  ctx.beginPath()
  ctx.moveTo(top[0], top[1])
  ctx.lineTo(bot[0], bot[1])
  ctx.lineTo(top[0], yB)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(bot[0], bot[1], 40, Math.PI, Math.PI + th)
  ctx.stroke()
  tag(ctx, `θ = ${Math.round((th * 180) / Math.PI)}°`, bot[0] - 58, bot[1] - 16, { align: 'right', size: 12 })
  // block
  const ux = Math.cos(th)
  const uy = Math.sin(th)
  const nx = Math.sin(th)
  const ny = -Math.cos(th)
  const bs = 36
  const cx = top[0] + fr.s * s * ux + nx * (bs / 2 + 2)
  const cy = top[1] + fr.s * s * uy + ny * (bs / 2 + 2)
  box(ctx, cx, cy, bs, bs, '#f472b6', th)
  // forces (per kg, 4.5 px per m/s²)
  const k = 4.5
  arrow(ctx, cx, cy, cx, cy + G * k, BLUE, 3)
  tag(ctx, 'mg', cx + 6, cy + G * k + 4, { size: 11 })
  const N = run.extra.N
  arrow(ctx, cx, cy, cx + nx * N * k, cy + ny * N * k, GREEN, 3)
  tag(ctx, 'N', cx + nx * N * k + 4, cy + ny * N * k - 10, { size: 11 })
  if (mu > 0) {
    const f = run.extra.stuck ? run.extra.gAlong : run.extra.friction
    arrow(ctx, cx, cy, cx - ux * f * k, cy - uy * f * k, RED, 3)
    tag(ctx, run.extra.stuck ? 'friction (static)' : 'friction', cx - ux * f * k - 6, cy - uy * f * k - 12, { size: 11, align: 'right' })
  }
  if (run.extra.stuck) tag(ctx, 'The block stays put', w / 2, 30, { align: 'center', fill: '#fef3c7' })
  readout(ctx, [`t = ${u(t, 's')}`, `s = ${u(fr.s, 'm')}`, `v = ${u(fr.v, 'm/s')}`], 12, 12)
}

// ------------------------------------------------------------------ Atwood

function atwood(a: LabDraw) {
  const { ctx, w, h, run, t } = a
  const fr = frameAt(run, t)
  const { m1, m2 } = run.extra
  const cx = w / 2
  const py = 70
  const r = 36
  const s = Math.max(20, (h - 230) / 2.45) // px per metre: room for a 1.2 m rise and a 1.2 m fall
  ctx.fillStyle = '#e5e7eb'
  ctx.fillRect(cx - 90, 14, 180, 14)
  ctx.strokeStyle = INK
  ctx.lineWidth = 3
  ctx.strokeRect(cx - 90, 14, 180, 14)
  ctx.beginPath()
  ctx.moveTo(cx, 28)
  ctx.lineTo(cx, py)
  ctx.stroke()
  const y0 = py + r + 12 + 1.2 * s
  const y1 = y0 + fr.d1 * s
  const y2 = y0 + fr.d2 * s
  const side = (x: number, y: number, m: number, fill: string, label: string) => {
    ctx.strokeStyle = INK
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(x, py)
    ctx.lineTo(x, y)
    ctx.stroke()
    const size = 30 + Math.sqrt(m) * 12
    box(ctx, x, y + size / 2, size, size, fill)
    tag(ctx, label, x + (x < cx ? -size / 2 - 10 : size / 2 + 10), y + size / 2, { align: x < cx ? 'right' : 'left', size: 12 })
    const k = 0.9 // px per N
    const Wt = m * G
    arrow(ctx, x, y + size, x, y + size + Wt * k, BLUE, 3)
    arrow(ctx, x, y, x, y - (fr.T ?? 0) * k, GREEN, 3)
  }
  side(cx - r, y1, m1, '#fbbf24', `m₁ = ${fmt(m1)} kg`)
  side(cx + r, y2, m2, '#2dd4bf', `m₂ = ${fmt(m2)} kg`)
  // pulley on top of the ropes
  ctx.fillStyle = '#fff'
  ctx.beginPath()
  ctx.arc(cx, py, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.lineWidth = 4
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(cx, py, 5, 0, Math.PI * 2)
  ctx.fillStyle = INK
  ctx.fill()
  readout(ctx, [`t = ${u(t, 's')}`, `v = ${u(fr.v1, 'm/s')}`, `T = ${u(fr.T ?? 0, 'N')}`, 'green: tension  blue: weight'], 12, 12)
}

// ------------------------------------------------------------------ collision

function collision(a: LabDraw) {
  const { ctx, w, h, run, t } = a
  const fr = frameAt(run, t)
  const { m1, m2 } = run.extra
  const lo = Math.min(...run.f.x1) - CART_LEN
  const hi = Math.max(...run.f.x2) + CART_LEN
  const vArrow = Math.min(w * 0.18, Math.max(...run.f.v1.map(Math.abs), ...run.f.v2.map(Math.abs)) * 14 + 16)
  const s = (w - 80 - 2 * vArrow) / (hi - lo)
  const X = (x: number) => 40 + vArrow + (x - lo) * s
  const yG = h * 0.66
  ctx.fillStyle = '#e5e7eb'
  ctx.fillRect(0, yG, w, h - yG)
  ctx.strokeStyle = INK
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(0, yG)
  ctx.lineTo(w, yG)
  ctx.stroke()
  const cart = (x: number, m: number, v: number, fill: string, label: string, lift = 0) => {
    const bw = CART_LEN * s
    const bh = 26 + Math.sqrt(m) * 10
    box(ctx, X(x), yG - 10 - bh / 2, bw - 4, bh, fill)
    for (const dx of [-bw / 3, bw / 3]) {
      ctx.fillStyle = '#fff'
      ctx.beginPath()
      ctx.arc(X(x) + dx, yG - 8, 7, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = INK
      ctx.lineWidth = 2
      ctx.stroke()
    }
    tag(ctx, label, X(x), yG + 24 + lift * 0.8, { align: 'center', size: 12 })
    if (Math.abs(v) > 0.05) arrow(ctx, X(x), yG - 30 - bh - lift, X(x) + v * 14, yG - 30 - bh - lift, PURPLE, 3)
    tag(ctx, `v = ${fmt(v, 3)} m/s`, X(x), yG - 56 - bh - lift, { align: 'center', size: 11 })
  }
  cart(fr.x1, m1, fr.v1, '#38bdf8', `m₁ = ${fmt(m1)} kg`)
  const close = (fr.x2 - fr.x1) * s < 150 // labels would collide: lift cart 2's
  cart(fr.x2, m2, fr.v2, '#fde047', `m₂ = ${fmt(m2)} kg`, close ? 34 : 0)
  const p = m1 * fr.v1 + m2 * fr.v2
  const KE = 0.5 * m1 * fr.v1 ** 2 + 0.5 * m2 * fr.v2 ** 2
  readout(ctx, [`t = ${u(t, 's')}`, `total momentum = ${u(p, 'kg·m/s')}`, `kinetic energy = ${u(KE, 'J')}`, run.extra.sticky ? 'sticky' : 'bouncy (elastic)'], 12, 12)
}

// ------------------------------------------------------------------ circuits

type Pt = [number, number]

function zigzag(ctx: CanvasRenderingContext2D, x: number, y: number, vertical: boolean, fill?: string) {
  const L = 54
  const amp = 9
  ctx.save()
  ctx.translate(x, y)
  if (vertical) ctx.rotate(Math.PI / 2)
  ctx.fillStyle = '#fff'
  ctx.fillRect(-L / 2 - 2, -amp - 4, L + 4, 2 * amp + 8)
  if (fill) {
    ctx.fillStyle = fill
    ctx.fillRect(-L / 2, -amp - 2, L, 2 * amp + 4)
  }
  ctx.strokeStyle = '#db2777'
  ctx.lineWidth = 4
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(-L / 2, 0)
  for (let i = 0; i < 6; i++) ctx.lineTo(-L / 2 + ((i + 0.5) * L) / 6, i % 2 ? amp : -amp)
  ctx.lineTo(L / 2, 0)
  ctx.stroke()
  ctx.restore()
}

function cell(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = '#fff'
  ctx.fillRect(x - 24, y - 12, 48, 24)
  ctx.fillStyle = INK
  ctx.fillRect(x - 22, y - 8, 44, 4)
  ctx.fillRect(x - 12, y + 4, 24, 7)
  ctx.font = `700 13px ${FONT}`
  ctx.textAlign = 'right'
  ctx.fillText('+', x - 26, y - 10)
}

function pathLen(pts: Pt[]) {
  let L = 0
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
  return L
}

function pointAt(pts: Pt[], d: number): Pt {
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
    if (d <= seg) {
      const f = seg ? d / seg : 0
      return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f]
    }
    d -= seg
  }
  return pts[pts.length - 1]
}

function circuit(a: LabDraw) {
  const { ctx, w, h, run, wall, t } = a
  const topo = a.demo.setup as Topology
  const e = run.extra
  const L = w * 0.16
  const R = w * 0.8
  const M = (L + R) / 2
  const T = h * 0.2
  const B = h * 0.8
  const loop = (I: number, pts: Pt[]) => ({ I, pts })
  const outer: Pt[] = [[L, B], [L, T], [R, T], [R, B], [L, B]]
  let loops: { I: number; pts: Pt[] }[] = [loop(e.Isrc, outer)]
  const parts: { name: string; x: number; y: number; vertical: boolean; side: 'above' | 'right' }[] = []
  if (topo === 'single') parts.push({ name: 'R', x: R, y: (T + B) / 2, vertical: true, side: 'right' })
  if (topo === 'series2') parts.push({ name: 'R1', x: M, y: T, vertical: false, side: 'above' }, { name: 'R2', x: R, y: (T + B) / 2, vertical: true, side: 'right' })
  if (topo === 'series3')
    parts.push(
      { name: 'R1', x: L + (R - L) * 0.33, y: T, vertical: false, side: 'above' },
      { name: 'R2', x: L + (R - L) * 0.7, y: T, vertical: false, side: 'above' },
      { name: 'R3', x: R, y: (T + B) / 2, vertical: true, side: 'right' },
    )
  if (topo === 'parallel2') {
    loops = [
      loop(e.Isrc, [[M, B], [L, B], [L, T], [M, T]]), // shared: carries both branch currents
      loop(e.I_R1, [[M, T], [M, B]]),
      loop(e.I_R2, [[M, T], [R, T], [R, B], [M, B]]),
    ]
    parts.push({ name: 'R1', x: M, y: (T + B) / 2, vertical: true, side: 'right' }, { name: 'R2', x: R, y: (T + B) / 2, vertical: true, side: 'right' })
  }
  if (topo === 'emf') parts.push({ name: 'r', x: L, y: T + (B - T) * 0.28, vertical: true, side: 'right' }, { name: 'R', x: R, y: (T + B) / 2, vertical: true, side: 'right' })
  // wires
  ctx.strokeStyle = INK
  ctx.lineWidth = 4
  for (const lp of loops) {
    ctx.beginPath()
    lp.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    ctx.stroke()
  }
  // charges
  const Imax = Math.max(...loops.map((l) => Math.abs(l.I)), 1e-9)
  ctx.fillStyle = YELLOW
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.5
  for (const lp of loops) {
    const len = pathLen(lp.pts)
    const speed = 110 * (Math.abs(lp.I) / Imax)
    for (let d = 0; d < len; d += 30) {
      let pos = (d + wall * speed) % len
      if (pos < 0) pos += len
      const [x, y] = pointAt(lp.pts, pos)
      ctx.beginPath()
      ctx.arc(x, y, 4.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
  }
  // cell (+ internal resistance box)
  const cy = topo === 'emf' ? T + (B - T) * 0.65 : (T + B) / 2
  cell(ctx, L, cy)
  const srcLabel = topo === 'emf' ? `E = ${fmt(e.E)} V` : `V = ${fmt(e.E)} V`
  tag(ctx, srcLabel, L - 30, cy, { align: 'right', size: 12 })
  if (topo === 'emf') {
    ctx.setLineDash([6, 5])
    ctx.strokeStyle = '#6b7280'
    ctx.lineWidth = 2
    ctx.strokeRect(L - 40, T + 12, 80, B - T - 24)
    ctx.setLineDash([])
    tag(ctx, 'inside the cell', L, B + 22, { align: 'center', size: 11 })
    tag(ctx, `terminal voltage = ${fmt(e.Vterm)} V`, M, B + 22, { align: 'center', size: 11, fill: '#f3f4f6' })
  }
  // resistors
  const isHeater = a.demo.target.sym === 'P'
  for (const part of parts) {
    const glow = isHeater ? `rgba(249,115,22,${Math.min(0.85, (e[`V_${part.name}`] * e[`I_${part.name}`]) / 60)})` : undefined
    zigzag(ctx, part.x, part.y, part.vertical, glow)
    const name = part.name.replace('R1', 'R₁').replace('R2', 'R₂').replace('R3', 'R₃')
    const lines = [`${name} = ${fmt(e[`R_${part.name}`])} Ω`, `${fmt(e[`I_${part.name}`])} A`]
    if (part.side === 'right') {
      tag(ctx, lines[0], part.x + 18, part.y - 12, { size: 12 })
      tag(ctx, lines[1], part.x + 18, part.y + 14, { size: 11, fill: '#dcfce7' })
    } else {
      tag(ctx, lines[0], part.x, part.y - 34, { size: 12, align: 'center' })
      tag(ctx, lines[1], part.x, part.y + 30, { size: 11, align: 'center', fill: '#dcfce7' })
    }
  }
  const lines = [`battery current = ${fmt(e.Isrc)} A`]
  if (isHeater) lines.push(`heat so far = ${fmt(e.Pheat * t)} J`)
  lines.push('yellow dots: charge flow')
  readout(ctx, lines, 12, 12)
}

// ------------------------------------------------------------------ oscillators

function strip(ctx: CanvasRenderingContext2D, run: Run, key: string, t: number, x: number, y: number, w: number, h: number, label: string, scale: number) {
  ctx.fillStyle = '#fff'
  ctx.fillRect(x, y, w, h)
  ctx.strokeStyle = INK
  ctx.lineWidth = 2
  ctx.strokeRect(x, y, w, h)
  ctx.strokeStyle = '#d1d5db'
  ctx.beginPath()
  ctx.moveTo(x, y + h / 2)
  ctx.lineTo(x + w, y + h / 2)
  ctx.stroke()
  ctx.strokeStyle = BLUE
  ctx.lineWidth = 2.5
  ctx.beginPath()
  const D = run.duration || 1
  for (let i = 0; i < run.t.length && run.t[i] <= t; i++) {
    const px = x + (run.t[i] / D) * w
    const py = y + h / 2 - (run.f[key][i] / scale) * (h / 2 - 6)
    if (i) ctx.lineTo(px, py)
    else ctx.moveTo(px, py)
  }
  ctx.stroke()
  ctx.font = `700 11px ${FONT}`
  ctx.fillStyle = '#374151'
  ctx.textAlign = 'left'
  ctx.fillText(label, x + 6, y + 13)
}

function spring(a: LabDraw) {
  const { ctx, w, h, run, t } = a
  const fr = frameAt(run, t)
  const A = run.extra.A
  const yS = h * 0.38
  const wallX = 40
  const eqX = w * 0.5
  const s = (w * 0.3) / Math.max(A, 1e-6)
  const bx = eqX + fr.x * s
  ctx.fillStyle = '#e5e7eb'
  ctx.fillRect(0, yS + 28, w, 6)
  ctx.fillStyle = '#d6d3d1'
  ctx.fillRect(wallX - 16, yS - 50, 16, 84)
  ctx.strokeStyle = INK
  ctx.lineWidth = 3
  ctx.strokeRect(wallX - 16, yS - 50, 16, 84)
  // spring coils
  const coils = 14
  ctx.strokeStyle = PURPLE
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(wallX, yS)
  const x1 = bx - 30
  for (let i = 0; i <= coils; i++) ctx.lineTo(wallX + 14 + ((x1 - wallX - 28) * i) / coils, yS + (i % 2 ? -14 : 14) * (i === 0 || i === coils ? 0 : 1))
  ctx.lineTo(x1, yS)
  ctx.stroke()
  // equilibrium line
  ctx.setLineDash([4, 4])
  ctx.strokeStyle = '#6b7280'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(eqX, yS - 60)
  ctx.lineTo(eqX, yS + 40)
  ctx.stroke()
  ctx.setLineDash([])
  tag(ctx, 'x = 0', eqX, yS - 70, { align: 'center', size: 11 })
  box(ctx, bx, yS, 60, 52, '#fb923c')
  const vmax = Math.max(run.extra.vmax ?? 1e-6, 1e-6)
  if (Math.abs(fr.v) > vmax * 0.02) arrow(ctx, bx, yS - 44, bx + (fr.v / vmax) * 90, yS - 44, PURPLE, 3)
  strip(ctx, run, 'x', t % (run.duration || 1), 20, h * 0.66, w - 40, h * 0.3, 'position x vs time', A)
  readout(ctx, [`t = ${u(t, 's')}`, `x = ${u(fr.x, 'm')}`, `v = ${u(fr.v, 'm/s')}`], w - 160, 12)
}

function pendulum(a: LabDraw) {
  const { ctx, w, h, run, t } = a
  const fr = frameAt(run, t)
  const { theta0 } = run.extra
  const px = w * 0.38
  const py = 34
  const len = h * 0.5
  ctx.fillStyle = '#e5e7eb'
  ctx.fillRect(px - 80, py - 14, 160, 12)
  ctx.strokeStyle = INK
  ctx.lineWidth = 3
  ctx.strokeRect(px - 80, py - 14, 160, 12)
  // amplitude arc
  ctx.setLineDash([4, 5])
  ctx.strokeStyle = '#9ca3af'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(px, py, len, Math.PI / 2 - theta0, Math.PI / 2 + theta0)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(px, py)
  ctx.lineTo(px, py + len + 20)
  ctx.stroke()
  ctx.setLineDash([])
  const bx = px + len * Math.sin(fr.th)
  const by = py + len * Math.cos(fr.th)
  ctx.strokeStyle = INK
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(px, py)
  ctx.lineTo(bx, by)
  ctx.stroke()
  ctx.fillStyle = '#fb923c'
  ctx.beginPath()
  ctx.arc(bx, by, 16, 0, Math.PI * 2)
  ctx.fill()
  ctx.lineWidth = 3
  ctx.stroke()
  tag(ctx, `θ₀ = ${Math.round((theta0 * 180) / Math.PI)}°`, px + 12, py + 34, { size: 12 })
  strip(ctx, run, 'th', t % (run.duration || 1), 20, h * 0.68, w - 40, h * 0.28, 'angle θ vs time', theta0)
  readout(ctx, [`t = ${u(t, 's')}`, `θ = ${u((fr.th * 180) / Math.PI, '°')}`, `L = ${u(run.extra.L, 'm')}`], w - 150, 12)
}

// ------------------------------------------------------------------ push

function push(a: LabDraw) {
  const { ctx, w, h, run, t } = a
  const fr = frameAt(run, t)
  const { F, m } = run.extra
  const xMax = Math.max(...run.f.x, 1e-6)
  const yG = h * 0.6
  const X = (x: number) => 90 + (x / xMax) * (w - 200)
  ctx.fillStyle = '#e5e7eb'
  ctx.fillRect(0, yG, w, h - yG)
  ctx.strokeStyle = INK
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(0, yG)
  ctx.lineTo(w, yG)
  ctx.stroke()
  const size = 36 + Math.sqrt(m) * 8
  const bx = X(fr.x)
  box(ctx, bx, yG - size / 2, size, size, '#a78bfa')
  tag(ctx, `m = ${fmt(m)} kg`, bx, yG + 22, { align: 'center', size: 12 })
  const fl = 30 + Math.min(F, 60) * 1.5
  arrow(ctx, bx - size / 2 - fl, yG - size / 2, bx - size / 2 - 4, yG - size / 2, RED, 4)
  tag(ctx, `F = ${fmt(F)} N`, bx - size / 2 - fl / 2, yG - size / 2 - 22, { align: 'center', size: 12 })
  const vmax = Math.max(...run.f.v, 1e-6)
  if (fr.v > vmax * 0.02) arrow(ctx, bx, yG - size - 18, bx + (fr.v / vmax) * 90, yG - size - 18, PURPLE, 3)
  const lines = [`t = ${u(t, 's')}`, `x = ${u(fr.x, 'm')}`, `v = ${u(fr.v, 'm/s')}`]
  if (a.demo.setup === 'energy') {
    // work bar vs ½mv² of the current speed
    const Wmax = Math.max(...run.f.W, 1e-6)
    const bw = w - 220
    const by = h - 46
    ctx.fillStyle = '#fff'
    ctx.fillRect(110, by, bw, 22)
    ctx.fillStyle = AMBER
    ctx.fillRect(110, by, (fr.W / Wmax) * bw, 22)
    ctx.strokeStyle = INK
    ctx.lineWidth = 2
    ctx.strokeRect(110, by, bw, 22)
    ctx.font = `700 12px ${FONT}`
    ctx.fillStyle = INK
    ctx.textAlign = 'right'
    ctx.fillText('work done', 102, by + 15)
    ctx.textAlign = 'left'
    ctx.fillText(`${fmt(fr.W)} J`, 116 + bw, by + 15)
    lines.push(`work F·x = ${u(fr.W, 'J')}`, `½mv² now = ${u(0.5 * m * fr.v ** 2, 'J')}`)
  }
  readout(ctx, lines, 12, 12)
}

export function drawLab(a: LabDraw) {
  background(a.ctx, a.w, a.h)
  const k = a.demo.kind
  if (k === 'track') track(a)
  else if (k === 'projectile') projectile(a)
  else if (k === 'incline') incline(a)
  else if (k === 'atwood') atwood(a)
  else if (k === 'collision') collision(a)
  else if (k === 'circuit') circuit(a)
  else if (k === 'spring') spring(a)
  else if (k === 'pendulum') pendulum(a)
  else push(a)
}
