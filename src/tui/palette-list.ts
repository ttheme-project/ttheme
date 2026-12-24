import { aboutIn, type Shelves, shelvesOf, type Work } from '../core/commons.ts'
import { type PaletteEntry, swatch } from '../core/manifest.ts'
import { need } from '../core/need.ts'
import { cells } from '../core/text.ts'
import { isBuiltin, publisherOf, slugOf } from '../core/theme.ts'
import * as wording from '../messages/tui/palette-prompt.ts'
import type { Item } from './kit/component.ts'
import { chase } from './motion.ts'
import {
  distinct,
  type Extra,
  firstPalette,
  idled,
  matchesIn,
  passed,
  type PickerFocus,
  type PickerLayout,
  type PickerMode,
  type PickerRow,
  pickerRows,
  type PickerScope,
  type Row,
  rowKey,
  rowLabel,
  type RowSpot,
  rowSpot,
  ruled,
  type Seat,
  seatsOf,
  shelfKey,
  stepRow,
  workRows,
} from './palette-rows.ts'
import { ansiBar, ansiFg, ansiSquares, FG_RESET, INK_RESET, MARKS, type Paint, painter } from './style.ts'
import { spotGuard, type Target } from './zones.ts'

const isRowSpot = spotGuard<RowSpot>({ row: true })

export const MIN_ITEMS = 3

export interface Card {
  added: boolean
  lines: string[]
}

export interface Scroll {
  top: number
  shown: number
  span: number
}

export interface Scrolled {
  lines: string[]
  scroll?: Scroll
}

interface PaletteListOptions<X extends Extra = Extra> {
  entries: PaletteEntry[]
  works: readonly Work[]
  picked: Set<string>
  scope?: PickerScope
  layout?: PickerLayout
  mode?: PickerMode
  pane?: string
  maxItems?: number
  color?: boolean
  note?: (entry: PaletteEntry) => string
  badge?: (top: string) => string
  about?: (top: string, members: PaletteEntry[], matching?: number) => Card
  tops?: () => readonly string[]
  heads?: () => X[]
  extras?: () => X[]
  pinned?: () => X[]
  onFocus?: (entry: PaletteEntry) => void
}

export class PaletteList<X extends Extra = Extra> {
  readonly picked: Set<string>
  readonly scope: PickerScope
  maxItems: number
  focus: PickerFocus = 'lit'
  glide = false
  entries: PaletteEntry[] = []
  workTitles: string[] = []
  private readonly layout: PickerLayout
  private readonly mode: PickerMode
  private readonly pane: string | undefined
  private readonly color: boolean
  private readonly p: Paint
  private readonly onFocus?: (entry: PaletteEntry) => void
  private readonly note?: (entry: PaletteEntry) => string
  private readonly badge?: (top: string) => string
  private readonly about?: (top: string, members: PaletteEntry[], matching?: number) => Card
  private readonly tops?: () => readonly string[]
  private readonly heads?: () => X[]
  private readonly extras?: () => X[]
  private readonly pinned?: () => X[]
  private works: readonly Work[] = []
  private index: Shelves = shelvesOf([])
  private seats = new Map<string, Seat[]>()
  private topNames: string[] = []
  private titlePad = 0
  private namePad = 0
  private expanded = new Set<string>()
  private rows: Row<X>[] = []
  private fixed = 0
  private cursor = 0
  private top = 0
  private shown = 0
  private placed = false
  private span = 1
  private filter = ''
  private lastFocused = ''

  constructor(opts: PaletteListOptions<X>) {
    this.picked = opts.picked
    this.scope = opts.scope ?? 'palette'
    this.layout = opts.layout ?? 'world'
    this.mode = opts.mode ?? 'tree'
    this.pane = opts.pane
    this.maxItems = opts.maxItems ?? 12
    this.color = opts.color ?? true
    this.p = painter(this.color)
    this.onFocus = opts.onFocus
    this.note = opts.note
    this.badge = opts.badge
    this.about = opts.about
    this.tops = opts.tops
    this.heads = opts.heads
    this.extras = opts.extras
    this.pinned = opts.pinned
    this.load(opts.entries, opts.works)
    this.rebuild('first')
  }

