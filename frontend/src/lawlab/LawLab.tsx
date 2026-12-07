import { CircleCheck, Pause, Play, RefreshCw, RotateCcw, TriangleAlert } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { BTN_BASE, BTN_OUTLINE, cx } from '../components/ui'
import { fmt, sym, unitText } from '../lib/format'
import { Morph } from '../lib/morph'
import { useTweened } from '../lib/useTweened'
import type { LawEntry } from '../lib/types'
import { Clock } from '../workbench/clock'
import { toSIParams } from './demos'
import { drawLab } from './draw'
import { prettyExpr } from './expr'
import type { Demo } from './types'

function Agreement({ predicted, measured, warn, note }: { predicted: number; measured: number | null; warn: string | null; note?: string }) {
  if (measured === null || !Number.isFinite(predicted)) {
    return (
      <div className="border-2 border-black p-3 bg-amber-50">
        <p className="text-xs text-gray-600">Agreement</p>
        <p className="font-bold text-black">Can't compare</p>
        <p className="text-xs text-gray-700">{note ?? 'The simulation has no matching measurement.'}</p>
      </div>
    )
  }
  const rel = Math.abs(measured - predicted) / Math.max(Math.abs(predicted), Math.abs(measured), 1e-9)
  const ok = rel < 0.005 || Math.abs(measured - predicted) < 1e-6
  return (
    <div className={cx('border-2 border-black p-3', ok ? 'bg-emerald-50' : warn ? 'bg-amber-50' : 'bg-red-50')}>
      <p className="text-xs text-gray-600">Agreement</p>
      <p className="font-bold text-black flex items-center gap-1">
        {ok ? <CircleCheck className="h-4 w-4 text-emerald-600" /> : <TriangleAlert className="h-4 w-4 text-amber-600" />}
        {ok ? 'They agree' : 'They differ'}
      </p>
      <p className="text-xs text-gray-700">{rel < 1e-6 ? 'difference < 0.0001%' : `difference ${(rel * 100).toPrecision(2)}%`}</p>
    </div>
  )
}

