import { useEffect, useState } from 'react'
import { Morph } from './morph'

/** A number that eases to each new value (for readouts that should count, not jump). */
export function useTweened(value: number, ms = 350): number {
  const [m] = useState(() => new Morph(value, ms))
  const [, setTick] = useState(0)
  useEffect(() => {
    m.set(value)
    let raf = 0
    const step = () => {
      setTick((t) => t + 1)
      if (m.moving) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value, m])
  return m.get()
}