  private load(entries: PaletteEntry[], works: readonly Work[]): void {
    this.entries = entries
    this.works = works
    this.index = shelvesOf(works)
    this.seats = new Map(this.entries.map((e) => [e.name, seatsOf(e, this.index, this.layout)]))
    this.topNames = [...new Set(this.entries.flatMap((e) => this.seatsOf(e).map((seat) => seat.top)))]
    this.titlePad = Math.max(0, ...this.topNames.map((top) => cells(this.index.byId.get(top)?.name ?? top)))
    this.workTitles = [...new Set(this.entries.flatMap((e) => aboutIn(this.index, e.subject)?.work.name ?? []))]
    this.namePad = Math.max(0, ...this.entries.map((e) => this.indent(e).length + this.labelWidth(e)))
  }

  private seatsOf(entry: PaletteEntry): Seat[] {
    return this.seats.get(entry.name) ?? []
  }

  private lead(): string {
    return this.mode === 'inside' ? '' : '  '
  }

  private indent(entry: PaletteEntry): string {
    return this.seatsOf(entry).some((seat) => seat.shelf !== undefined) ? `${this.lead()}  ` : this.lead()
  }

  private byline(entry: PaletteEntry): string | undefined {
    return this.layout === 'world' && entry.subject !== undefined && !isBuiltin(entry.name)
      ? publisherOf(entry.name)
      : undefined
  }

  private labelWidth(entry: PaletteEntry): number {
    const by = this.byline(entry)

    return slugOf(entry.name).length + (by ? by.length + 2 : 0)
  }

  setEntries(entries: PaletteEntry[], works: readonly Work[] = this.works): void {
    this.load(entries, works)
    this.rebuild('stay')
  }

  setFilter(filter: string): void {
    if (filter !== this.filter) {
      this.filter = filter
      this.placed = false
      this.rebuild('keep')
    }
  }

  clear(): void {
    const row = this.rows[this.cursor]

    if (row?.kind === 'palette') {
      this.expanded.add(row.top)

      if (row.shelf !== undefined) {
        this.expanded.add(shelfKey(row.top, row.shelf))
      }
    }

    this.setFilter('')
  }

  focusedRow(): Row<X> | undefined {
    return this.rows[this.cursor]
  }

  holds(target: Target): boolean {
    return isRowSpot(target) && target.part === 'row' && target.at === this.cursor && target.pane === this.pane
  }

  value(): string {
    return rowKey(this.rows[this.cursor])
  }

  items(): Item[] {
    return this.rows.filter((row) => row.kind !== 'rule').map((row) => ({ value: rowKey(row), label: rowLabel(row) }))
  }

  refocus(): void {
    this.lastFocused = ''
    this.sync()
  }

  refresh(): void {
    this.rebuild('stay')
  }

  select(key: string): boolean {
    const at = this.rows.findIndex((r) => rowKey(r) === key)

    if (at === -1) {
      return false
    }

    this.cursor = at
    this.sync()

    return true
  }

  private members(top: string, shelf?: string): PaletteEntry[] {
    const filter = this.scope === 'palette' ? this.filter.trim() : ''

    return this.under(top, shelf).filter((e) => filter === '' || matchesIn(e, this.index, filter))
  }

  private under(top: string, shelf?: string): PaletteEntry[] {
    return this.entries.filter((e) =>
      this.seatsOf(e).some((seat) => seat.top === top && (shelf === undefined || seat.shelf === shelf)),
    )
  }

  inside(row: Row<X>): PaletteEntry[] {
    return row.kind === 'palette'
      ? [row.entry]
      : row.kind === 'top'
        ? this.under(row.name)
        : row.kind === 'shelf'
          ? this.under(row.top, row.name)
          : []
  }

  private everyone(rows: Row<X>[]): PaletteEntry[] {
    return distinct(rows.flatMap((r) => (r.kind === 'top' ? this.members(r.name) : [])))
  }

  pick(): void {
    const row = this.rows[this.cursor]

    const names =
      row?.kind === 'palette'
        ? [row.entry.name]
        : row?.kind === 'top'
          ? this.members(row.name).map((e) => e.name)
          : row?.kind === 'shelf'
            ? this.members(row.top, row.name).map((e) => e.name)
            : row?.kind === 'all'
              ? this.everyone(this.rows).map((e) => e.name)
              : []

    if (names.length === 0) {
      return
    }

    const add = names.some((n) => !this.picked.has(n))

    for (const n of names) {
      if (add) {
        this.picked.add(n)
      } else {
        this.picked.delete(n)
      }
    }
  }

