import { displayValue, fmt, sym } from '../lib/format'
import type { Scene, Simulation } from '../lib/types'

/** Region on the canvas linked to a known (L1: click either side to highlight both). */
export interface HitBox {
  symbol: string
  x: number
  y: number
  w: number
  h: number
}

export interface DrawArgs {
  ctx: CanvasRenderingContext2D
  w: number
  h: number
  sim: Simulation
  scene: Scene
  t: number // seconds into the run
  wall: number // wall-clock seconds (for looping effects such as circuit charge flow)
  selected: string | null
  targetDone: boolean
}

export const INK = '#0a0a0a'
export const BLUE = '#3b82f6'
export const GREEN = '#10b981'
export const PURPLE = '#8b5cf6'
export const RED = '#ef4444'
export const AMBER = '#f59e0b'
export const YELLOW = '#fde047'
export const FONT = '"Comic Neue", cursive'

// ------------------------------------------------------------------ helpers

export function frameAt(sim: Simulation, t: number): Record<string, number> {
  const ts = sim.trajectory.t
  const out: Record<string, number> = {}
  if (!ts || ts.length === 0) return out
  const n = ts.length
  const t0 = ts[0]
  const t1 = ts[n - 1]
  let f = n === 1 ? 0 : ((Math.min(Math.max(t, t0), t1) - t0) / (t1 - t0 || 1)) * (n - 1)
  if (!Number.isFinite(f)) f = 0
  const i = Math.min(Math.floor(f), n - 1)
  const j = Math.min(i + 1, n - 1)
  const a = f - i
  for (const [k, arr] of Object.entries(sim.trajectory)) {
    out[k] = arr[i] + (arr[j] - arr[i]) * a
  }
  return out
}

/** Canvas height / width for a scene (projectiles keep equal axis scales, so fit the arc). */
export function aspectFor(scene: Scene, sim: Simulation, w: number): number {
  if (scene.family === 'projectile') {
    const xMax = Math.max(...sim.trajectory.x, 1e-6)
    const yMax = Math.max(...sim.trajectory.y, sim.meta.h0 ?? 0, 1e-6)
    const px = (w - 150) * (yMax / xMax) + 130
    return Math.min(0.6, Math.max(0.36, px / w))
  }
  return 0.56
}

export function duration(sim: Simulation): number {
  const ts = sim.trajectory.t
  return ts && ts.length > 1 ? ts[ts.length - 1] : 0
}

function knownText(scene: Scene, symbol: string): string | null {
  const k = scene.knowns.find((x) => x.symbol === symbol)
  if (!k) return null
  const d = displayValue(k.value_si, k.unit)
  return `${sym(symbol)} = ${fmt(d.value)}${d.unit === '°' ? '°' : d.unit ? ' ' + d.unit : ''}`
}

/** Comic caption box; returns its bounds. */
export function tag(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  opts: { fill?: string; color?: string; align?: 'left' | 'center' | 'right'; size?: number; bold?: boolean } = {},
): { x: number; y: number; w: number; h: number } {
  const size = opts.size ?? 14
  ctx.font = `${opts.bold === false ? 400 : 700} ${size}px ${FONT}`
  const tw = ctx.measureText(text).width
  const pad = 6
  const w = tw + pad * 2
  const h = size + pad * 2 - 2
  let bx = x
  if (opts.align === 'center') bx = x - w / 2
  if (opts.align === 'right') bx = x - w
  const by = y - h / 2
  ctx.fillStyle = opts.fill ?? '#fff'
  ctx.strokeStyle = INK
  ctx.lineWidth = 2
  ctx.fillRect(bx, by, w, h)
  ctx.strokeRect(bx, by, w, h)
  ctx.fillStyle = opts.color ?? INK
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.fillText(text, bx + pad, by + h / 2 + 1)
  return { x: bx, y: by, w, h }
}

function knownTag(
  a: DrawArgs,
  hits: HitBox[],
  symbol: string,
  x: number,
  y: number,
  align: 'left' | 'center' | 'right' = 'left',
) {
  const text = knownText(a.scene, symbol)
  if (!text) return
  const k = a.scene.knowns.find((q) => q.symbol === symbol)
  const assumed = k?.span === 'constant'
  const sel = a.selected === symbol
  const box = tag(a.ctx, assumed ? `${text} (assumed)` : text, x, y, {
    align,
    fill: sel ? YELLOW : '#fff',
  })
  hits.push({ symbol, ...box })
}

