import { ArrowLeft, ArrowRight, Lightbulb, TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BTN_BASE, BTN_OUTLINE, cx } from '../components/ui'
import { DEMOS } from '../lawlab/demos'
import { prettyExpr } from '../lawlab/expr'
import LawLab from '../lawlab/LawLab'
import { api } from '../lib/api'
import { sym, unitText } from '../lib/format'
import type { LawEntry } from '../lib/types'

const FAMILY_NAME: Record<string, string> = {
  kinematics: 'Kinematics',
  projectile: 'Projectile',
  incline: 'Incline',
  atwood: 'Atwood Machine',
  collision: 'Collision',
  dc_circuit: 'DC Circuit',
  oscillator: 'Oscillator',
  general: 'General',
}

let cache: LawEntry[] | null = null

export default function LawDetail() {
  const { id = '' } = useParams()
  const [laws, setLaws] = useState<LawEntry[] | null>(cache)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (cache) return
    api.laws().then(
      (l) => {
        cache = l
        setLaws(l)
      },
      (e: Error) => setError(e.message),
    )
  }, [])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [id])

  const idx = laws?.findIndex((l) => l.id === id) ?? -1
  const law = laws && idx >= 0 ? laws[idx] : null
  const demo = DEMOS[id]
  const doc = law?.doc

  const back = (
    <div className="mb-6">
      <Link to="/laws" tabIndex={-1}>
        <button className={cx(BTN_BASE, 'hover:text-accent-foreground h-10 px-4 py-2 text-black hover:bg-gray-100 pl-0')}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back to Law Library
        </button>
      </Link>
    </div>
  )

  if (error) return <div className="container mx-auto px-4 py-12">{back}<p className="text-gray-800">Can't reach the PhysGate API: {error}</p></div>
  if (!laws) return <div className="container mx-auto px-4 py-12">{back}<p className="text-gray-600">Loading…</p></div>
  if (!law)
    return (
      <div className="container mx-auto px-4 py-12">
        {back}
        <h1 className="text-4xl font-bold mb-4 text-black">Law not found</h1>
        <p className="text-gray-800">"{id}" is not in law library v1.0.</p>
      </div>
    )

  const prev = laws[(idx - 1 + laws.length) % laws.length]
  const next = laws[(idx + 1) % laws.length]
  const siblings = law.siblings.map((s) => laws.find((l) => l.id === s)).filter((l): l is LawEntry => !!l)

  return (
    <div className="container mx-auto px-4 py-12">
      {back}
      <div className="mb-8">
        <h1 className="text-4xl font-bold mb-4 text-black">{law.name.charAt(0).toUpperCase() + law.name.slice(1)}</h1>
        <div className="flex flex-wrap gap-4 items-center mb-6">
          <span className="bg-black text-white px-3 py-1 rounded-md text-sm">{FAMILY_NAME[law.family] ?? law.family}</span>
          <span className="font-jetbrains text-sm border-2 border-black px-2 py-0.5">{law.id}</span>
          <span className="text-gray-600">law library v1.0</span>
        </div>
        {doc && <p className="text-lg text-gray-800 max-w-4xl">{doc.brief}</p>}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 mb-12">
        {/* the law in brief */}
        <div className="lg:col-span-2 space-y-6">
          <div className="border-2 border-black rounded-lg p-6">
            <h2 className="text-2xl font-bold mb-4 text-black">The Law in Brief</h2>
            <p className="font-mono text-2xl text-center bg-gray-50 border-2 border-black px-3 py-4 mb-5 break-words">
              {prettyExpr(law.lhs, law.symbols)} = {prettyExpr(law.rhs, law.symbols)}
            </p>
            <table className="w-full text-sm mb-5">
              <thead>
                <tr className="border-b-2 border-black text-left">
                  <th className="py-1 pr-2">Symbol</th>
                  <th className="py-1 pr-2">Meaning</th>
                  <th className="py-1">Unit</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(law.symbols).map(([s, u]) => (
                  <tr key={s} className="border-b border-gray-200 align-top">
                    <td className="py-1.5 pr-2 font-bold font-comic">{sym(s)}</td>
                    <td className="py-1.5 pr-2 text-gray-800">{doc?.symbols[s] ?? '—'}</td>
                    <td className="py-1.5 font-mono whitespace-nowrap">{u === 'rad' ? 'rad (shown in °)' : unitText(u) || 'none'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-gray-800 mb-3">
              <span className="font-bold">Valid when:</span> {law.validity}
            </p>
            {law.idealizations.length > 0 && (
              <div>
                <p className="font-bold text-sm mb-2">Idealizations it brings into the assumption ledger</p>
                <div className="flex flex-wrap gap-2">
                  {law.idealizations.map((i) => (
                    <span key={i} className="text-xs border-2 border-black px-2 py-0.5 bg-white">
                      {i}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* simulation */}
        <div className="lg:col-span-3">
          <div className="border-2 border-black rounded-lg p-6">
            <h2 className="text-2xl font-bold mb-1 text-black">Simulation</h2>
            <p className="text-sm text-gray-600 mb-5">
              The animation steps the motion forward a fraction of a millisecond at a time from forces alone. It never
              uses this law. Then it measures the law's quantity and compares.
            </p>
            {demo ? <LawLab key={law.id} law={law} demo={demo} /> : <p className="text-gray-800">No simulation for this law yet.</p>}
          </div>
        </div>
      </div>

      {doc && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-12">
          <div className="lg:col-span-2 space-y-8">
            <div className="border-2 border-black rounded-lg p-6">
              <h2 className="text-2xl font-bold mb-4 text-black">Clear Explanation</h2>
              <div className="space-y-4">
                {doc.explanation.map((para, i) => (
                  <p key={i} className="text-gray-800 leading-relaxed">
                    {para}
                  </p>
                ))}
              </div>
            </div>
            <div className="border-2 border-black rounded-lg p-6">
              <h2 className="text-2xl font-bold mb-4 text-black flex items-center gap-2">
                <Lightbulb className="h-6 w-6" /> Worked Example
              </h2>
              <p className="text-gray-800 mb-4">{doc.example.problem}</p>
              <ol className="space-y-2 mb-4">
                {doc.example.steps.map((s, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="font-jetbrains text-xs border-2 border-black w-6 h-6 flex items-center justify-center shrink-0">{i + 1}</span>
                    <span className="font-mono text-black">{s}</span>
                  </li>
                ))}
              </ol>
              <p className="inline-block border-2 border-black bg-emerald-50 px-3 py-1.5 font-bold text-black">{doc.example.answer}</p>
            </div>
            <div className="border-2 border-black rounded-lg p-6">
              <h2 className="text-2xl font-bold mb-4 text-black flex items-center gap-2">
                <TriangleAlert className="h-6 w-6" /> Common Mistakes
              </h2>
              <ul className="space-y-2 list-disc pl-5">
                {doc.pitfalls.map((m, i) => (
                  <li key={i} className="text-gray-800">
                    {m}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="space-y-8">
            {law.examples.length > 0 && (
              <div className="border-2 border-black rounded-lg p-6">
                <h2 className="text-xl font-bold mb-2 text-black">See It in a Full Problem</h2>
                <p className="text-sm text-gray-600 mb-4">Curated problems whose scene cites this law, checked by every gate.</p>
                <div className="space-y-2">
                  {law.examples.map((e) => (
                    <Link key={e.id} to={`/simulations/${e.id}`} className="block border-2 border-black px-3 py-2 hover:bg-gray-50 hover-pop">
                      <span className="font-bold text-black">{e.title}</span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
            {siblings.length > 0 && (
              <div className="border-2 border-black rounded-lg p-6">
                <h2 className="text-xl font-bold mb-2 text-black">Easily Confused With</h2>
                <p className="text-sm text-gray-600 mb-4">Sibling laws a parser could cite by mistake. PhysGate plants these in fault tests.</p>
                <div className="space-y-2">
                  {siblings.map((s) => (
                    <Link key={s.id} to={`/laws/${s.id}`} className="block border-2 border-black px-3 py-2 hover:bg-gray-50 hover-pop">
                      <span className="font-bold text-black block">{s.name}</span>
                      <span className="font-mono text-sm text-gray-700">{prettyExpr(s.lhs, s.symbols)} = {prettyExpr(s.rhs, s.symbols)}</span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-wrap justify-between gap-4">
        <Link to={`/laws/${prev.id}`} className={cx(BTN_BASE, BTN_OUTLINE, 'h-11 px-4 max-w-full border-black text-black hover:bg-gray-100 font-jetbrains hover-pop')}>
          <ArrowLeft className="mr-2 h-4 w-4 shrink-0" /> <span className="truncate">{prev.name}</span>
        </Link>
        <Link to={`/laws/${next.id}`} className={cx(BTN_BASE, 'h-11 px-4 max-w-full bg-black text-white hover:bg-gray-800 font-jetbrains hover-pop')}>
          <span className="truncate">{next.name}</span> <ArrowRight className="ml-2 h-4 w-4 shrink-0" />
        </Link>
      </div>
    </div>
  )
}
