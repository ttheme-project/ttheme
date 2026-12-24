import { aboutIn, aboutOf, leadOf, type Shelves, shelvesOf, wordsOf, type Work, worksFor } from '../core/commons.ts'
import type { PaletteEntry } from '../core/manifest.ts'
import { need } from '../core/need.ts'
import { containsText } from '../core/text.ts'
import { OFFICIAL, publisherOf, slugOf } from '../core/theme.ts'
import { type Look, LOOKS } from './style.ts'
import { zone } from './zones.ts'

export type PickerRow =
  | { kind: 'palette'; entry: PaletteEntry; top: string; shelf?: string }
  | {
      kind: 'top'
      name: string
      title: string
      native?: string
      lead?: PaletteEntry
      expanded: boolean
      count: number
      originals?: true
    }
  | {
      kind: 'shelf'
      top: string
      name: string
      title: string
      native?: string
      lead: PaletteEntry
      expanded: boolean
      count: number
    }

export interface Extra {
  key: string
  idle?: boolean
  text(focused: boolean, at: number, held: boolean): string
}

export type Row<X extends Extra = Extra> =
  PickerRow | { kind: 'all'; count: number } | { kind: 'rule' } | { kind: 'extra'; extra: X }

export type PickerScope = 'palette' | 'work'

export type PickerLayout = 'world' | 'marketplaces'

export type PickerMode = 'tree' | 'cards' | 'inside'

export type PickerFocus = 'lit' | 'held' | 'off'

export interface Seat {
  top: string
  shelf?: string
  original?: true
}

export function seatsOf(entry: PaletteEntry, index: Shelves, layout: PickerLayout): Seat[] {
  const about = aboutIn(index, entry.subject)
  const publisher = publisherOf(entry.name)

  if (!about) {
    return [{ top: publisher, original: true }]
  }

  const homes = [...new Set(worksFor(about))]

  return layout === 'world' ? homes.map((top) => ({ top })) : homes.map((shelf) => ({ top: publisher, shelf }))
}

export function shelfKey(top: string, shelf: string): string {
  return `${top}/${shelf}`
}