  pickedIn(top: string, shelf?: string): number {
    return this.members(top, shelf).filter((e) => this.picked.has(e.name)).length
  }

  pickedCount(): number {
    if (this.scope === 'palette') {
      return this.entries.filter((e) => this.picked.has(e.name)).length
    }

    return this.topNames.filter((top) => this.members(top).every((e) => this.picked.has(e.name))).length
  }

  total(): number {
    return this.scope === 'work' ? this.topNames.length : this.entries.length
  }

  matched(): number {
    const filter = this.filter.trim()

    if (this.scope === 'work') {
      return this.rows.filter((r) => r.kind === 'top').length
    }

    return filter ? this.entries.filter((e) => matchesIn(e, this.index, filter)).length : this.entries.length
  }

  private sync(): void {
    const row = this.rows[this.cursor]

    const entry =
      row?.kind === 'palette' ? row.entry : row?.kind === 'top' && this.scope === 'work' ? row.lead : undefined

    if (entry && entry.name !== this.lastFocused) {
      this.lastFocused = entry.name
      this.onFocus?.(entry)
    }
  }

  private rebuild(snap: 'first' | 'keep' | 'clamp' | 'stay'): void {
    const focused = this.rows[this.cursor]

    const body =
      this.scope === 'work'
        ? workRows(this.entries, this.index, this.filter)
        : pickerRows(this.entries, this.index, this.expanded, this.filter, this.layout, this.tops?.() ?? [], this.mode)

    const tree: Row<X>[] =
      this.layout === 'marketplaces' || body.length === 0
        ? body
        : ruled([{ kind: 'all', count: this.allCount(body) }, ...body])

    const extra = (rows: X[] | undefined) => (rows ?? []).map((x) => ({ kind: 'extra' as const, extra: x }))
    const pinned = extra(this.pinned?.())
    this.fixed = pinned.length
    this.rows = [...extra(this.heads?.()), ...tree, ...extra(this.extras?.()), ...pinned]

    const start =
      body.length > 0
        ? this.rows.indexOf(
            need(body[this.mode === 'inside' && !this.filter.trim() ? 0 : firstPalette(body)], 'the row to start on'),
          )
        : Math.max(
            0,
            this.rows.findIndex((r) => !passed(r) && !idled(r)),
          )

    if (snap === 'first') {
      this.cursor = start
    } else if (snap === 'keep' || snap === 'stay') {
      const key = rowKey(focused)
      const kept = focused?.kind === 'palette' || snap === 'stay' ? this.rows.findIndex((r) => rowKey(r) === key) : -1
      const near = focused?.kind === 'extra' && snap === 'stay'
      const rests = idled(this.rows[kept]) && !idled(focused)
      this.cursor = rests ? start : kept !== -1 ? kept : near ? Math.min(this.cursor, this.rows.length - 1) : start
    } else if (this.cursor >= this.rows.length) {
      this.cursor = Math.max(0, this.rows.length - 1)
    }

    this.settle()
    this.sync()
  }

  private settle(): void {
    if (!passed(this.rows[this.cursor])) {
      return
    }

    const after = this.rows.findIndex((r, i) => i > this.cursor && !passed(r))
    const before = this.rows.findLastIndex((r, i) => i < this.cursor && !passed(r))
    this.cursor = after !== -1 ? after : before !== -1 ? before : this.cursor
  }

  private allCount(body: PickerRow[]): number {
    return this.scope === 'work' ? body.length : this.everyone(body).length
  }

  move(delta: number, wrap = true): void {
    const scrolling = this.rows.length - this.fixed
    const jump = this.fixed > 0 && scrolling > 0 && Math.abs(delta) !== 1
    this.cursor = jump
      ? stepRow(Math.min(this.cursor, scrolling - 1), delta, scrolling, (i) => passed(this.rows[i]), wrap)
      : stepRow(this.cursor, delta, this.rows.length, (i) => passed(this.rows[i]), wrap)
    this.sync()
  }

  point(at: number): boolean {
    const row = this.rows[at]

    if (!row || passed(row)) {
      return false
    }

    this.cursor = at
    this.sync()

    return true
  }

  size(): number {
    return this.rows.length
  }

