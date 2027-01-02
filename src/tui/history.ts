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
  private readonly source: Source<T>

  constructor(source: Source<T>) {
    this.source = source
  }

  mark(): number {
    this.future = []
    this.pause()

    return this.past.length
  }

  change(edit: () => void, run?: string): boolean {
    const before = this.source.take()
    edit()

    if (this.source.same(before, this.source.take())) {
      return false
    }

    const now = Date.now()

    if (run === undefined || run !== this.run || (run !== DRAG && now - this.at > PAUSE)) {
      this.past.push(before)
    }

    this.future = []
    this.run = run
    this.at = now

    return true
  }

  undoable(): boolean {
    return this.past.length > 0
  }

  pause(): void {
    this.run = undefined
  }

  undo(floor = 0): boolean {
    return this.past.length > floor && this.step(this.past, this.future)
  }

  redo(): boolean {
    return this.step(this.future, this.past)
  }

  fold(mark: number): void {
    const from = this.past[mark]

    if (from !== undefined) {
      this.past.length = this.source.same(from, this.source.take()) ? mark : mark + 1
    }

    this.pause()
  }

  drop(mark: number): void {
    const from = this.past[mark]

    if (from !== undefined) {
      this.source.put(from)
      this.past.length = mark
    }

    this.future = []
    this.pause()
  }

  clear(): void {
    this.past = []
    this.future = []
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
