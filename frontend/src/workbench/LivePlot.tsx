import { useEffect, useRef, useState } from 'react'
import { Morph } from '../lib/morph'
import { fmt } from '../lib/format'
import type { Simulation } from '../lib/types'
import type { Clock } from './clock'
import { frameAt } from './renderers'

const INK = '#0a0a0a'
const FONT_MONO = '"JetBrains Mono", monospace'
const FONT = '"Comic Neue", cursive'

/** Live time-series plot of one trajectory column, synced to the animation clock. */
export default function LivePlot({ sim, clock, family }: { sim: Simulation; clock: Clock; family: string }) {
  const [key, setKey] = useState(sim.series[0]?.key ?? '')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const series = sim.series.find((s) => s.key === key) ?? sim.series[0]
  const isBars = family === 'dc_circuit'
  const [morph] = useState(() => new Morph(sim))
  useEffect(() => morph.set(sim), [sim, morph])

  useEffect(() => {
    if (!sim.series.some((s) => s.key === key)) setKey(sim.series[0]?.key ?? '')
  }, [sim, key])

  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap || !series) return
    const ctx = canvas.getContext('2d')!
    let raf = 0
    let w = 0
    const h = 220
    const resize = () => {
      const dpr = window.devicePixelRatio || 1
      w = Math.max(300, Math.floor(wrap.getBoundingClientRect().width))
      canvas.width = Math.floor(w * dpr)
      canvas.height = Math.floor(h * dpr)
      canvas.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(wrap)

    const m = { l: 64, r: 16, t: isBars ? 30 : 14, b: 34 }
    const drawBars = () => {
      const sim = morph.get()
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, w, h)
      const items = sim.series.map((s) => ({ label: s.key.replace(/^I_/, ''), v: Math.abs(sim.trajectory[s.key]?.[0] ?? 0) }))
      const vmax = Math.max(...items.map((i) => i.v), 1e-9)
      const bw = Math.min(80, (w - m.l - m.r) / items.length - 24)
      ctx.font = `700 13px ${FONT}`
      items.forEach((it, i) => {
        const x = m.l + 12 + i * (bw + 24)
        const bh = ((h - m.t - m.b) * it.v) / vmax
        ctx.fillStyle = '#000'
        ctx.fillRect(x + 4, h - m.b - bh + 4, bw, bh)
        ctx.fillStyle = '#34d399'
        ctx.fillRect(x, h - m.b - bh, bw, bh)
        ctx.strokeStyle = INK
        ctx.lineWidth = 2
        ctx.strokeRect(x, h - m.b - bh, bw, bh)
        ctx.fillStyle = INK
        ctx.textAlign = 'center'
        ctx.textBaseline = 'top'
        ctx.fillText(it.label, x + bw / 2, h - m.b + 8)
        ctx.textBaseline = 'bottom'
        ctx.fillText(`${fmt(it.v, 3)} A`, x + bw / 2, h - m.b - bh - 4)
      })
      ctx.strokeStyle = INK
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(m.l, m.t)
      ctx.lineTo(m.l, h - m.b)
      ctx.lineTo(w - m.r, h - m.b)
      ctx.stroke()
    }

    const drawLine = () => {
      const sim = morph.get()
      const ts = sim.trajectory.t
      const ys = sim.trajectory[series.key] ?? []
      const t0 = ts[0]
      const t1 = ts[ts.length - 1] || 1
      let lo = Math.min(...ys)
      let hi = Math.max(...ys)
      if (hi - lo < 1e-12) {
        hi += Math.abs(hi) * 0.1 + 1e-6
        lo -= Math.abs(lo) * 0.1 + 1e-6
      }
      const pad = (hi - lo) * 0.08
      lo -= pad
      hi += pad
      const X = (t: number) => m.l + ((t - t0) / (t1 - t0)) * (w - m.l - m.r)
      const Y = (v: number) => h - m.b - ((v - lo) / (hi - lo)) * (h - m.t - m.b)
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, w, h)
      // grid + ticks
      ctx.font = `11px ${FONT_MONO}`
      ctx.fillStyle = '#4b5563'
      ctx.strokeStyle = '#e5e7eb'
      ctx.lineWidth = 1
      for (let i = 0; i <= 4; i++) {
        const v = lo + ((hi - lo) * i) / 4
        const y = Y(v)
        ctx.beginPath()
        ctx.moveTo(m.l, y)
        ctx.lineTo(w - m.r, y)
        ctx.stroke()
        ctx.textAlign = 'right'
        ctx.textBaseline = 'middle'
        ctx.fillText(fmt(v, 3), m.l - 6, y)
      }
      for (let i = 0; i <= 5; i++) {
        const t = t0 + ((t1 - t0) * i) / 5
        ctx.textAlign = 'center'
        ctx.textBaseline = 'top'
        ctx.fillText(fmt(t, 3), X(t), h - m.b + 6)
      }
      ctx.textAlign = 'right'
      ctx.fillText('t (s)', w - m.r, h - 14)
      // zero line
      if (lo < 0 && hi > 0) {
        ctx.strokeStyle = '#9ca3af'
        ctx.setLineDash([4, 4])
        ctx.beginPath()
        ctx.moveTo(m.l, Y(0))
        ctx.lineTo(w - m.r, Y(0))
        ctx.stroke()
        ctx.setLineDash([])
      }
      // full curve (faint) then played part (bold)
      const path = (upto: number) => {
        ctx.beginPath()
        let started = false
        for (let i = 0; i < ts.length && ts[i] <= upto; i++) {
          if (!started) {
            ctx.moveTo(X(ts[i]), Y(ys[i]))
            started = true
          } else ctx.lineTo(X(ts[i]), Y(ys[i]))
        }
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.18)'
      ctx.lineWidth = 2
      path(Infinity)
      ctx.stroke()
      const t = Math.min(clock.t, t1)
      const f = frameAt(sim, t)
      ctx.strokeStyle = '#3b82f6'
      ctx.lineWidth = 3.5
      path(t)
      ctx.lineTo(X(t), Y(f[series.key]))
      ctx.stroke()
      // cursor
      ctx.strokeStyle = INK
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(X(t), m.t)
      ctx.lineTo(X(t), h - m.b)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(X(t), Y(f[series.key]), 5, 0, Math.PI * 2)
      ctx.fillStyle = '#fde047'
      ctx.fill()
      ctx.lineWidth = 2
      ctx.stroke()
      // axes
      ctx.strokeStyle = INK
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(m.l, m.t)
      ctx.lineTo(m.l, h - m.b)
      ctx.lineTo(w - m.r, h - m.b)
      ctx.stroke()
      ctx.font = `700 13px ${FONT}`
      ctx.fillStyle = INK
      ctx.textAlign = 'left'
      ctx.textBaseline = 'top'
      ctx.fillText(`${fmt(f[series.key], 4)} ${series.unit}`, m.l + 8, m.t + 2)
    }

    const loop = () => {
      if (isBars) drawBars()
      else drawLine()
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [morph, series, clock, isBars])

  if (!series) return null
  return (
    <div className="border-2 border-black p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <h3 className="font-bold">{isBars ? 'Current in each component' : 'Live Plot'}</h3>
        {!isBars && (
          <label className="text-sm font-medium flex items-center gap-2">
            Quantity
            <select
              className="h-9 border-2 border-black bg-white px-2 text-sm font-jetbrains"
              value={series.key}
              onChange={(e) => setKey(e.target.value)}
            >
              {sim.series.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label} ({s.unit})
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div ref={wrapRef}>
        <canvas
          ref={canvasRef}
          className="w-full block"
          role="img"
          aria-label={isBars ? 'Bar chart of component currents' : `${series.label} against time`}
        />
      </div>
    </div>
  )
}
