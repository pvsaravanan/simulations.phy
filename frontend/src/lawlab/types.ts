/** SI values keyed by symbol. */
export type P = Record<string, number>

export interface Param {
  sym: string
  label: string
  min: number
  max: number
  step: number
  value: number // display units (degrees for angles)
  unit: string // display unit
  deg?: boolean // slider is in degrees; the law uses radians
  options?: { value: number; label: string }[] // discrete choice instead of a slider
}

export type Kind = 'track' | 'projectile' | 'incline' | 'atwood' | 'collision' | 'circuit' | 'spring' | 'pendulum' | 'push'

export interface Run {
  t: number[] // sample times
  f: Record<string, number[]> // sampled series, aligned with t
  duration: number
  loop?: boolean
  measured: number | null
  how: string // how the simulation measured it
  note?: string // the run can't be compared (e.g. the carts never meet)
  extra: Record<string, number> // values for drawing / plugging into the law
}

export interface Demo {
  kind: Kind
  setup?: string // layout variant (circuit topology, track stop rule, ...)
  caption: string // what the picture shows
  params: Param[]
  consts?: P // fixed values (g)
  target: { sym: string; label: string; unit: string } // the quantity compared
  predict: (p: P, run: Run) => number
  warn?: (p: P, run: Run) => string | null // the law's validity condition fails
  simulate: (p: P) => Run
  /** Values for plugging into the law's equation (defaults to params + consts + predicted target). */
  values?: (p: P, run: Run, predicted: number) => P
}
