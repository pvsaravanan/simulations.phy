import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BTN_BASE, BTN_OUTLINE, cx } from '../components/ui'
import { api } from '../lib/api'
import { sym, unitText } from '../lib/format'
import type { LawEntry } from '../lib/types'

const GROUPS: { key: string; label: string; hover: string }[] = [
  { key: 'all', label: 'All Laws', hover: 'hover-blue' },
  { key: 'kinematics', label: 'Kinematics', hover: 'hover-green' },
  { key: 'projectile', label: 'Projectile', hover: 'hover-blue' },
  { key: 'incline', label: 'Incline', hover: 'hover-green' },
  { key: 'atwood', label: 'Atwood', hover: 'hover-purple' },
  { key: 'collision', label: 'Collision', hover: 'hover-purple' },
  { key: 'dc_circuit', label: 'DC Circuit', hover: 'hover-green' },
  { key: 'oscillator', label: 'Oscillator', hover: 'hover-blue' },
  { key: 'general', label: 'General', hover: 'hover-purple' },
]

export default function Laws() {
  const [laws, setLaws] = useState<LawEntry[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [group, setGroup] = useState('all')
  useEffect(() => {
    api.laws().then(setLaws, (e: Error) => setError(e.message))
  }, [])
  const shown = useMemo(() => (laws ?? []).filter((l) => group === 'all' || l.family === group), [laws, group])

  return (
    <div className="container mx-auto px-4 py-12">
      <div className="mb-12 text-center">
        <h1 className="text-4xl font-bold mb-4 text-black font-comic hover-text-purple">Law Library</h1>
        <p className="text-lg text-gray-800 max-w-3xl mx-auto font-comic">
          The parser may only cite these {laws?.length ?? 28} laws. Open any one for a plain-language explanation, a
          worked example, and a live simulation that checks the law against motion stepped forward in time.
        </p>
      </div>
      <div className="mb-12 flex flex-wrap justify-center gap-4" role="group" aria-label="Filter laws">
        {GROUPS.map((g) => (
          <button
            key={g.key}
            aria-pressed={group === g.key}
            onClick={() => setGroup(g.key)}
            className={cx(
              BTN_BASE,
              group === g.key
                ? 'hover:bg-primary/90 h-10 px-4 py-2 border-black bg-black text-white font-jetbrains hover-pop'
                : cx(BTN_OUTLINE, 'h-10 px-4 py-2 border-black text-black hover:bg-gray-100 font-jetbrains hover-pop'),
              g.hover,
            )}
          >
            {g.label}
          </button>
        ))}
      </div>
      {error && <p className="text-center text-gray-800">Can't reach the PhysGate API: {error}</p>}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {shown.map((l) => (
          <Link key={l.id} to={`/laws/${l.id}`} className="block">
            <div className="border-2 border-black p-6 hover-pop transition-all flex flex-col h-full">
              <p className="font-jetbrains text-xs text-gray-600 mb-2">{l.id}</p>
              <h2 className="text-2xl font-bold mb-3 text-black font-comic">{l.name}</h2>
              <p className="font-mono text-lg bg-gray-50 border-2 border-black px-3 py-2 mb-4">{l.equation}</p>
              {l.doc && <p className="text-gray-800 mb-3">{l.doc.brief}</p>}
              <p className="text-sm text-gray-600 mb-3">
                <span className="font-bold">Valid when:</span> {l.validity}
              </p>
              <div className="flex flex-wrap gap-2 mb-4">
                {Object.entries(l.symbols).map(([s, u]) => (
                  <span key={s} className="text-xs border-2 border-black px-2 py-0.5 bg-white">
                    {sym(s)} {unitText(u) && <span className="text-gray-600">[{unitText(u)}]</span>}
                  </span>
                ))}
              </div>
              <span className={cx(BTN_BASE, 'mt-auto h-10 px-4 py-2 bg-black text-white hover:bg-gray-800 w-full font-jetbrains hover-pop')}>
                Explore the Law
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
