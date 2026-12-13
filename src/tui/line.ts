import { cells } from '../core/text.ts'
import { linked } from './ansi.ts'
import { type Look, RESET } from './style.ts'
import { type Target, type Zone, zone } from './zones.ts'

export type Part<Spot> = [text: string, sgr: string, link?: string, spot?: Spot]

export interface Looks<Spot> {
  look(spot: Spot): Look | undefined
  family(spot: Spot): string | undefined
}

interface Placed<Spot> {
  col: number
  text: string
  sgr: string
  link?: string
  spot?: Spot
  hidden?: true
}

export function cut(text: string, room: number): string {
  if (cells(text) <= room) {
    return text
  }

  let out = ''

  for (const ch of text) {
    if (cells(out + ch) > room) {
      break
    }

    out += ch
  }

  return out
}

export function partsWidth<Spot>(parts: readonly Part<Spot>[]): number {
  return parts.reduce((n, [text]) => n + cells(text), 0)
}

export class Line<Spot extends Target> {
  private readonly parts: Placed<Spot>[] = []
  private readonly cols: number
  private readonly looks: Looks<Spot>

  constructor(cols: number, looks: Looks<Spot>) {
    this.cols = cols
    this.looks = looks
  }

  put(col: number, text: string, sgr = '', link?: string, spot?: Spot): number {
    const shown = text.replace(/[\p{Cc}\p{Bidi_Control}]/gu, '')
    this.parts.push({ col, text: shown, sgr, ...(link ? { link } : {}), ...(spot ? { spot } : {}) })

    return col + cells(shown)
  }

  run(col: number, parts: readonly Part<Spot>[]): number {
    let c = col

    for (const [text, sgr, link, spot] of parts) {
      c = this.put(c, text, sgr, link, spot)
    }

    return c
  }

  mark(col: number, span: number, spot: Spot): void {
    this.parts.push({ col, text: ' '.repeat(Math.max(0, span)), sgr: '', spot, hidden: true })
  }

  zones(row: number): Zone[] {
    return this.parts.flatMap(({ col, text, link, spot }): Zone[] => {
      const target = spot ?? (link ? { kind: 'link', url: link } : undefined)
      const shown = col >= 0 && col < this.cols ? cells(cut(text, this.cols - col)) : 0
      const family = spot && this.looks.family(spot)

      return target && shown > 0
        ? [{ row, col, width: shown, height: 1, target, hot: true, ...(family ? { family } : {}) }]
        : []
    })
  }

  right(end: number, parts: readonly Part<Spot>[]): void {
    this.run(end - partsWidth(parts), parts)
  }

  center(room: number, parts: readonly Part<Spot>[]): void {
    this.run(Math.floor((room - partsWidth(parts)) / 2), parts)
  }

  render(): string {
    let out = ''

    for (const { col, text, sgr, link, spot, hidden } of this.parts) {
      if (hidden || col >= this.cols || col < 0) {
        continue
      }

      const shown = cut(text, this.cols - col)
      const body = `${sgr}${linked(shown, link)}${sgr ? RESET : ''}`
      const look = spot && this.looks.look(spot)
      out += `\x1b[${col + 1}G${spot && look ? zone(spot, body, look, this.looks.family(spot)) : body}`
    }

    return out
  }
}