  outer(): boolean {
    const row = this.rows[this.cursor]

    return (
      this.mode === 'inside' &&
      (this.filter.trim() !== '' ||
        row === undefined ||
        row.kind === 'extra' ||
        (row.kind === 'shelf' && !row.expanded) ||
        (row.kind === 'palette' && row.shelf === undefined))
    )
  }

  flip(): void {
    const row = this.rows[this.cursor]

    if (row?.kind === 'top' || row?.kind === 'shelf') {
      this.fold(!row.expanded)
    }
  }

  foldable(): boolean {
    const row = this.rows[this.cursor]

    return (
      (row?.kind === 'shelf' || (row?.kind === 'top' && this.mode === 'tree')) &&
      this.scope === 'palette' &&
      !this.filter
    )
  }

  open(): void {
    if (this.foldable()) {
      this.flip()
    } else {
      this.pick()
    }
  }

  private toggle(key: string): void {
    if (this.expanded.has(key)) {
      this.expanded.delete(key)
    } else {
      this.expanded.add(key)
    }

    this.rebuild('clamp')
  }

  private climb(key: string, row: string): void {
    this.expanded.delete(key)
    this.rebuild('clamp')
    this.reach(row)
  }

  private reach(row: string): void {
    this.cursor = Math.max(
      0,
      this.rows.findIndex((r) => rowKey(r) === row),
    )
    this.sync()
  }

  fold(open: boolean): void {
    if (this.filter || this.scope === 'work') {
      return
    }

    const row = this.rows[this.cursor]

    if (row?.kind === 'top') {
      if (open !== row.expanded) {
        this.toggle(row.name)
      }
    } else if (row?.kind === 'shelf') {
      if (open !== row.expanded) {
        this.toggle(shelfKey(row.top, row.name))
      } else if (!open && this.mode === 'tree') {
        this.reach(`top ${row.top}`)
      }
    } else if (row?.kind === 'palette' && !open) {
      if (row.shelf !== undefined) {
        const parent = shelfKey(row.top, row.shelf)
        this.climb(parent, `shelf ${parent}`)
      } else if (this.mode === 'tree') {
        this.climb(row.top, `top ${row.top}`)
      }
    }
  }

  page(): number {
    return this.span
  }

  pins(): string[] {
    const scrolling = this.rows.length - this.fixed

    return this.rows.slice(scrolling).flatMap((row, i) => this.renderRow(row, scrolling + i))
  }

  window(room = this.maxItems) {
    const scrolling = this.rows.length - this.fixed
    const blocks = this.rows.slice(0, scrolling).map((row, i) => this.renderRow(row, i))
    const height = (i: number) => blocks[i]?.length ?? 0
    const most = Math.max(1, room)
    const at = Math.max(0, Math.min(this.cursor, scrolling - 1))
    let top = Math.min(this.top, at)
    let used = 0

    for (let i = top; i <= at; i++) {
      used += height(i)
    }

    while (top < at && used > most) {
      used -= height(top)
      top += 1
    }

    let tail = 0

    for (let i = top; i < blocks.length; i++) {
      tail += height(i)
    }

    while (top > 0 && tail + height(top - 1) <= most) {
      top -= 1
      tail += height(top)
    }

    const shown = this.placed ? this.shown : top
    const from = this.glide ? Math.max(0, Math.min(shown, blocks.length - 1)) : top
    const lines: string[] = []
    let end = from

    while (end < blocks.length && (end === from || lines.length + height(end) <= most)) {
      lines.push(...(blocks[end] ?? []))
      end += 1
    }

    lines.push(...(blocks[end] ?? []))

    return {
      lines: lines.slice(0, most),
      above: from,
      below: blocks.length - end,
      scroll: { top, shown, span: Math.max(1, end - from) },
    }
  }

  scrolled(scroll: Scroll): void {
    this.top = scroll.top
    this.shown = scroll.shown
    this.span = scroll.span
    this.placed = true
  }

  moving(): boolean {
    return this.glide && this.placed && this.shown !== this.top
  }

  step(): boolean {
    if (!this.moving()) {
      return false
    }

    this.shown = chase(this.shown, this.top, { span: this.span })

    return this.shown !== this.top
  }

