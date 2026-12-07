/** Shared animation clock: the canvas and the live plot read it every frame. */
export class Clock {
  t = 0
  wall = 0
  playing = true
  speed = 1
  duration = 0
  loop = false
  private last: number | null = null
  private subs = new Set<() => void>()

  tick(now: number) {
    const dt = this.last === null ? 0 : Math.min((now - this.last) / 1000, 0.1)
    this.last = now
    this.wall += dt
    if (!this.playing) return
    this.t += dt * this.speed
    if (this.duration > 0 && this.t >= this.duration) {
      if (this.loop) this.t = 0
      else {
        this.t = this.duration
        this.playing = false
        this.emit()
      }
    }
  }

  set(t: number) {
    this.t = Math.max(0, Math.min(t, this.duration || t))
    this.emit()
  }

  play() {
    if (this.duration > 0 && this.t >= this.duration) this.t = 0
    this.playing = true
    this.emit()
  }

  pause() {
    this.playing = false
    this.emit()
  }

  reset() {
    this.t = 0
    this.playing = true
    this.emit()
  }

  subscribe(fn: () => void) {
    this.subs.add(fn)
    return () => {
      this.subs.delete(fn)
    }
  }

  private emit() {
    this.subs.forEach((f) => f())
  }
}
