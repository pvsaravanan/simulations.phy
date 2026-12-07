import { useState } from 'react'
import { Ban, ChevronDown, ChevronRight, CircleCheck, CircleMinus, CircleX, RotateCcw, Split, TriangleAlert } from 'lucide-react'
import { BTN_BASE, BTN_OUTLINE, cx } from '../components/ui'
import { LABEL_STYLE, displayValue, fmt, sym, toSI, unitText } from '../lib/format'
import type { Gate, Inspector, Known, Label, Result } from '../lib/types'
import { useTweened } from '../lib/useTweened'

// ----------------------------------------------------------------------------- label badge

export function LabelBadge({ label, text, large }: { label: Label; text: string; large?: boolean }) {
  const s = LABEL_STYLE[label]
  const Icon = { check: CircleCheck, alert: TriangleAlert, split: Split, stop: Ban }[s.icon]!
  return (
    <span
      className={cx(
        'inline-flex items-center gap-2 border-2 font-bold font-jetbrains',
        large ? 'px-3 py-1.5 text-base' : 'px-2 py-0.5 text-xs',
      )}
      style={{ background: s.bg, color: s.fg, borderColor: '#000', boxShadow: large ? '3px 3px 0 0 #000' : undefined }}
    >
      <Icon className={large ? 'h-5 w-5' : 'h-3.5 w-3.5'} aria-hidden />
      {text}
    </span>
  )
}

// ----------------------------------------------------------------------------- result card

export function ResultCard({ result, rerunning }: { result: Result; rerunning: boolean }) {
  const [why, setWhy] = useState(false)
  const a = result.answer
  const unit = a ? unitText(a.unit) : ''
  const target = result.inspector.target
  // numbers count smoothly to their new values when a slider changes them
  const shown = useTweened(a?.value ?? 0)
  const shownSim = useTweened(a?.sim_value ?? 0)
  const display = a ? (Math.abs(shown - a.value) < 1e-12 ? a.display : fmt(shown)) : ''
  const simDisplay = a?.sim_value == null ? a?.sim_display ?? '—' : Math.abs(shownSim - a.sim_value) < 1e-12 ? a.sim_display : fmt(shownSim)
  return (
    <div className="border-2 border-black p-5 bg-white" aria-live="polite">
      <div className="flex flex-wrap items-center gap-3 mb-3">
        <LabelBadge label={result.label} text={result.label_text} large />
        {result.edited && (
          <span className="bg-violet-200 border-2 border-black px-2 py-0.5 text-xs font-bold font-jetbrains">your changes</span>
        )}
        {rerunning && <span className="text-xs text-gray-600 font-jetbrains">re-running…</span>}
      </div>
      {a && result.label !== 'inconsistent' && (
        <p className="text-4xl font-bold text-black mb-2">
          {sym(a.symbol)} = {display}
          {unit && <span className="text-2xl"> {unit}</span>}
        </p>
      )}
      {a && result.label === 'inconsistent' && (
        <div className="grid grid-cols-2 gap-3 mb-3">
          <div className="border-2 border-black p-3">
            <p className="text-xs text-gray-600">Solver (laws the model chose)</p>
            <p className="text-2xl font-bold">
              {sym(a.symbol)} = {display} {unit}
            </p>
          </div>
          <div className="border-2 border-black p-3">
            <p className="text-xs text-gray-600">Simulator (scene alone)</p>
            <p className="text-2xl font-bold">
              {sym(a.symbol)} = {simDisplay} {unit}
            </p>
          </div>
        </div>
      )}
      <p className="text-gray-800">{result.badge_text}</p>
      {target && result.label !== 'abstained' && (
        <p className="text-sm text-gray-600 mt-1">
          Answers “{target.question_span}” · declared sign: {target.sign}
        </p>
      )}
      <button
        className="mt-3 text-sm underline font-jetbrains text-black"
        aria-expanded={why}
        onClick={() => setWhy((w) => !w)}
      >
        {why ? 'Hide' : 'Why this label?'}
      </button>
      {why && (
        <div className="mt-3">
          <GateList gates={result.gates} compact />
        </div>
      )}
    </div>
  )
}

// ----------------------------------------------------------------------------- gates

const GATE_ICON = { pass: CircleCheck, fail: CircleX, skip: CircleMinus }
const GATE_COLOR = { pass: '#059669', fail: '#dc2626', skip: '#6b7280' }

