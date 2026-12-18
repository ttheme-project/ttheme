import type { Item } from '../kit/component.ts'
import type { Listing } from '../kit/components.ts'
import { chase } from '../motion.ts'
import { type Field, matches, type Section, SECTIONS } from './fields.ts'

export type Line = { kind: 'section'; section: Section } | { kind: 'field'; field: Field; at: number }

export interface Window {
  lines: Line[]
  above: number
  below: number
}

export class Settings implements Listing {
  private readonly all: readonly Field[]
  private shown: Field[]
  private top = 0
  private drawn = 0
  private room = 1
  private only: Section | undefined
  focus = 0
  glide = false

  constructor(fields: readonly Field[]) {
    this.all = fields
    this.shown = [...fields]
  }

  filter(query: string): void {
    const was = this.focused()
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    this.shown = this.all.filter((field) => matches(field, words))
    const at = was ? this.shown.indexOf(was) : -1
    this.focus = at === -1 ? 0 : at
  }

  fields(): readonly Field[] {
    return this.shown
  }

  total(): number {
    return this.all.length
  }

  focused(): Field | undefined {
    return this.shown[this.focus]
  }

  value(): string {
    return this.focused()?.name ?? ''
  }

  items(): readonly Item[] {
    return this.shown.map((field) => ({ value: field.name, label: field.label }))
  }

  sections(): Section[] {
    return SECTIONS.filter((section) => this.shown.some((field) => field.section === section))
  }

  lines(): Line[] {
    return SECTIONS.flatMap((section) => {
      if (this.only !== undefined && section !== this.only) {
        return []
      }

      const inside = this.shown.flatMap((field, at): Line[] =>
        field.section === section ? [{ kind: 'field', field, at }] : [],
      )

      if (inside.length === 0) {
        return []
      }

      return this.only === undefined ? [{ kind: 'section', section } satisfies Line, ...inside] : inside
    })
  }

  move(delta: number, wrap = true): void {
    const n = this.shown.length

    if (n === 0) {
      return
    }

    const to = this.focus + delta

    this.focus = wrap && Math.abs(delta) === 1 ? (to + n) % n : Math.min(n - 1, Math.max(0, to))
  }

  jump(step: -1 | 1): void {
    const sections = this.sections()
    const here = this.focused()?.section

    if (sections.length === 0 || here === undefined) {
      return
    }

    if (step === -1 && this.shown[this.focus - 1]?.section === here) {
      this.reach(here)

      return
    }

    const at = sections.indexOf(here)
    const to = sections[(at + step + sections.length) % sections.length]

    if (to !== undefined) {
      this.reach(to)
    }
  }

  reach(section: Section): boolean {
    return this.point(this.shown.findIndex((field) => field.section === section))
  }

  edge(last: boolean): void {
    this.point(last ? this.shown.length - 1 : 0)
  }

  point(at: number): boolean {
    if (at < 0 || at >= this.shown.length) {
      return false
    }

    this.focus = at

    return true
  }

  select(name: string): boolean {
    return this.point(this.shown.findIndex((field) => field.name === name))
  }

  page(): number {
    return Math.max(1, this.room - 1)
  }

  window(room: number, only?: Section): Window {
    if (only !== this.only) {
      this.only = only
      this.top = 0
      this.drawn = 0
    }

    const lines = this.lines()
    this.room = Math.max(1, room)
    const at = lines.findIndex((line) => line.kind === 'field' && line.at === this.focus)
    const most = Math.max(0, lines.length - this.room)
    const head = at > 0 && lines[at - 1]?.kind === 'section' ? at - 1 : at

    if (at !== -1 && at >= this.top + this.room) {
      this.top = at - this.room + 1
    }

    if (head !== -1 && head < this.top) {
      this.top = head
    }

    this.top = Math.min(most, Math.max(0, this.top))

    if (!this.glide) {
      this.drawn = this.top
    }

    this.drawn = Math.min(most, Math.max(0, this.drawn))

    return {
      lines: lines.slice(this.drawn, this.drawn + this.room),
      above: this.drawn,
      below: Math.max(0, lines.length - this.drawn - this.room),
    }
  }

  moving(): boolean {
    return this.drawn !== this.top
  }

  step(): boolean {
    if (this.drawn === this.top) {
      return false
    }

    this.drawn = chase(this.drawn, this.top, { span: this.room })

    return this.drawn !== this.top
  }
}