/** Shorten the segment (x0,y0)→(x1,y1) so its tip stays inside the canvas (with padding). */
function keepInside(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, pad = 8): [number, number] {
  const t = ctx.getTransform()
  const W = ctx.canvas.width / (t.a || 1)
  const H = ctx.canvas.height / (t.d || 1)
  if (!(W > 0 && H > 0) || x0 < 0 || x0 > W || y0 < 0 || y0 > H) return [x1, y1]
  let f = 1
  const dx = x1 - x0
  const dy = y1 - y0
  if (x0 + dx > W - pad && dx > 0) f = Math.min(f, (W - pad - x0) / dx)
  if (x0 + dx < pad && dx < 0) f = Math.min(f, (pad - x0) / dx)
  if (y0 + dy > H - pad && dy > 0) f = Math.min(f, (H - pad - y0) / dy)
  if (y0 + dy < pad && dy < 0) f = Math.min(f, (pad - y0) / dy)
  f = Math.max(0, f)
  return [x0 + dx * f, y0 + dy * f]
}

export function arrow(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color: string, width = 4) {
  // only for untransformed drawing: rotated/translated contexts keep the arrow as given
  const tf = ctx.getTransform()
  if (tf.b === 0 && tf.c === 0 && tf.e === 0 && tf.f === 0) [x1, y1] = keepInside(ctx, x0, y0, x1, y1)
  const dx = x1 - x0
  const dy = y1 - y0
  const len = Math.hypot(dx, dy)
  if (len < 2) return
  const ux = dx / len
  const uy = dy / len
  const head = Math.min(14, len * 0.45)
  ctx.lineCap = 'round'
  ctx.strokeStyle = INK
  ctx.lineWidth = width + 3
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.lineTo(x1 - ux * head * 0.6, y1 - uy * head * 0.6)
  ctx.stroke()
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x1 - ux * head - uy * head * 0.55, y1 - uy * head + ux * head * 0.55)
  ctx.lineTo(x1 - ux * head + uy * head * 0.55, y1 - uy * head - ux * head * 0.55)
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 2
  ctx.stroke()
}

export function background(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = 'rgba(0,0,0,0.07)'
  for (let y = 6; y < h; y += 14) for (let x = 6 + ((y / 14) % 2) * 7; x < w; x += 14) ctx.fillRect(x, y, 1.6, 1.6)
}

export function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, angle = 0) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.fillStyle = 'rgba(0,0,0,1)'
  ctx.fillRect(-w / 2 + 4, -h / 2 + 4, w, h)
  ctx.fillStyle = fill
  ctx.fillRect(-w / 2, -h / 2, w, h)
  ctx.strokeStyle = INK
  ctx.lineWidth = 3
  ctx.strokeRect(-w / 2, -h / 2, w, h)
  ctx.restore()
}

export function readout(ctx: CanvasRenderingContext2D, lines: string[], x: number, y: number) {
  ctx.font = `700 13px ${FONT}`
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 16
  const h = lines.length * 18 + 10
  ctx.fillStyle = '#fff'
  ctx.strokeStyle = INK
  ctx.lineWidth = 2
  ctx.fillRect(x, y, w, h)
  ctx.strokeRect(x, y, w, h)
  ctx.fillStyle = INK
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  lines.forEach((l, i) => ctx.fillText(l, x + 8, y + 14 + i * 18))
}

// ------------------------------------------------------------------ families

