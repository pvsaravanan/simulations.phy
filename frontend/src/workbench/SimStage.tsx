import { useEffect, useReducer, useRef, useState } from 'react'
import { Pause, Play, RefreshCw } from 'lucide-react'
import { BTN_BASE, BTN_OUTLINE, cx } from '../components/ui'
import { Morph } from '../lib/morph'
import type { Scene, Simulation } from '../lib/types'
import type { Clock } from './clock'
import { aspectFor, describe, draw, duration, type HitBox } from './renderers'

interface Props {
  sim: Simulation
  scene: Scene
  clock: Clock
  selected: string | null
  onSelect: (symbol: string | null) => void
}

export default function SimStage({ sim, scene, clock, selected, onSelect }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const hits = useRef<HitBox[]>([])
  const selRef = useRef(selected)
  selRef.current = selected
  const [, force] = useReducer((x: number) => x + 1, 0)
  const scrubRef = useRef<HTMLInputElement>(null)
  const timeRef = useRef<HTMLSpanElement>(null)
  const isCircuit = scene.family === 'dc_circuit'
  const T = isCircuit ? 0 : duration(sim)
  // what's on screen eases toward the latest scene and simulation (slider changes animate, never jump)
  const [simMorph] = useState(() => new Morph(sim))
  const [sceneMorph] = useState(() => new Morph(scene))
  const prevT = useRef(T)

  useEffect(() => {
    simMorph.set(sim)
    sceneMorph.set(scene)
  }, [sim, scene, simMorph, sceneMorph])

  useEffect(() => {
    // A finished run stays finished (showing the whole new path); a playing run carries on.
    const wasAtEnd = !clock.playing && Math.abs(clock.t - prevT.current) < 1e-6
    clock.duration = T
    clock.loop = false
    if (wasAtEnd || clock.t > T) clock.t = T
    prevT.current = T
    force()
  }, [clock, T])

  useEffect(() => clock.subscribe(force), [clock])

  useEffect(() => {
    const canvas = canvasRef.current!
    const wrap = wrapRef.current!
    const ctx = canvas.getContext('2d')!
    let raf = 0
    let w = 0
    let h = 0
    // height follows the blended picture, so it grows and shrinks smoothly too
    const resize = (sc: Scene = sceneMorph.get(), s: Simulation = simMorph.get()) => {
      const r = wrap.getBoundingClientRect()
      const dpr = window.devicePixelRatio || 1
      const nw = Math.max(320, Math.floor(r.width))
      const nh = Math.round(nw * aspectFor(sc, s, nw))
      if (nw === w && nh === h) return
      w = nw
      h = nh
      canvas.width = Math.floor(w * dpr)
      canvas.height = Math.floor(h * dpr)
      canvas.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    const ro = new ResizeObserver(() => resize())
    ro.observe(wrap)
    const loop = (now: number) => {
      clock.tick(now)
      const s = simMorph.get(now)
      const sc = sceneMorph.get(now)
      resize(sc, s)
      const dur = clock.duration
      const done = dur === 0 || clock.t >= dur - 1e-9
      hits.current = draw({ ctx, w, h, sim: s, scene: sc, t: clock.t, wall: clock.wall, selected: selRef.current, targetDone: done })
      if (scrubRef.current && document.activeElement !== scrubRef.current) {
        scrubRef.current.value = String(clock.t)
        scrubRef.current.style.setProperty('--fill', `${dur ? (clock.t / dur) * 100 : 0}%`)
      }
      if (timeRef.current) timeRef.current.textContent = `${clock.t.toFixed(2)} / ${dur.toFixed(2)} s`
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [clock, simMorph, sceneMorph])

  const onCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - r.left
    const y = e.clientY - r.top
    const hit = hits.current.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h)
    onSelect(hit ? (hit.symbol === selected ? null : hit.symbol) : null)
  }

  const onCanvasMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - r.left
    const y = e.clientY - r.top
    const over = hits.current.some((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h)
    e.currentTarget.style.cursor = over ? 'pointer' : 'default'
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4">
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
        <button
          className={cx(BTN_BASE, BTN_OUTLINE, 'h-10 px-4 py-2 border-black text-black hover:bg-gray-100')}
          onClick={() => clock.reset()}
        >
          <RefreshCw className="mr-2 h-4 w-4" />
          Replay
        </button>
        {!isCircuit && (
          <div className="flex items-center gap-3 flex-1 min-w-[200px]">
            <input
              ref={scrubRef}
              type="range"
              className="comic-range flex-1"
              min={0}
              max={T}
              step={T / 400 || 0.01}
              defaultValue={0}
              aria-label="Scrub through time"
              onChange={(e) => {
                clock.pause()
                clock.set(Number(e.target.value))
                e.target.style.setProperty('--fill', `${T ? (Number(e.target.value) / T) * 100 : 0}%`)
              }}
            />
            <span ref={timeRef} className="text-sm font-mono tabular-nums w-[110px] text-right" aria-live="off" />
          </div>
        )}
        {!isCircuit && (
          <label className="text-sm font-medium flex items-center gap-2">
            Speed
            <select
              className="h-10 border-2 border-black bg-white px-2 text-sm font-jetbrains"
              value={clock.speed}
              onChange={(e) => {
                clock.speed = Number(e.target.value)
                force()
              }}
            >
              {[0.25, 0.5, 1, 2].map((s) => (
                <option key={s} value={s}>
                  {s}×
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div ref={wrapRef} className="border-2 border-black rounded-none overflow-hidden">
        <canvas
          ref={canvasRef}
          className="w-full bg-white block"
          role="img"
          aria-label={describe(scene, sim)}
          onClick={onCanvasClick}
          onMouseMove={onCanvasMove}
        />
      </div>
      <p className="sr-only">{describe(scene, sim)}</p>
      <p className="text-sm text-gray-600">Click a label on the canvas to find where it came from in the problem text.</p>
    </div>
  )
}
