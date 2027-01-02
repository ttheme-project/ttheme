const PAUSE = 2000

export const DRAG = 'drag'

interface Source<T> {
  take: () => T
  put: (state: T) => void
  same: (one: T, other: T) => boolean
}

export class History<T> {
  private past: T[] = []
  private future: T[] = []
  private run: string | undefined
  private at = 0
  private floor = { past: 0, future: 0 }
  private readonly source: Source<T>

  constructor(source: Source<T>) {
    this.source = source
  }

  mark(): void {
    this.floor = { past: this.past.length, future: this.future.length }
    this.pause()
  }

  change(edit: () => void, run?: string): boolean {
    const before = this.source.take()
    edit()
    const after = this.source.take()

    if (this.source.same(before, after)) {
      return false
    }

    const now = Date.now()
    const goesOn = run !== undefined && run === this.run && (run === DRAG || now - this.at <= PAUSE)
    const began = goesOn ? this.past.at(-1) : undefined

    this.future = []
    this.floor.future = 0
    this.run = run
    this.at = now

    if (!goesOn) {
      this.past.push(before)
    } else if (began !== undefined && this.source.same(began, after)) {
      this.past.pop()
      this.pause()
    }

    return true
  }

  undoable(): boolean {
    return this.past.length > 0
  }

  pause(): void {
    this.run = undefined
  }

  undo(): boolean {
    return this.past.length > this.floor.past && this.step(this.past, this.future)
  }

  redo(): boolean {
    return this.future.length > this.floor.future && this.step(this.future, this.past)
  }

  fold(): void {
    const { past } = this.floor
    const from = this.past[past]

    if (from !== undefined) {
      this.past.length = this.source.same(from, this.source.take()) ? past : past + 1
    }

    this.unmark()
  }

  drop(): void {
    const { past, future } = this.floor
    const from = this.past[past]

    if (from !== undefined) {
      this.source.put(from)
      this.past.length = past
    }

    this.future.length = future
    this.unmark()
  }

  clear(): void {
    this.past = []
    this.future = []
    this.unmark()
  }

  private unmark(): void {
    this.floor = { past: 0, future: 0 }
    this.pause()
  }

  private step(from: T[], to: T[]): boolean {
    const state = from.pop()

    if (state === undefined) {
      return false
    }

    to.push(this.source.take())
    this.source.put(state)
    this.pause()

    return true
  }
}