function projectile(a: DrawArgs): HitBox[] {
  const { ctx, w, h, sim } = a
  const hits: HitBox[] = []
  const xs = sim.trajectory.x
  const ys = sim.trajectory.y
  const h0 = sim.meta.h0 ?? 0
  const xMax = Math.max(...xs, 1e-6)
  const yMax = Math.max(...ys, h0, 1e-6)
  const m = { l: 70, r: 80, t: 50, b: 56 }
  const s = Math.min((w - m.l - m.r) / xMax, (h - m.t - m.b) / yMax)
  const X = (x: number) => m.l + x * s
  const Y = (y: number) => h - m.b - y * s
  // ground
  ctx.fillStyle = '#bbf7d0'
  ctx.fillRect(0, Y(0), w, h - Y(0))
  ctx.strokeStyle = INK
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(0, Y(0))
  ctx.lineTo(w, Y(0))
  ctx.stroke()
  if (h0 > 0) {
    ctx.fillStyle = '#d6d3d1'
    ctx.fillRect(0, Y(h0), X(0), Y(0) - Y(h0))
    ctx.strokeRect(-3, Y(h0), X(0) + 3, Y(0) - Y(h0))
    knownTag(a, hits, 'h', X(0) - 8, (Y(h0) + Y(0)) / 2, 'right')
  }
  // predicted path (dashed) and trail
  ctx.setLineDash([6, 8])
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'
  ctx.lineWidth = 2
  ctx.beginPath()
  xs.forEach((x, i) => (i ? ctx.lineTo(X(x), Y(ys[i])) : ctx.moveTo(X(x), Y(ys[i]))))
  ctx.stroke()
  ctx.setLineDash([])
  const f = frameAt(sim, a.t)
  const ts = sim.trajectory.t
  ctx.strokeStyle = BLUE
  ctx.lineWidth = 4
  ctx.beginPath()
  for (let i = 0; i < ts.length && ts[i] <= a.t; i++) (i ? ctx.lineTo(X(xs[i]), Y(ys[i])) : ctx.moveTo(X(xs[i]), Y(ys[i])))
  ctx.lineTo(X(f.x), Y(f.y))
  ctx.stroke()
  // launch angle arc + v0
  const th = sim.meta.theta ?? 0
  if (th > 0) {
    ctx.strokeStyle = INK
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(X(0), Y(h0), 34, -th, 0)
    ctx.stroke()
    knownTag(a, hits, 'theta', X(0) + 40, Y(h0) - 12)
  }
  const v0 = sim.meta.v0
  arrow(ctx, X(0), Y(h0), X(0) + Math.cos(th) * 70, Y(h0) - Math.sin(th) * 70, AMBER, 4)
  knownTag(a, hits, 'v0', X(0) + Math.cos(th) * 74 + 6, Y(h0) - Math.sin(th) * 74 - 14)
  // ball + velocity vector
  const vs = 70 / Math.max(v0, 1e-6)
  arrow(ctx, X(f.x), Y(f.y), X(f.x) + f.vx * vs, Y(f.y) - f.vy * vs, PURPLE, 3)
  ctx.beginPath()
  ctx.arc(X(f.x), Y(f.y), 10, 0, Math.PI * 2)
  ctx.fillStyle = YELLOW
  ctx.fill()
  ctx.lineWidth = 3
  ctx.strokeStyle = INK
  ctx.stroke()
  // target annotations
  const tgt = a.scene.target.symbol
  const R = sim.values.R
  if (tgt === 'R' || a.targetDone) {
    const yy = Y(0) + 22
    ctx.strokeStyle = INK
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(X(0), yy)
    ctx.lineTo(X(R), yy)
    ctx.stroke()
    ;[X(0), X(R)].forEach((px) => {
      ctx.beginPath()
      ctx.moveTo(px, yy - 6)
      ctx.lineTo(px, yy + 6)
      ctx.stroke()
    })
    tag(ctx, `R = ${a.targetDone ? fmt(R) + ' m' : '?'}`, (X(0) + X(R)) / 2, yy, { align: 'center', fill: tgt === 'R' ? '#dbeafe' : '#fff' })
  }
  if (tgt === 'H' && sim.values.H > 0) {
    const ev = sim.events.find((e) => e.kind === 'max height')
    const fa = ev ? frameAt(sim, ev.t) : null
    if (fa) {
      ctx.setLineDash([4, 4])
      ctx.strokeStyle = INK
      ctx.beginPath()
      ctx.moveTo(X(fa.x), Y(fa.y))
      ctx.lineTo(X(fa.x), Y(h0))
      ctx.stroke()
      ctx.setLineDash([])
      tag(ctx, `H = ${a.targetDone ? fmt(sim.values.H) + ' m' : '?'}`, X(fa.x) + 8, (Y(fa.y) + Y(h0)) / 2, { fill: '#dbeafe' })
    }
  }
  readout(ctx, [`t = ${fmt(a.t, 3)} s`, `x = ${fmt(f.x, 3)} m`, `y = ${fmt(f.y, 3)} m`, `speed = ${fmt(f.speed, 3)} m/s`], w - 150, 12)
  if (a.scene.knowns.some((k) => k.symbol === 'g')) knownTag(a, hits, 'g', 12, 22)
  return hits
}

