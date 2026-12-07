import { useMemo } from 'react'
import { Pencil, Send } from 'lucide-react'
import { BTN_BASE, BTN_OUTLINE, cx } from '../components/ui'
import { displayValue, fmt, sym } from '../lib/format'
import type { Inspector, KnownReport } from '../lib/types'

const MAX = 2000

interface Props {
  text: string
  editing: boolean
  draft: string
  onDraft: (s: string) => void
  onSubmit: () => void
  onEdit: () => void
  busy: boolean
  inspector: Inspector | null
  failedSpans: string[]
  selected: string | null
  onSelect: (s: string | null) => void
  placeholder?: string
}

interface Seg {
  start: number
  end: number
  knowns: KnownReport[]
  unused: string | null
  question: boolean
  failed: boolean
}

function segments(text: string, ins: Inspector | null, failedSpans: string[]): Seg[] {
  const n = text.length
  const kn: KnownReport[][] = Array.from({ length: n }, () => [])
  const unused: (string | null)[] = Array(n).fill(null)
  const q: boolean[] = Array(n).fill(false)
  const failed: boolean[] = Array(n).fill(false)
  if (ins) {
    for (const k of ins.knowns) if (k.start !== null && k.end !== null) for (let i = k.start; i < k.end; i++) kn[i].push(k)
    for (const u of ins.unused_numbers) for (let i = u.start; i < u.end; i++) unused[i] = u.reason
    if (ins.target?.start != null && ins.target.end != null) for (let i = ins.target.start; i < ins.target.end; i++) q[i] = true
  }
  for (const s of failedSpans) {
    const p = text.indexOf(s)
    if (p >= 0) for (let i = p; i < p + s.length; i++) failed[i] = true
  }
  const out: Seg[] = []
  const sig = (i: number) => `${kn[i].map((k) => k.symbol).join(',')}|${unused[i]}|${q[i]}|${failed[i]}`
  let s = 0
  for (let i = 1; i <= n; i++) {
    if (i === n || sig(i) !== sig(s)) {
      out.push({ start: s, end: i, knowns: kn[s], unused: unused[s], question: q[s], failed: failed[s] })
      s = i
    }
  }
  return out
}

function knownTitle(k: KnownReport): string {
  const d = displayValue(k.value_si, k.unit)
  const v = `${sym(k.symbol)} = ${fmt(d.value)} ${d.unit}`
  return k.message ? `${v} · ${k.message}` : `${v} · re-parsed from these words`
}

export default function ProblemPanel(p: Props) {
  const segs = useMemo(() => segments(p.text, p.inspector, p.failedSpans), [p.text, p.inspector, p.failedSpans])

  if (p.editing) {
    return (
      <div className="space-y-3">
        <label htmlFor="problem" className="text-sm font-medium leading-none">
          Problem text (plain text or LaTeX)
        </label>
        <textarea
          id="problem"
          value={p.draft}
          maxLength={MAX}
          onChange={(e) => p.onDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) p.onSubmit()
          }}
          placeholder={p.placeholder}
          rows={7}
          className="flex w-full bg-background px-3 py-2 text-base ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:text-sm border-2 border-black rounded-md resize-y font-comic"
        />
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-gray-600">
            {p.draft.length}/{MAX} · ⌘/Ctrl + Enter to check
          </span>
          <button
            className={cx(BTN_BASE, 'h-10 px-4 py-2 bg-black text-white hover:bg-gray-800 hover-pop')}
            disabled={p.busy || !p.draft.trim()}
            onClick={p.onSubmit}
          >
            <Send className="mr-2 h-4 w-4" />
            Check Problem
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium leading-none">Problem</span>
        <button
          className={cx(BTN_BASE, BTN_OUTLINE, 'h-8 px-3 border-black text-black hover:bg-gray-100')}
          onClick={p.onEdit}
          disabled={p.busy}
        >
          <Pencil className="mr-1 h-4 w-4" />
          Edit
        </button>
      </div>
      <div className="border-2 border-black p-4 text-lg leading-9 bg-white">
        {segs.map((s, i) => {
          const txt = p.text.slice(s.start, s.end)
          if (s.knowns.length) {
            const k = s.knowns[0]
            const sel = s.knowns.some((x) => x.symbol === p.selected)
            const bad = s.failed || !['ok', 'constant', 'edited'].includes(k.status)
            const edited = k.status === 'edited'
            return (
              <span
                key={i}
                role="button"
                tabIndex={0}
                title={s.knowns.map(knownTitle).join('\n')}
                aria-label={`${txt}: ${s.knowns.map(knownTitle).join('; ')}`}
                onClick={() => p.onSelect(sel ? null : k.symbol)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    p.onSelect(sel ? null : k.symbol)
                  }
                }}
                className={cx(
                  'known-span px-1 py-0.5 border-2 border-black font-bold',
                  bad ? 'bg-red-200 line-through decoration-red-600' : edited ? 'bg-violet-200' : 'bg-yellow-200',
                  sel && 'bg-yellow-400 shadow-[3px_3px_0_0_#000]',
                  s.question && 'underline decoration-wavy decoration-blue-500',
                )}
              >
                {txt}
                <sub className="ml-0.5 text-xs font-jetbrains font-medium">{s.knowns.map((x) => sym(x.symbol)).join(',')}</sub>
              </span>
            )
          }
          if (s.failed)
            return (
              <span key={i} className="bg-red-200 border-2 border-red-600 px-1" title="the span a gate refused">
                {txt}
              </span>
            )
          return (
            <span
              key={i}
              title={s.unused ?? (s.question ? 'the question (target)' : undefined)}
              className={cx(
                s.unused && 'underline decoration-gray-400 decoration-2 underline-offset-4',
                s.question && 'underline decoration-wavy decoration-blue-500 underline-offset-4',
              )}
            >
              {txt}
            </span>
          )
        })}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-700">
        <li><span className="inline-block w-3 h-3 bg-yellow-200 border border-black align-middle mr-1" />known (re-parsed)</li>
        <li><span className="inline-block w-3 h-3 bg-violet-200 border border-black align-middle mr-1" />your changes</li>
        <li><span className="inline-block w-3 h-3 bg-red-200 border border-black align-middle mr-1" />refused</li>
        <li><span className="underline decoration-gray-400 decoration-2 mr-1">12</span>unused number</li>
        <li><span className="underline decoration-wavy decoration-blue-500 mr-1">question</span>target</li>
      </ul>
    </div>
  )
}
