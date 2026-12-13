import type { Swatches } from './swatches.ts'
import type { Snapshot } from './types.ts'

const ALWAYS = new Set(['reset', 'reset-all', 'hex', 'paste', 'fix', 'open', 'follow', 'version'])

export class History {
  lastEdit: string | undefined
  private past: Snapshot[] = []
  private future: Snapshot[] = []
  private readonly swatches: Swatches

  constructor(swatches: Swatches) {
    this.swatches = swatches
  }

  record(): Snapshot {
    const now = this.swatches.snapshot()
    this.past.push(now)
    this.future = []

    return now
  }

  remember(edit: string): void {
    if (edit !== this.lastEdit || ALWAYS.has(edit)) {
      this.record()
    }

    this.lastEdit = edit
  }

  undo(): boolean {
    const last = this.past.pop()

    if (!last) {
      return false
    }

    this.future.push(this.swatches.snapshot())
    this.restore(last)

    return true
  }

  redo(): boolean {
    const next = this.future.pop()

    if (!next) {
      return false
    }

    this.past.push(this.swatches.snapshot())
    this.restore(next)

    return true
  }

  restore(snap: Snapshot): void {
    this.swatches.restore(snap)
    this.lastEdit = undefined
  }

  forget(from: Snapshot): void {
    this.past = this.past.filter((snap) => snap !== from)
  }

  cut(from: Snapshot): void {
    const at = this.past.lastIndexOf(from)

    if (at >= 0) {
      this.past = this.past.slice(0, at)
    }
  }
}