function incline(a: DrawArgs): HitBox[] {
  const { ctx, w, h, sim } = a
  const hits: HitBox[] = []
  const th = sim.meta.theta as number
  const L = sim.meta.length as number
  const m = { l: 60, r: 130, t: 70, b: 110 }
  const s = Math.min((w - m.l - m.r) / (L * Math.cos(th)), (h - m.t - m.b) / (L * Math.sin(th)))
  const bx = w - m.r
  const by = h - m.b
  const topX = bx - L * Math.cos(th) * s
  const topY = by - L * Math.sin(th) * s
  // slope
  ctx.beginPath()
  ctx.moveTo(topX, by)
  ctx.lineTo(bx, by)
  ctx.lineTo(topX, topY)
  ctx.closePath()
  ctx.fillStyle = sim.meta.mu_k > 0 ? '#fde68a' : '#cffafe'
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.fillStyle = INK
  ctx.fillRect(0, by, w, 3)
  // angle
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(bx, by, 46, Math.PI, Math.PI + th)
  ctx.stroke()
  knownTag(a, hits, 'theta', bx - 60, by - 22, 'right')
  if (a.scene.knowns.some((k) => k.symbol === 'L')) knownTag(a, hits, 'L', (topX + bx) / 2 - 20, (topY + by) / 2 - 34, 'right')
  if (a.scene.knowns.some((k) => k.symbol === 'mu_k')) knownTag(a, hits, 'mu_k', (topX + bx) / 2 + 10, (topY + by) / 2 + 30)
  // block
  const f = frameAt(sim, a.t)
  const ux = Math.cos(th)
  const uy = Math.sin(th)
  const bw = 54
  const bh = 36
  // outward normal of the slope surface (canvas y points down)
  const nx = uy
  const ny = -ux
  const Lpix = L * s
  const d = bw / 2 + (Math.min(Math.max(f.s, 0), L) / L) * Math.max(Lpix - bw, 0)
  const ccx = topX + ux * d + nx * (bh / 2 + 1)
  const ccy = topY + uy * d + ny * (bh / 2 + 1)
  box(ctx, ccx, ccy, bw, bh, '#fb7185', th)
  if (a.scene.knowns.some((k) => k.symbol === 'm')) knownTag(a, hits, 'm', ccx - 18, ccy - bh - 18, 'right')
  // forces (scaled to weight = 80px)
  const W = 80
  const g = sim.meta.g as number
  arrow(ctx, ccx, ccy, ccx, ccy + W, BLUE, 4)
  tag(ctx, 'mg', ccx + 6, ccy + W + 4, { size: 12 })
  const Nn = W * Math.cos(th)
  arrow(ctx, ccx, ccy, ccx + nx * Nn, ccy + ny * Nn, GREEN, 4)
  tag(ctx, 'N', ccx + nx * Nn - 8, ccy + ny * Nn - 10, { size: 12, align: 'right' })
  const fr = (sim.meta.friction as number) / ((sim.meta.m as number) * g) * W
  if (fr > 0.5) {
    arrow(ctx, ccx, ccy, ccx - ux * fr, ccy - uy * fr, RED, 4)
    tag(ctx, 'f', ccx - ux * fr - 6, ccy - uy * fr - 14, { size: 12, align: 'right' })
  }
  if (Math.abs(f.v) > 1e-6) {
    const vs = Math.min(60, 12 * Math.abs(f.v))
    arrow(ctx, ccx + ux * 34, ccy + uy * 34, ccx + ux * (34 + vs), ccy + uy * (34 + vs), PURPLE, 3)
  }
  readout(ctx, [`t = ${fmt(a.t, 3)} s`, `s = ${fmt(f.s, 3)} m`, `v = ${fmt(f.v, 3)} m/s`, `a = ${fmt(sim.values.a, 4)} m/s²`], 12, 12)
  return hits
}

