import { fmt, sym } from '../lib/format'
import type { P } from './types'

const FUNCS: Record<string, string> = { sin: 'sin', cos: 'cos', tan: 'tan', sqrt: '√', pi: 'π' }

/** Pretty-print a SymPy-style expression; with `vals`, substitute numbers for symbols. */
export function prettyExpr(expr: string, symbols: Record<string, string>, vals?: P): string {
  const toks = expr.match(/[A-Za-z_][A-Za-z0-9_]*|\*\*|\d+\.?\d*|\S/g) ?? []
  let out = ''
  for (let i = 0; i < toks.length; i++) {
    const tk = toks[i]
    if (tk === '**') {
      if (toks[i + 1] === '2') {
        out += '²'
        i++
      } else out += '^'
    } else if (tk === '*') out += '·'
    else if (tk === '+' || tk === '-') out += tk === '+' ? ' + ' : ' − '
    else if (tk === '/') out += ' / '
    else if (tk in FUNCS) out += FUNCS[tk]
    else if (tk in symbols) {
      if (vals && vals[tk] !== undefined && Number.isFinite(vals[tk])) {
        const v = vals[tk]
        const s = symbols[tk] === 'rad' ? `${fmt((v * 180) / Math.PI)}°` : fmt(v)
        out += v < 0 ? `(${s})` : s
      } else out += sym(tk)
    } else out += tk
  }
  return out
}