export function GateList({ gates, compact }: { gates: Gate[]; compact?: boolean }) {
  const order = ['schema', 'G1a', 'G1b', 'G2', 'G3']
  const byGate = new Map(gates.map((g) => [g.gate, g]))
  return (
    <ol className="space-y-3">
      {order.map((id) => {
        const g = byGate.get(id as Gate['gate'])
        if (!g) {
          return (
            <li key={id} className="flex gap-3 text-gray-400">
              <CircleMinus className="h-5 w-5 shrink-0 mt-0.5" aria-hidden />
              <span>{id === 'schema' ? 'Scene schema' : id} · not reached</span>
            </li>
          )
        }
        const Icon = GATE_ICON[g.status]
        return (
          <li key={id} className="flex gap-3">
            <Icon className="h-5 w-5 shrink-0 mt-0.5" style={{ color: GATE_COLOR[g.status] }} aria-hidden />
            <div>
              <p className="font-bold text-black">
                {g.title} <span className="font-jetbrains text-xs uppercase" style={{ color: GATE_COLOR[g.status] }}>{g.status}</span>
              </p>
              <p className={cx('text-gray-800', compact && 'text-sm')}>{g.reason}</p>
              {g.fix && g.status === 'fail' && <p className={cx('text-black', compact && 'text-sm')}>Try: {g.fix}</p>}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

export function Ledger({ ledger }: { ledger: Result['ledger'] }) {
  if (!ledger.length) return <p className="text-gray-600">No idealizations recorded (the request did not reach the solver).</p>
  return (
    <ul className="list-disc pl-5 text-gray-800 space-y-2">
      {ledger.map((l, i) => (
        <li key={i}>
          {l.text} <span className="text-xs text-gray-500 font-jetbrains">· {l.source}</span>
        </li>
      ))}
    </ul>
  )
}

// ----------------------------------------------------------------------------- sliders

function rangeFor(k: Known, family: string, all: Known[]): { min: number; max: number; step: number } {
  const d = displayValue(k.value_si, k.unit)
  const v = d.value
  if (k.unit === 'rad') {
    const hi = k.symbol === 'theta0' ? 80 : 85
    return { min: 1, max: hi, step: 0.5 }
  }
  if (k.symbol.startsWith('mu')) return { min: 0, max: 1, step: 0.01 }
  if (family === 'collision' && k.symbol.startsWith('u')) {
    const M = Math.max(...all.filter((q) => q.symbol.startsWith('u')).map((q) => Math.abs(q.value_si)), 1)
    return { min: -2 * M, max: 2 * M, step: (4 * M) / 400 }
  }
  const a = Math.abs(v) || 1
  const min = v >= 0 ? a * 0.1 : -a * 3
  const max = v >= 0 ? a * 3 : -a * 0.1
  return { min, max, step: (max - min) / 400 }
}

export function Sliders({
  knowns,
  family,
  edits,
  onChange,
  onCommit,
  onReset,
  disabled,
}: {
  knowns: Known[]
  family: string
  edits: Record<string, number>
  onChange: (symbol: string, si: number) => void
  onCommit: () => void
  onReset: () => void
  disabled: boolean
}) {
  const editable = knowns.filter((k) => k.span !== 'constant')
  if (!editable.length) return null
  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-bold">What if? Change a known</h3>
        <button
          className={cx(BTN_BASE, BTN_OUTLINE, 'h-8 px-3 border-black text-black hover:bg-gray-100')}
          onClick={onReset}
          disabled={!Object.keys(edits).length}
        >
          <RotateCcw className="mr-1 h-4 w-4" />
          Reset to problem values
        </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {editable.map((k) => {
          const si = edits[k.symbol] ?? k.value_si
          const d = displayValue(si, k.unit)
          const r = rangeFor(k, family, knowns)
          const min = Math.min(r.min, d.value)
          const max = Math.max(r.max, d.value)
          const fill = ((d.value - min) / (max - min || 1)) * 100
          const id = `slider-${k.symbol}`
          return (
            <div key={k.symbol} className="space-y-2">
              <label htmlFor={id} className="text-sm font-medium leading-none">
                {sym(k.symbol)}: {fmt(d.value)}
                {d.unit === '°' ? '°' : d.unit ? ` ${d.unit}` : ''}
                {k.symbol in edits && <span className="ml-1 text-violet-700">(changed)</span>}
              </label>
              <input
                id={id}
                type="range"
                className="comic-range"
                min={min}
                max={max}
                step={r.step}
                value={d.value}
                disabled={disabled}
                style={{ ['--fill' as string]: `${fill}%` }}
                onChange={(e) => onChange(k.symbol, toSI(Number(e.target.value), k.unit))}
                onPointerUp={onCommit}
                onKeyUp={onCommit}
                onTouchEnd={onCommit}
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ----------------------------------------------------------------------------- inspector (L1–L4)

const STATUS_TEXT: Record<string, string> = {
  ok: 'matches its words',
  constant: 'assumed constant',
  edited: 'your change',
  span_missing: 'quote not in text',
  no_number: 'implied by words',
  many_numbers: 'span has 2+ numbers',
  unit_mismatch: 'unit disagrees',
  mismatch: 'value disagrees',
  bad_constant: 'not a standard constant',
}

export function SceneInspector({
  ins,
  selected,
  onSelect,
  defaultOpen,
}: {
  ins: Inspector
  selected: string | null
  onSelect: (s: string | null) => void
  defaultOpen: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="border-2 border-black">
      <button
        className="w-full flex items-center justify-between px-4 py-3 font-jetbrains text-sm font-medium bg-white hover:bg-gray-100"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span>Scene Inspector (L1–L4)</span>
        {open ? <ChevronDown /> : <ChevronRight />}
      </button>
      {open && (
        <div className="p-4 border-t-2 border-black space-y-5">
          <section>
            <h4 className="font-bold mb-2">L1 · Knowns and where they came from</h4>
            {ins.knowns.length === 0 ? (
              <p className="text-sm text-gray-600">No knowns were read.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left border-b-2 border-black">
                    <th className="py-1 pr-2">Symbol</th>
                    <th className="py-1 pr-2">Value</th>
                    <th className="py-1 pr-2">From the words</th>
                    <th className="py-1">Check</th>
                  </tr>
                </thead>
                <tbody>
                  {ins.knowns.map((k) => {
                    const d = displayValue(k.value_si, k.unit)
                    const bad = !['ok', 'constant', 'edited'].includes(k.status)
                    return (
                      <tr
                        key={k.symbol}
                        className={cx('border-b border-gray-200 cursor-pointer hover:bg-gray-50', selected === k.symbol && 'bg-yellow-100')}
                        onClick={() => onSelect(selected === k.symbol ? null : k.symbol)}
                      >
                        <td className="py-1 pr-2 font-bold">{sym(k.symbol)}</td>
                        <td className="py-1 pr-2 font-mono">
                          {fmt(d.value)} {d.unit}
                        </td>
                        <td className="py-1 pr-2">{k.span === 'constant' ? <em>assumed</em> : `“${k.span}”`}</td>
                        <td className={cx('py-1', bad ? 'text-red-600 font-bold' : 'text-gray-700')}>
                          {STATUS_TEXT[k.status] ?? k.status}
                          {k.sign_from_words && ' · sign from words'}
                          {!k.used && ' · unused'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </section>
          <section>
            <h4 className="font-bold mb-2">L2 · Unused numbers and assumed values</h4>
            {ins.unused_numbers.length === 0 && !ins.knowns.some((k) => k.assumed) ? (
              <p className="text-sm text-gray-600">Every number in the text is used, and nothing was assumed.</p>
            ) : (
              <ul className="list-disc pl-5 text-sm space-y-1">
                {ins.unused_numbers.map((u, i) => (
                  <li key={i}>
                    <span className="font-mono bg-gray-100 px-1">{u.text}</span> · {u.reason}
                  </li>
                ))}
                {ins.knowns
                  .filter((k) => k.assumed)
                  .map((k) => (
                    <li key={k.symbol}>
                      <span className="font-mono bg-amber-100 px-1">
                        {sym(k.symbol)} = {fmt(k.value_si)} {unitText(k.unit)}
                      </span>{' '}
                      · assumed by the model, not in the text
                    </li>
                  ))}
              </ul>
            )}
          </section>
          <section>
            <h4 className="font-bold mb-2">L3 · Target</h4>
            {ins.target ? (
              <p className="text-sm">
                <span className="font-bold">{sym(ins.target.symbol)}</span> answers “{ins.target.question_span}” · declared
                sign: <span className="font-jetbrains">{ins.target.sign}</span>
              </p>
            ) : (
              <p className="text-sm text-gray-600">No target.</p>
            )}
          </section>
          <section>
            <h4 className="font-bold mb-2">L4 · Laws, in plain words</h4>
            {ins.laws.length === 0 ? (
              <p className="text-sm text-gray-600">No laws were cited.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {ins.laws.map((l, i) => (
                  <li key={i} className="border-l-4 border-black pl-3">
                    <p className="font-bold">{l.name}</p>
                    <p className="font-mono text-xs bg-gray-100 inline-block px-1">{l.bound_equation}</p>
                    <p className="text-gray-600 text-xs">valid when: {l.validity} · {l.cited}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {(ins.facts.length > 0 || ins.entities.length > 0) && (
            <section>
              <h4 className="font-bold mb-2">Entities and facts</h4>
              <div className="flex flex-wrap gap-2 text-xs">
                {ins.entities.map((e) => (
                  <span key={e.id} className="border-2 border-black px-2 py-0.5 bg-white">
                    {e.kind}: {e.label}
                  </span>
                ))}
                {ins.facts.map((f, i) => (
                  <span key={i} className="border-2 border-black px-2 py-0.5 bg-gray-100 font-mono">
                    {f.key} = {f.value}
                  </span>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  )
}