export default function LawLab({ law, demo }: { law: LawEntry; demo: Demo }) {
  const initial = useMemo(() => Object.fromEntries(demo.params.map((p) => [p.sym, p.value])), [demo])
  const [vals, setVals] = useState<Record<string, number>>(initial)
  const p = useMemo(() => toSIParams(demo, vals), [demo, vals])
  const run = useMemo(() => demo.simulate(p), [demo, p])
  const predicted = demo.predict(p, run)
  const warn = demo.warn?.(p, run) ?? null
  const values = demo.values ? demo.values(p, run, predicted) : { ...p, [demo.target.sym]: predicted }

  const [clock] = useState(() => new Clock())
  const [, force] = useState(0)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const timeRef = useRef<HTMLSpanElement>(null)
  const sizeRef = useRef({ w: 800, h: 420 })
  // on-screen picture eases toward the latest run (dragging a slider animates the change)
  const [runMorph] = useState(() => new Morph(run))
  const [pMorph] = useState(() => new Morph(p))
  const prevDur = useRef(0)

  useEffect(() => {
    runMorph.set(run)
    pMorph.set(p)
    // a finished run stays finished (showing the new end state); a playing one carries on
    const wasAtEnd = !clock.playing && Math.abs(clock.t - prevDur.current) < 1e-6
    clock.duration = run.duration
    clock.loop = !!run.loop
    if (wasAtEnd || clock.t > run.duration) clock.t = run.duration
    prevDur.current = run.duration
  }, [clock, p, run, runMorph, pMorph])

  useEffect(() => clock.subscribe(() => force((n) => n + 1)), [clock])

  // canvas size follows the container
  useEffect(() => {
    const el = wrapRef.current
    const cv = canvasRef.current
    if (!el || !cv) return
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth
      const h = Math.max(300, Math.round(w * 0.52))
      const dpr = window.devicePixelRatio || 1
      cv.width = w * dpr
      cv.height = h * dpr
      cv.style.height = `${h}px`
      sizeRef.current = { w, h }
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // animation loop
  useEffect(() => {
    let raf = 0
    const frame = (now: number) => {
      clock.tick(now)
      const cv = canvasRef.current
      const ctx = cv?.getContext('2d')
      if (cv && ctx) {
        const { w, h } = sizeRef.current
        const dpr = cv.width / w
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        drawLab({ ctx, w, h, demo, p: pMorph.get(now), run: runMorph.get(now), t: clock.t, wall: clock.wall })
      }
      if (timeRef.current) timeRef.current.textContent = `${clock.t.toFixed(2)} / ${clock.duration.toFixed(2)} s`
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [clock, demo, pMorph, runMorph])

  const shownPred = useTweened(Number.isFinite(predicted) ? predicted : 0)
  const shownMeas = useTweened(run.measured ?? 0)
  const unit = unitText(demo.target.unit)
  const show = (v: number) => `${fmt(v)}${unit ? ' ' + unit : ''}`
  const targetName = demo.target.sym.split(' ').map((s) => sym(s)).join(' ')
  const lhs = prettyExpr(law.lhs, law.symbols, values)
  const rhs = prettyExpr(law.rhs, law.symbols, values)
  const changed = demo.params.some((q) => vals[q.sym] !== q.value)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        {clock.playing ? (
          <button className={cx(BTN_BASE, 'h-10 px-4 py-2 bg-black text-white hover:bg-gray-800')} onClick={() => clock.pause()}>
            <Pause className="mr-2 h-4 w-4" />
            Pause
          </button>
        ) : (
          <button className={cx(BTN_BASE, 'h-10 px-4 py-2 bg-black text-white hover:bg-gray-800')} onClick={() => clock.play()}>
            <Play className="mr-2 h-4 w-4" />
            Play
          </button>
        )}
        <button className={cx(BTN_BASE, BTN_OUTLINE, 'h-10 px-4 py-2 border-black text-black hover:bg-gray-100')} onClick={() => clock.reset()}>
          <RefreshCw className="mr-2 h-4 w-4" />
          Replay
        </button>
        <span ref={timeRef} className="text-sm font-mono tabular-nums" aria-live="off" />
        <label className="text-sm font-medium flex items-center gap-2 ml-auto">
          Speed
          <select
            className="h-10 border-2 border-black bg-white px-2 text-sm font-jetbrains"
            value={clock.speed}
            onChange={(e) => {
              clock.speed = Number(e.target.value)
              force((n) => n + 1)
            }}
          >
            {[0.1, 0.25, 0.5, 1, 2].map((s) => (
              <option key={s} value={s}>
                {s}×
              </option>
            ))}
          </select>
        </label>
      </div>

      <div ref={wrapRef} className="border-2 border-black bg-white">
        <canvas ref={canvasRef} className="block w-full" role="img" aria-label={`Simulation: ${demo.caption}`} />
      </div>
      <p className="text-sm text-gray-600">{demo.caption}</p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="border-2 border-black p-3 bg-white">
          <p className="text-xs text-gray-600">Law predicts</p>
          <p className="text-xl font-bold text-black font-comic">
            {targetName} = {Number.isFinite(predicted) ? show(shownPred) : '—'}
          </p>
          <p className="text-xs text-gray-700">{demo.target.label}</p>
        </div>
        <div className="border-2 border-black p-3 bg-white">
          <p className="text-xs text-gray-600">Simulation measured</p>
          <p className="text-xl font-bold text-black font-comic">
            {targetName} = {run.measured === null ? '—' : show(shownMeas)}
          </p>
          <p className="text-xs text-gray-700">from the motion, without the formula</p>
        </div>
        <Agreement predicted={predicted} measured={run.measured} warn={warn} note={run.note} />
      </div>

      <div className="border-2 border-black bg-gray-50 px-4 py-3">
        <p className="text-xs text-gray-600 mb-1">Plugging the numbers into the law</p>
        <p className="font-mono text-base text-black break-words">
          {lhs} = {rhs}
        </p>
        <p className="text-xs text-gray-600 mt-2">
          <span className="font-bold">How the simulation measured it:</span> {run.how}
        </p>
      </div>

      {warn && (
        <div className="border-2 border-black bg-amber-50 px-4 py-3 flex gap-2" role="status">
          <TriangleAlert className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <p className="text-sm text-gray-800">{warn}</p>
        </div>
      )}

      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-bold text-black font-comic">What if? Change the inputs</h3>
          <button
            className={cx(BTN_BASE, BTN_OUTLINE, 'h-9 px-3 text-sm border-black text-black hover:bg-gray-100', !changed && 'opacity-50')}
            disabled={!changed}
            onClick={() => setVals(initial)}
          >
            <RotateCcw className="mr-2 h-4 w-4" />
            Reset
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4">
          {demo.params.map((q) => {
            const v = vals[q.sym] ?? q.value
            const id = `lab-${law.id}-${q.sym}`
            if (q.options) {
              return (
                <div key={q.sym}>
                  <p className="text-sm font-medium mb-2">{q.label}</p>
                  <div className="flex flex-wrap gap-2" role="group" aria-label={q.label}>
                    {q.options.map((o) => (
                      <button
                        key={o.value}
                        aria-pressed={v === o.value}
                        className={cx(
                          BTN_BASE,
                          'h-9 px-3 text-sm border-2 border-black',
                          v === o.value ? 'bg-black text-white' : 'bg-white text-black hover:bg-gray-100',
                        )}
                        onClick={() => setVals((s) => ({ ...s, [q.sym]: o.value }))}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                </div>
              )
            }
            const fill = ((v - q.min) / (q.max - q.min)) * 100
            return (
              <div key={q.sym}>
                <label htmlFor={id} className="text-sm font-medium flex justify-between mb-2">
                  <span>{q.label}</span>
                  <span className="font-mono tabular-nums">
                    {fmt(v)}
                    {q.unit === '°' ? '°' : q.unit ? ` ${q.unit}` : ''}
                  </span>
                </label>
                <input
                  id={id}
                  type="range"
                  className="comic-range w-full"
                  min={q.min}
                  max={q.max}
                  step={q.step}
                  value={v}
                  style={{ ['--fill' as string]: `${fill}%` }}
                  onChange={(e) => setVals((s) => ({ ...s, [q.sym]: Number(e.target.value) }))}
                />
              </div>
            )
          })}
        </div>
        {demo.consts?.g !== undefined && <p className="text-xs text-gray-600 mt-3">g = 9.81 m/s² (fixed)</p>}
      </div>
    </div>
  )
}