function cmp(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

function byNameIn(index: Shelves): (a: string, b: string) => number {
  const name = (id: string) => (index.byId.get(id)?.name ?? id).toLowerCase()

  return (a, b) => cmp(name(a), name(b)) || cmp(a, b)
}

export function byWorkName(works: readonly Work[]): (a: string, b: string) => number {
  return byNameIn(shelvesOf(works))
}

function byPublisher(a: string, b: string): number {
  return Number(b === OFFICIAL) - Number(a === OFFICIAL) || cmp(a, b)
}

export function rowKey(row: Row | undefined): string {
  if (row?.kind === 'palette') {
    return `palette ${row.top} ${row.shelf ?? ''} ${row.entry.name}`
  }

  if (row?.kind === 'top') {
    return `top ${row.name}`
  }

  if (row?.kind === 'shelf') {
    return `shelf ${shelfKey(row.top, row.name)}`
  }

  if (row?.kind === 'extra') {
    return `extra ${row.extra.key}`
  }

  return row?.kind ?? ''
}

export function rowLabel(row: Row): string {
  switch (row.kind) {
    case 'palette':
      return slugOf(row.entry.name)
    case 'top':
      return row.name
    case 'shelf':
      return row.title
    case 'extra':
      return row.extra.key
    default:
      return row.kind
  }
}

export function passed(row: Row | undefined): boolean {
  return row?.kind === 'rule'
}

export function idled(row: Row | undefined): boolean {
  return row?.kind === 'extra' && row.extra.idle === true
}

export function matchesIn(entry: PaletteEntry, index: Shelves, search: string): boolean {
  return containsText([entry.name, ...wordsOf(aboutIn(index, entry.subject))], search)
}

export function matchesPalette(entry: PaletteEntry, works: readonly Work[], search: string): boolean {
  return containsText([entry.name, ...wordsOf(aboutOf(works, entry.subject))], search)
}

function leadIn(members: readonly PaletteEntry[], work: Work | undefined): PaletteEntry | undefined {
  const subject = work ? leadOf(work) : undefined

  return members.find((m) => subject !== undefined && m.subject === subject) ?? members[0]
}

function indexOf(works: readonly Work[] | Shelves): Shelves {
  return 'byId' in works ? works : shelvesOf(works)
}

export function distinct(entries: readonly PaletteEntry[]): PaletteEntry[] {
  return [...new Map(entries.map((e) => [e.name, e])).values()]
}

export function pickerRows(
  entries: PaletteEntry[],
  works: readonly Work[] | Shelves,
  expanded: ReadonlySet<string>,
  filter: string,
  layout: PickerLayout = 'world',
  tops: readonly string[] = [],
  mode: PickerMode = 'tree',
): PickerRow[] {
  const index = indexOf(works)
  const q = filter.trim()
  const hit = new Set(q ? entries.filter((e) => matchesIn(e, index, q)) : entries)
  const rows: PickerRow[] = []

  const groups = Map.groupBy(
    entries.flatMap((entry) => seatsOf(entry, index, layout).map((seat) => ({ entry, ...seat }))),
    (seated) => seated.top,
  )

  const originals = new Set(
    layout === 'world' ? [...groups.keys()].filter((top) => groups.get(top)?.some((s) => s.original)) : [],
  )

  const order =
    layout === 'world'
      ? [
          ...[...groups.keys()].filter((top) => !originals.has(top)).sort(byNameIn(index)),
          ...[...originals].sort(byPublisher),
        ]
      : [...new Set([...tops, ...groups.keys()])]

  for (const top of order) {
    const seated = groups.get(top)

    if (!seated) {
      if (q === '' || containsText([top], q)) {
        rows.push({ kind: 'top', name: top, title: top, expanded: expanded.has(top), count: 0 })
      }

      continue
    }

    const members = distinct(seated.map((s) => s.entry))
    const matching = members.filter((m) => hit.has(m))

    if (q && matching.length === 0) {
      continue
    }

    const open = mode === 'inside' || (mode === 'tree' && (q.length > 0 || expanded.has(top)))
    const work = layout === 'world' && !originals.has(top) ? index.byId.get(top) : undefined
    const lead = leadIn(members, work)

    if (mode !== 'inside') {
      rows.push({
        kind: 'top',
        name: top,
        title: work?.name ?? top,
        ...(work?.native ? { native: work.native } : {}),
        ...(lead ? { lead } : {}),
        expanded: open,
        count: matching.length,
        ...(originals.has(top) ? { originals: true as const } : {}),
      })
    }

    if (!open) {
      continue
    }

    const shown = seated.filter((s) => hit.has(s.entry))

    const shelved = Map.groupBy(
      shown.flatMap((s) => (s.shelf === undefined ? [] : [{ shelf: s.shelf, entry: s.entry }])),
      (s) => s.shelf,
    )

    for (const name of [...shelved.keys()].sort(byNameIn(index))) {
      const inside = distinct((shelved.get(name) ?? []).map((s) => s.entry))
      const shelf = index.byId.get(name)
      const unfolded = q.length > 0 || expanded.has(shelfKey(top, name))

      rows.push({
        kind: 'shelf',
        top,
        name,
        title: shelf?.name ?? name,
        ...(shelf?.native ? { native: shelf.native } : {}),
        lead: need(leadIn(inside, shelf), 'the lead palette of a shelf'),
        expanded: unfolded,
        count: inside.length,
      })

      if (unfolded) {
        rows.push(...inside.map((entry): PickerRow => ({ kind: 'palette', entry, top, shelf: name })))
      }
    }

    rows.push(
      ...shown.filter((s) => s.shelf === undefined).map((s): PickerRow => ({ kind: 'palette', entry: s.entry, top })),
    )
  }

  return rows
}

export function workRows(entries: PaletteEntry[], works: readonly Work[] | Shelves, filter: string): PickerRow[] {
  const index = indexOf(works)
  const q = filter.trim()

  const hit = new Set(
    entries
      .filter((e) => q === '' || matchesIn(e, index, q))
      .flatMap((e) => seatsOf(e, index, 'world').map((seat) => seat.top)),
  )

  return pickerRows(entries, index, new Set(), '').filter((r) => r.kind === 'top' && hit.has(r.name))
}

export function stepRow(at: number, delta: number, count: number, rule: (i: number) => boolean, wrap = true): number {
  const last = count - 1

  if (last < 0) {
    return at
  }

  let next: number

  if (!Number.isFinite(delta)) {
    next = delta > 0 ? last : 0
  } else if (delta > 0) {
    next = at >= last ? (wrap ? 0 : last) : Math.min(last, at + delta)
  } else {
    next = at <= 0 ? (wrap ? last : 0) : Math.max(0, at + delta)
  }

  if (!rule(next)) {
    return next
  }

  const step = Math.sign(delta)
  const over = next + step

  if (over >= 0 && over <= last) {
    return over
  }

  return wrap && Math.abs(delta) === 1 ? (over < 0 ? last : 0) : next - step
}

export function ruled<X extends Extra>(rows: Row<X>[]): Row<X>[] {
  const at = rows.findIndex((r) => r.kind === 'top' && r.originals)

  return at > 0 && rows.slice(0, at).some((r) => r.kind === 'top') ? rows.toSpliced(at, 0, { kind: 'rule' }) : rows
}

export function firstPalette(rows: PickerRow[]): number {
  const index = rows.findIndex((r) => r.kind === 'palette')

  return index === -1 ? 0 : index
}

export type PromptFx = 'typewriter' | 'decode' | 'glitch'

export function promptFx(value: string | undefined): PromptFx {
  return value === 'decode' || value === 'glitch' ? value : 'typewriter'
}

export interface RowSpot {
  kind: 'row'
  at: number
  part: 'row' | 'box' | 'fold'
  pane?: string
}

export function rowSpot(
  at: number,
  part: RowSpot['part'],
  text: string,
  pane?: string,
  look: Look | false = part === 'row' ? LOOKS.row : LOOKS.mark,
): string {
  return zone({ kind: 'row', at, part, ...(pane ? { pane } : {}) } satisfies RowSpot, text, look || undefined)
}