function atwood(a: DrawArgs): HitBox[] {
  const { ctx, w, h, sim } = a
  const hits: HitBox[] = []
  const f = frameAt(sim, a.t)
  const cx = w / 2
  const py = 70
  const r = 40
  const travel = 1.25
  const scale = (h - 230) / (2 * travel)
  const m1 = sim.meta.m1 as number
  const m2 = sim.meta.m2 as number
  const size = (m: number) => 34 + 30 * Math.cbrt(m / Math.max(m1, m2))
  const baseY = py + 40 + travel * scale
  const y1 = baseY + f.y1 * scale
  const y2 = baseY + f.y2 * scale
  // ceiling
  ctx.fillStyle = '#e5e7eb'
  ctx.fillRect(cx - 120, 6, 240, 18)
  ctx.strokeStyle = INK
  ctx.lineWidth = 3
  ctx.strokeRect(cx - 120, 6, 240, 18)
  ctx.beginPath()
  ctx.moveTo(cx, 24)
  ctx.lineTo(cx, py)
  ctx.stroke()
  // ropes
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(cx - r, py)
  ctx.lineTo(cx - r, y1 - size(m1) / 2)
  ctx.moveTo(cx + r, py)
  ctx.lineTo(cx + r, y2 - size(m2) / 2)
  ctx.stroke()
  // pulley
  ctx.beginPath()
  ctx.arc(cx, py, r, 0, Math.PI * 2)
  ctx.fillStyle = '#e5e7eb'
  ctx.fill()
  ctx.lineWidth = 4
  ctx.stroke()
  const ang = (f.y1 * scale) / r
  ctx.lineWidth = 3
  for (let i = 0; i < 3; i++) {
    const t = ang + (i * Math.PI * 2) / 3
    ctx.beginPath()
    ctx.moveTo(cx, py)
    ctx.lineTo(cx + Math.cos(t) * (r - 6), py + Math.sin(t) * (r - 6))
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.arc(cx, py, 6, 0, Math.PI * 2)
  ctx.fillStyle = INK
  ctx.fill()
  // masses
  const s1 = size(m1)
  const s2 = size(m2)
  box(ctx, cx - r, y1, s1, s1, '#fbbf24')
  box(ctx, cx + r, y2, s2, s2, '#2dd4bf')
  knownTag(a, hits, 'm1', cx - r - s1 / 2 - 12, y1, 'right')
  knownTag(a, hits, 'm2', cx + r + s2 / 2 + 12, y2, 'left')
  // forces: weight and tension, scaled to the heavier weight = 70 px
  const g = sim.meta.g as number
  const Wmax = Math.max(m1, m2) * g
  const T = f.T
  const k = 70 / Wmax
  arrow(ctx, cx - r - 10, y1 + s1 / 2, cx - r - 10, y1 + s1 / 2 + m1 * g * k, BLUE, 3)
  arrow(ctx, cx + r + 10, y2 + s2 / 2, cx + r + 10, y2 + s2 / 2 + m2 * g * k, BLUE, 3)
  arrow(ctx, cx - r + 10, y1 - s1 / 2, cx - r + 10, y1 - s1 / 2 - T * k, GREEN, 3)
  arrow(ctx, cx + r - 10, y2 - s2 / 2, cx + r - 10, y2 - s2 / 2 - T * k, GREEN, 3)
  readout(ctx, [`t = ${fmt(a.t, 3)} s`, `v = ${fmt(f.v, 3)} m/s`, `T = ${fmt(T, 4)} N`, 'green: tension  blue: weight'], 12, 12)
  if (a.scene.knowns.some((q) => q.symbol === 'g')) knownTag(a, hits, 'g', w - 12, 22, 'right')
  return hits
}

function collision(a: DrawArgs): HitBox[] {
  const { ctx, w, h, sim } = a
  const hits: HitBox[] = []
  const f = frameAt(sim, a.t)
  const x1s = sim.trajectory.x1
  const x2s = sim.trajectory.x2
  const half = sim.meta.half as number
  const lo = Math.min(...x1s, ...x2s) - half * 2
  const hi = Math.max(...x1s, ...x2s) + half * 2
  const s = (w - 80) / (hi - lo)
  const X = (x: number) => 40 + (x - lo) * s
  const ground = h * 0.66
  ctx.fillStyle = '#e5e7eb'
  ctx.fillRect(0, ground, w, h - ground)
  ctx.fillStyle = INK
  ctx.fillRect(0, ground, w, 3)
  const m1 = sim.meta.m1 as number
  const m2 = sim.meta.m2 as number
  const sz = (m: number) => 44 + 40 * Math.cbrt(m / Math.max(m1, m2))
  const c1 = sz(m1)
  const c2 = sz(m2)
  const drawCart = (x: number, size: number, fill: string) => {
    box(ctx, x, ground - size / 2 - 12, size * 1.3, size, fill)
    ;[-0.35, 0.35].forEach((o) => {
      ctx.beginPath()
      ctx.arc(x + o * size, ground - 9, 9, 0, Math.PI * 2)
      ctx.fillStyle = '#fff'
      ctx.fill()
      ctx.lineWidth = 3
      ctx.strokeStyle = INK
      ctx.stroke()
    })
  }
  drawCart(X(f.x1), c1, '#38bdf8')
  drawCart(X(f.x2), c2, '#fde047')
  const vmax = Math.max(Math.abs(sim.meta.u1), Math.abs(sim.meta.u2), 1e-6)
  const vs = 80 / vmax
  const y1 = ground - c1 - 30
  const y2 = ground - c2 - 30
  arrow(ctx, X(f.x1), y1, X(f.x1) + f.v1 * vs, y1, PURPLE, 4)
  arrow(ctx, X(f.x2), y2, X(f.x2) + f.v2 * vs, y2, PURPLE, 4)
  const impact = sim.events.find((e) => e.kind === 'impact')
  const before = !impact || a.t < impact.t
  if (before) {
    knownTag(a, hits, 'u1', X(f.x1), y1 - 24, 'center')
    knownTag(a, hits, 'u2', X(f.x2), y2 - 24, 'center')
  } else {
    tag(ctx, `v₁ = ${fmt(f.v1, 3)} m/s`, X(f.x1), y1 - 24, { align: 'center', fill: a.scene.target.symbol === 'v1' ? '#dbeafe' : '#fff' })
    tag(ctx, `v₂ = ${fmt(f.v2, 3)} m/s`, X(f.x2), y2 - 24, { align: 'center', fill: a.scene.target.symbol === 'v2' ? '#dbeafe' : '#fff' })
  }
  knownTag(a, hits, 'm1', X(f.x1), ground + 30, 'center')
  knownTag(a, hits, 'm2', X(f.x2), ground + 30, 'center')
  readout(
    ctx,
    [`t = ${fmt(a.t, 3)} s`, `p = ${fmt(f.p, 4)} kg·m/s`, `KE = ${fmt(f.KE, 4)} J`, sim.meta.kind === 'elastic' ? 'elastic' : 'perfectly inelastic'],
    12,
    12,
  )
  return hits
}

interface Placed {
  name: string
  kind: string
  value: number
  current: number
  path: [number, number][]
}

function layoutCircuit(meta: Simulation['meta'], w: number, h: number): Placed[] {
  const comps = meta.components as { name: string; kind: string; a: string; b: string; value: number; current: number }[]
  const ground = meta.ground as string
  const src = comps.find((c) => c.kind === 'source')!
  const top = h * 0.22
  const bot = h * 0.8
  const left = w * 0.14
  const right = w * 0.84
  // order top nodes by walking from the source's + node
  const order: string[] = [src.a]
  let grew = true
  while (grew) {
    grew = false
    for (const c of comps) {
      if (c.kind === 'source') continue
      for (const [p, q] of [[c.a, c.b], [c.b, c.a]] as const) {
        if (order.includes(p) && q !== ground && !order.includes(q)) {
          order.push(q)
          grew = true
        }
      }
    }
  }
  const nx = (n: string) => (order.length === 1 ? left : left + (order.indexOf(n) / (order.length - 1)) * (right - left - 40) + 0)
  const out: Placed[] = []
  out.push({ name: src.name, kind: 'source', value: src.value, current: src.current, path: [[left, bot], [left, top]] })
  const groundDrops: Record<string, number> = {}
  for (const c of comps) {
    if (c.kind === 'source') continue
    const aG = c.a === ground
    const bG = c.b === ground
    if (!aG && !bG) {
      const xa = nx(c.a)
      const xb = nx(c.b)
      out.push({ name: c.name, kind: c.kind, value: c.value, current: c.current, path: [[xa, top], [xb, top]] })
    } else {
      const n = aG ? c.b : c.a
      const k = (groundDrops[n] = (groundDrops[n] ?? 0) + 1)
      let x: number
      if (order.length === 1) {
        // every load hangs off the source's + node: spread the branches evenly
        const total = comps.filter((q) => q.kind !== 'source').length
        x = left + ((right - left) * k) / total
      } else {
        const base = Math.max(nx(n), left + 60)
        x = base + (k - 1) * 110 > right ? Math.max(base - (k - 1) * 110, left + 60) : base + (k - 1) * 110
      }
      const p: [number, number][] = [[x, top], [x, bot]]
      // current flows from the non-ground node to ground when positive along a->b
      out.push({ name: c.name, kind: c.kind, value: c.value, current: aG ? -c.current : c.current, path: p })
    }
  }
  return out
}

function circuit(a: DrawArgs): HitBox[] {
  const { ctx, w, h, sim } = a
  const hits: HitBox[] = []
  const placed = layoutCircuit(sim.meta, w, h)
  const top = h * 0.22
  const bot = h * 0.8
  const xsTop = placed.flatMap((p) => p.path.map((q) => q[0]))
  const minX = Math.min(...xsTop)
  const maxX = Math.max(...xsTop)
  // rails
  ctx.strokeStyle = INK
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(minX, top)
  ctx.lineTo(maxX, top)
  ctx.moveTo(minX, bot)
  ctx.lineTo(maxX, bot)
  ctx.stroke()
  const Imax = Math.max(...placed.map((p) => Math.abs(p.current)), 1e-9)
  for (const p of placed) {
    const [[x0, y0], [x1, y1]] = p.path
    const mx = (x0 + x1) / 2
    const my = (y0 + y1) / 2
    const vertical = Math.abs(x1 - x0) < 1
    // wire under the component
    ctx.strokeStyle = INK
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.lineTo(x1, y1)
    ctx.stroke()
    // moving charges (dots), speed ∝ current
    const len = Math.hypot(x1 - x0, y1 - y0)
    const dir = p.current >= 0 ? 1 : -1
    const speed = 90 * (Math.abs(p.current) / Imax)
    ctx.fillStyle = YELLOW
    for (let d = 0; d < len; d += 34) {
      let pos = (d + dir * a.wall * speed) % len
      if (pos < 0) pos += len
      // source current flows bottom->top (from - to + inside the source)
      const fx = p.kind === 'source' ? x0 + ((x1 - x0) * pos) / len : x0 + ((x1 - x0) * pos) / len
      const fy = p.kind === 'source' ? y0 + ((y1 - y0) * pos) / len : y0 + ((y1 - y0) * pos) / len
      ctx.beginPath()
      ctx.arc(fx, fy, 4, 0, Math.PI * 2)
      ctx.fill()
      ctx.lineWidth = 1.5
      ctx.strokeStyle = INK
      ctx.stroke()
    }
    // component symbol
    ctx.save()
    ctx.translate(mx, my)
    if (vertical) ctx.rotate(Math.PI / 2)
    if (p.kind === 'source') {
      ctx.fillStyle = '#fff'
      ctx.fillRect(-16, -26, 32, 52)
      ctx.strokeStyle = INK
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.moveTo(-6, -22)
      ctx.lineTo(-6, 22)
      ctx.stroke()
      ctx.lineWidth = 7
      ctx.beginPath()
      ctx.moveTo(6, -12)
      ctx.lineTo(6, 12)
      ctx.stroke()
    } else {
      ctx.fillStyle = '#fff'
      ctx.fillRect(-36, -12, 72, 24)
      ctx.strokeStyle = INK
      ctx.lineWidth = 7
      ctx.beginPath()
      ctx.moveTo(-36, 0)
      for (let i = 0; i < 6; i++) ctx.lineTo(-30 + i * 12, i % 2 ? 10 : -10)
      ctx.lineTo(36, 0)
      ctx.stroke()
      ctx.strokeStyle = '#f472b6'
      ctx.lineWidth = 3.5
      ctx.stroke()
    }
    ctx.restore()
    const lx = vertical ? mx + 30 : mx
    const ly = vertical ? my : my - 34
    knownTag(a, hits, p.name, lx, ly, vertical ? 'left' : 'center')
    tag(ctx, `${fmt(Math.abs(p.current), 3)} A`, vertical ? mx + 30 : mx, vertical ? my + 28 : my + 30, {
      align: vertical ? 'left' : 'center',
      fill: '#dcfce7',
      size: 12,
    })
  }
  readout(ctx, ['yellow dots: charge flow', `speed ∝ current`], 12, h - 52)
  return hits
}

function oscillator(a: DrawArgs): HitBox[] {
  const { ctx, w, h, sim } = a
  const hits: HitBox[] = []
  const f = frameAt(sim, a.t)
  if (sim.meta.system === 'spring') {
    const A = sim.meta.A as number
    const eq = w / 2 + 40
    const s = (w * 0.28) / A
    const wallX = 40
    const y = h * 0.55
    ctx.fillStyle = '#e5e7eb'
    ctx.fillRect(0, y + 40, w, h)
    ctx.fillStyle = INK
    ctx.fillRect(0, y + 40, w, 3)
    ctx.fillStyle = '#d6d3d1'
    ctx.fillRect(wallX - 24, y - 90, 24, 133)
    ctx.strokeStyle = INK
    ctx.lineWidth = 3
    ctx.strokeRect(wallX - 24, y - 90, 24, 133)
    const bx = eq + f.x * s
    // spring zigzag
    const coils = 14
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.moveTo(wallX, y)
    const end = bx - 40
    for (let i = 0; i <= coils; i++) {
      const xx = wallX + 16 + ((end - wallX - 32) * i) / coils
      ctx.lineTo(xx, y + (i === 0 || i === coils ? 0 : i % 2 ? -18 : 18))
    }
    ctx.lineTo(end, y)
    ctx.strokeStyle = INK
    ctx.stroke()
    ctx.lineWidth = 2.5
    ctx.strokeStyle = '#c4b5fd'
    ctx.stroke()
    box(ctx, bx, y, 80, 76, '#fb923c')
    ctx.setLineDash([5, 5])
    ctx.strokeStyle = INK
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(eq, y - 70)
    ctx.lineTo(eq, y + 40)
    ctx.stroke()
    ctx.setLineDash([])
    tag(ctx, 'x = 0', eq, y - 80, { align: 'center', size: 12 })
    if (Math.abs(f.v) > 1e-9) arrow(ctx, bx, y - 50, bx + Math.sign(f.v) * Math.min(80, Math.abs(f.v) * 140), y - 50, PURPLE, 3)
    knownTag(a, hits, 'm', bx, y + 64, 'center')
    knownTag(a, hits, 'k', (wallX + end) / 2, y - 44, 'center')
    if (a.scene.knowns.some((k) => k.symbol === 'A')) knownTag(a, hits, 'A', eq + A * s, y - 120, 'center')
    readout(ctx, [`t = ${fmt(a.t, 3)} s`, `x = ${fmt(f.x, 3)} m`, `v = ${fmt(f.v, 3)} m/s`, `T = ${fmt(sim.values.T, 4)} s`], w - 150, 12)
  } else {
    const L = sim.meta.L as number
    const th0 = sim.meta.theta0 as number
    const px = w / 2
    const py = 40
    const Lp = Math.min(h - 120, (w * 0.42) / Math.max(Math.sin(Math.min(th0, Math.PI / 2)), 0.35))
    ctx.fillStyle = '#e5e7eb'
    ctx.fillRect(px - 120, 14, 240, 16)
    ctx.strokeStyle = INK
    ctx.lineWidth = 3
    ctx.strokeRect(px - 120, 14, 240, 16)
    // amplitude arc
    const shownAmp = Math.max(th0, 0.06)
    ctx.setLineDash([5, 6])
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(px, py, Lp, Math.PI / 2 - shownAmp, Math.PI / 2 + shownAmp)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(px, py)
    ctx.lineTo(px, py + Lp + 20)
    ctx.stroke()
    ctx.setLineDash([])
    const thShown = th0 < 0.02 ? (f.theta / th0) * 0.06 : f.theta
    const bx = px + Math.sin(thShown) * Lp
    const by = py + Math.cos(thShown) * Lp
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(px, py)
    ctx.lineTo(bx, by)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(bx, by, 22, 0, Math.PI * 2)
    ctx.fillStyle = '#fb923c'
    ctx.fill()
    ctx.lineWidth = 4
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(px, py, 6, 0, Math.PI * 2)
    ctx.fillStyle = INK
    ctx.fill()
    knownTag(a, hits, 'L', px + Math.sin(thShown) * Lp * 0.5 + 14, py + Math.cos(thShown) * Lp * 0.5, 'left')
    if (a.scene.knowns.some((k) => k.symbol === 'theta0')) knownTag(a, hits, 'theta0', px - 14, py + 70, 'right')
    if (th0 < 0.02) tag(ctx, 'swing exaggerated ×' + Math.round(0.06 / th0), px, h - 24, { align: 'center', size: 12 })
    readout(ctx, [`t = ${fmt(a.t, 3)} s`, `θ = ${fmt((f.theta * 180) / Math.PI, 3)}°`, `T = ${fmt(sim.values.T, 4)} s`, `L = ${fmt(L, 3)} m`], w - 150, 12)
    if (a.scene.knowns.some((k) => k.symbol === 'g')) knownTag(a, hits, 'g', 12, h - 24)
  }
  return hits
}

export function draw(a: DrawArgs): HitBox[] {
  background(a.ctx, a.w, a.h)
  switch (a.scene.family) {
    case 'projectile':
      return projectile(a)
    case 'incline':
      return incline(a)
    case 'atwood':
      return atwood(a)
    case 'collision':
      return collision(a)
    case 'dc_circuit':
      return circuit(a)
    case 'oscillator':
      return oscillator(a)
    default:
      return []
  }
}

/** Plain-text description of the scene for screen readers. */
export function describe(scene: Scene, sim: Simulation): string {
  const knowns = scene.knowns
    .map((k) => {
      const d = displayValue(k.value_si, k.unit)
      return `${k.symbol} = ${fmt(d.value)} ${d.unit}`
    })
    .join(', ')
  const t = scene.target.symbol
  const v = sim.values[t]
  return `${scene.family.replace('_', ' ')} simulation with ${knowns}. The simulator computes ${t} = ${fmt(v)}.`
}
