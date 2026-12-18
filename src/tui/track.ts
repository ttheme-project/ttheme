import { characters } from '../core/text.ts'
import { chase } from './motion.ts'
import { close, open, type Paint } from './style.ts'

export interface Span {
  x: number
  w: number
}

export function spanOf(labels: readonly string[], at: number): Span {
  const x = labels.slice(0, at).reduce((sum, label) => sum + characters(label).length + 2, 0)

  return { x, w: characters(labels[at] ?? '').length + 2 }
}

export type RunKind = 'thumb' | 'track' | 'off'

export interface Run {
  label: number
  text: string
  kind: RunKind
}

export function trackRuns(labels: readonly string[], thumb: Span, off: readonly boolean[] = []): Run[] {
  const runs: Run[] = []
  let x = 0

  for (const [i, label] of labels.entries()) {
    for (const ch of characters(` ${label} `)) {
      const kind: RunKind = x >= thumb.x && x < thumb.x + thumb.w ? 'thumb' : off[i] ? 'off' : 'track'
      const last = runs.at(-1)

      if (last?.label === i && last.kind === kind) {
        last.text += ch
      } else {
        runs.push({ label: i, text: ch, kind })
      }

      x++
    }
  }

  return runs
}

export interface TrackLook {
  thumb?: Span
  off?: readonly boolean[]
  tips?: readonly (string | undefined)[]
  quiet?: boolean
  zone?: (label: number, text: string) => string
}

export function trackOf(p: Paint, labels: readonly string[], at: number, look: TrackLook = {}): string {
  const zoned = look.zone ?? ((_: number, text: string) => text)
  const tip = (i: number) => look.tips?.[i]

  if (!p.color) {
    return labels
      .map((label, i) => {
        const shown = tip(i) ? `[${tip(i)}] ${label}` : label

        return zoned(i, i === at ? `[${shown}]` : ` ${shown} `)
      })
      .join(' ')
  }

  if (look.tips) {
    return labels
      .map((label, i) => {
        const key = tip(i)

        if (i === at) {
          return zoned(i, p.pill(` ${label} `))
        }

        return zoned(i, key ? `${p.track(' ')}${p.pill(key)}${p.track(` ${label} `)}` : p.track(` ${label} `))
      })
      .join('')
  }

  const thumb = (text: string) => (look.quiet ? p.chip(text) : p.pill(text))
  const struck = (text: string) => `${open('strike')}${p.track(text)}${close('strike')}`
  const runs = trackRuns(labels, look.thumb ?? spanOf(labels, at), look.off)

  return labels
    .map((_, i) =>
      zoned(
        i,
        runs
          .filter((run) => run.label === i)
          .map((run) =>
            run.kind === 'thumb' ? thumb(run.text) : run.kind === 'off' ? struck(run.text) : p.track(run.text),
          )
          .join(''),
      ),
    )
    .join('')
}

export class Slides {
  private readonly shown = new Map<string, Span>()
  private last = new Set<string>()
  private now = new Set<string>()
  private going = false

  seed(name: string, span: Span): void {
    this.shown.set(name, span)
    this.last.add(name)
  }

  thumb(name: string, target: Span): Span {
    const was = this.last.has(name) ? (this.shown.get(name) ?? target) : target
    const next = { x: chase(was.x, target.x), w: chase(was.w, target.w) }
    this.shown.set(name, next)
    this.now.add(name)
    this.going ||= next.x !== target.x || next.w !== target.w

    return next
  }

  knob(name: string, target: number): number {
    return this.thumb(name, { x: target, w: 1 }).x
  }

  moving(): boolean {
    const going = this.going
    this.last = this.now
    this.now = new Set()
    this.going = false

    return going
  }
}