  private renderRow(row: Row<X>, index: number): string[] {
    if (row.kind === 'rule') {
      return [`   ${this.p.dim(wording.originalsRule())}`]
    }

    const text =
      row.kind === 'extra'
        ? row.extra.text(
            index === this.cursor && this.focus === 'lit',
            index,
            index === this.cursor && this.focus === 'held',
          )
        : this.rowText(row, index)

    return text.split('\n').map((l) => (l ? rowSpot(index, 'row', l, this.pane) : l))
  }

  private rowText(row: PickerRow | { kind: 'all'; count: number }, index: number): string {
    const focused = index === this.cursor && this.focus !== 'off'
    const entry = row.kind === 'palette' ? row.entry : row.kind === 'all' ? undefined : row.lead
    const lit = this.color && focused && this.focus === 'lit' && entry !== undefined
    const { dim, bold } = this.p

    const squares = (e: PaletteEntry) =>
      this.color ? `  ${ansiSquares(swatch(e), lit ? ansiFg(e.foreground) : FG_RESET)}` : ''

    const gutter = !focused
      ? '  '
      : lit
        ? `${ansiFg(entry.cursor)}${MARKS.gutter}${FG_RESET} `
        : this.focus === 'held'
          ? this.color
            ? `${this.p.dim(MARKS.gutter)} `
            : '  '
          : `${MARKS.gutter} `

    const bar = (text: string) =>
      lit ? `${gutter}${ansiBar(entry.selection, entry.foreground)} ${text} ${INK_RESET}` : `${gutter} ${text}`

    const box = (on: boolean) => rowSpot(index, 'box', `${on ? MARKS.on : MARKS.off} `, this.pane)
    const arrow = (open: boolean) => rowSpot(index, 'fold', `${open ? MARKS.opened : MARKS.closed} `, this.pane)

    if (row.kind === 'all') {
      return bar(
        `${box(this.everyone(this.rows).every((e) => this.picked.has(e.name)))}${wording.selectAll(dim(`(${row.count})`))}`,
      )
    }

    if (row.kind === 'top' && this.scope === 'work') {
      const tail = `(${row.count})${row.native ? ` ${row.native}` : ''}`
      const title = `${row.title}${' '.repeat(Math.max(0, this.titlePad - cells(row.title)))}`

      return bar(
        `${box(this.pickedIn(row.name) === row.count)}${bold(title)}${row.lead ? squares(row.lead) : ''}${this.color ? '  ' : ' '}${dim(tail)}`,
      )
    }

    const at = this.rows[this.cursor]

    const heldBy = (inside: boolean, label: string) =>
      this.color && at?.kind === 'palette' && inside ? this.p.accent(bold(label)) : bold(label)

    if (row.kind === 'top') {
      const name = heldBy(at?.kind === 'palette' && at.top === row.name, row.title)
      const native = row.native ? ` ${dim(row.native)}` : ''
      const badge = this.badge?.(row.name) ?? ''

      if (this.about) {
        const card = this.about(row.name, this.under(row.name), this.filter.trim() ? row.count : undefined)

        return [
          ...(index > 0 ? [''] : []),
          bar(`${rowSpot(index, 'fold', `${card.added ? MARKS.on : MARKS.off} `, this.pane)}${name}${native}${badge}`),
          ...card.lines.map((line) => bar(`  ${line}`)),
        ].join('\n')
      }

      return bar(`${arrow(row.expanded)}${name} ${dim(`(${this.pickedIn(row.name)}/${row.count})`)}${native}${badge}`)
    }

    if (row.kind === 'shelf') {
      const inside = at?.kind === 'palette' && at.top === row.top && at.shelf === row.name
      const counts = dim(`(${this.pickedIn(row.top, row.name)}/${row.count})`)
      const native = row.native ? ` ${dim(row.native)}` : ''

      return bar(`${this.lead()}${arrow(row.expanded)}${heldBy(inside, row.title)} ${counts}${native}`)
    }

    const e = row.entry
    const indent = row.shelf === undefined ? this.lead() : `${this.lead()}  `
    const slug = slugOf(e.name)
    const by = this.byline(e)
    const gap = this.color ? ' '.repeat(Math.max(0, this.namePad - indent.length - this.labelWidth(e))) : ''
    const name = `${focused ? bold(slug) : slug}${by ? `  ${dim(by)}` : ''}${gap}`

    return bar(`${indent}${box(this.picked.has(e.name))}${name}${squares(e)}${this.note?.(e) ?? ''}`)
  }
}
