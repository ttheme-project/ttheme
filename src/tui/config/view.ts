import { cells } from '../../core/text.ts'
import * as say from '../../messages/tui/config.ts'
import { clip, fit, spread } from '../ansi.ts'
import { answerSpan, type Bar, barLine, type Hint, toned } from '../bar.ts'
import { keysStrip, overlay, tipsBar } from '../help.ts'
import { hubBar, type HubLook, hubSpan } from '../hub.ts'
import { framed, moreOf, tipEdge, tipOf } from '../parts.ts'
import { LOOKS, MARKS, SPINNER } from '../style.ts'
import { type Tip, zone } from '../zones.ts'
import { type Field, FIND_SECTIONS, NEW_PRESET, PRESET, type Section, SECTIONS, sectionTitle, shown } from './fields.ts'
import type { Line } from './list.ts'
import type { View } from './model.ts'
import { brief, panel } from './panel.ts'
import { CHANGED, configTopics } from './topics.ts'
import { isSpot, type SectionSpot, type SettingSpot } from './types.ts'

export const CONFIG = 'CONFIG'

const WIDE = 94
const RAILED = 100
const ROOMY = 22
const PINNED = 24
const STRIP_LINES = [2, 3]
const MIN_COLS = 40
const MIN_ROWS = 10
const LEFT_MIN = 38
const LEFT_MAX = 46
const VALUE_MOST = 18
const PANEL_MIN = 40
const MIN_ITEMS = 3
const GAP = 2
const RAIL = 16
const RAIL_ROWS = SECTIONS.length + 1
const LIST_MIN = 30
const LIST_MAX = 38

export interface Laid {
  hinted: boolean
}

export interface Drawn {
  text: string
  laid: Laid
}

function more(c: View, step: number, count: number): string {
  return zone({ kind: 'page', step }, c.p.dim(moreOf(step, count)), LOOKS.flat)
}

function labelWidth(fields: readonly Field[]): number {
  return Math.max(0, ...fields.map((field) => cells(field.label)))
}

function steps(field: Field): boolean {
  return field.kind === 'switch' || field.kind === 'choice' || field.kind === 'number'
}

function valueCell(c: View, field: Field, focused: boolean): string {
  const { p, values } = c
  const text = shown(field, values.value(field))
  const locked = values.locked(field)

  if (focused && steps(field) && !locked) {
    return `${p.accent('‹')} ${p.bold(text)} ${p.accent('›')}`
  }

  const look = focused || values.changed(field) ? p.bold(text) : values.standard(field) || locked ? p.dim(text) : text

  return `  ${look}`
}

function note(c: View, field: Field): string {
  return c.values.locked(field) ? c.p.dim(say.fromShell()) : ''
}

function settingRow(c: View, field: Field, at: number, width: number, label: number): string {
  const { p, values } = c
  const focused = at === c.list.focus && c.modal?.kind !== 'help'
  const gutter = focused ? `${p.accent(MARKS.gutter)} ` : values.changed(field) ? `${p.accent(CHANGED)} ` : '  '
  const name = fit(field.label, label)
  const head = `${gutter}${focused ? p.bold(name) : values.locked(field) ? p.dim(name) : name}${' '.repeat(GAP)}`
  const after = note(c, field)
  const room = width - cells(head) - (after ? cells(after) + GAP : 0)
  const value = fit(valueCell(c, field, focused), Math.max(0, room), false)
  const row = fit(`${head}${value}${after ? `  ${after}` : ''}`, width, false)

  return zone({ kind: 'setting', at } satisfies SettingSpot, row, LOOKS.row)
}

function lineOf(c: View, line: Line, width: number, label: number): string {
  if (line.kind === 'section') {
    return fit(`  ${c.p.dim(c.p.bold(sectionTitle(line.section)))}`, width, false)
  }

  return settingRow(c, line.field, line.at, width, label)
}

function counts(c: View): string {
  const n = c.values.count()

  return `${c.list.fields().length}/${c.list.total()}${n > 0 ? `  ${say.toSave(n)}` : ''}`
}

function searchText(c: View): string {
  const typed = c.filter.value

  return typed ? `${typed}_` : c.p.dim(say.filterPlaceholder(c.hint.text()))
}

function heading(c: View, width: number): string {
  const left = ` ${c.p.bold(say.heading())} ${c.p.dim(`(${counts(c)})`)}`

  return spread(left, c.p.dim(c.fileOf(c.focusedField())), width)
}

function railLines(c: View, room: number): string[] {
  const { p } = c
  const here = c.focusedField()?.section
  const listed = new Set(c.list.sections())
  const changed = new Set(c.fields.flatMap((field) => (c.values.changed(field) ? [field.section] : [])))
  const lines: string[] = []
  let inFind = false

  for (const section of SECTIONS) {
    const sub = FIND_SECTIONS.has(section)

    if (sub && !inFind) {
      lines.push(`   ${p.dim(say.findGroup())}`)
    }

    inFind = sub

    const name = say.section(section)
    const lit = section === here
    const text = lit ? p.accent(p.bold(name)) : listed.has(section) ? name : p.dim(name)
    const dot = changed.has(section) ? ` ${p.accent(CHANGED)}` : ''
    const row = `${lit ? p.accent(MARKS.gutter) : ' '}${sub ? '    ' : '  '}${text}${dot}`

    lines.push(zone({ kind: 'section', section } satisfies SectionSpot, fit(row, RAIL - 1, false), LOOKS.row))
  }

  return Array.from({ length: room }, (_, i) => lines[i] ?? '')
}

function side(c: View, field: Field | undefined, width: number, room: number): string[] {
  return field ? panel(c.shownOf(field), width, room, c.entry !== undefined, true) : []
}

function strip(c: View, width: number): string[] {
  if (!c.keyed()) {
    return []
  }

  const topics = configTopics(c.topicsHost)

  return STRIP_LINES.map((lines) => keysStrip(c.p, topics, width, lines)).find((box) => box.length > 0) ?? []
}

function presetHints(c: View, field: Field): Hint[] {
  const value = c.values.value(field)

  const enter: Hint[] = value === NEW_PRESET ? [['enter', 'name']] : c.values.changed(field) ? [['enter', 'apply']] : []

  const save: Hint[] = enter.length === 0 && c.values.dirty() ? [['enter', 'save']] : []

  return [['↑↓', 'move'], ['←→', 'choose'], ...enter, ...save, ...(c.droppable() ? [['bksp', 'delete'] as Hint] : [])]
}

function hints(c: View, field: Field | undefined): Hint[] {
  if (field?.name === PRESET) {
    return presetHints(c, field)
  }

  const locked = !field || c.values.locked(field)
  const typing = !locked && (field.kind === 'text' || field.kind === 'number')
  const save: Hint[] = c.values.dirty() && !typing ? [['enter', 'save']] : []
  const tick: Hint[] = c.filter.value ? [] : [['space', 'tick']]

  if (locked) {
    return [['↑↓', 'move'], ...save]
  }

  const kinds: Record<Field['kind'], Hint[]> = {
    switch: [['←→', 'change']],
    choice: [['←→', 'change']],
    number: [
      ['←→', 'step'],
      ['enter', 'type'],
    ],
    multi: [['←→', 'choice'], ...tick],
    text: [['enter', 'type']],
  }

  return [['↑↓', 'move'], ...kinds[field.kind], ...save]
}

export function footer(c: View): Bar {
  if (c.busy !== undefined) {
    return { badge: CONFIG, lead: `${SPINNER[c.beat % SPINNER.length]} ${c.busy}`, keys: [] }
  }

  const modal = c.modal

  if (modal?.kind === 'help') {
    return modal.help.bar(CONFIG)
  }

  if (modal?.kind === 'keys') {
    return tipsBar(CONFIG)
  }

  if (modal?.kind === 'leave') {
    const n = c.values.count()
    const labels = say.leaveAnswers()

    return {
      badge: `${CONFIG} (LEAVE)`,
      lead: say.leaveLead(n),
      short: say.leaveShort(n),
      answers: { labels, at: modal.at, thumb: c.slides.thumb('answer', answerSpan({ labels, at: modal.at })) },
      keys: [['←→', say.chooseHint()]],
    }
  }

  if (modal?.kind === 'drop') {
    const labels = say.dropAnswers()

    return {
      badge: `${CONFIG} (DELETE)`,
      lead: say.dropLead(modal.name),
      short: say.dropShort(modal.name),
      answers: { labels, at: modal.at, thumb: c.slides.thumb('answer', answerSpan({ labels, at: modal.at })) },
      keys: [['←→', say.chooseHint()]],
    }
  }

  if (c.entry) {
    return {
      badge: `${CONFIG} (TYPE)`,
      keys: [
        ['enter', 'done'],
        ['ctrl+u', 'clear'],
      ],
      right: ['esc', 'cancel'],
    }
  }

  const filter = c.filter.value

  const tail: Hint[] = [
    ...(c.undoable() ? [['ctrl+z', 'undo'] as Hint] : []),
    ...(filter ? [['bksp', 'edit'] as Hint] : []),
    ...(c.hub ? [['tab', 'switch'] as Hint] : []),
    ['?', 'keys'],
  ]

  return {
    badge: filter ? `${CONFIG} (FILTER)` : CONFIG,
    ...(c.notice ? { lead: toned(c.p, c.notice.tone, c.notice.text) } : {}),
    keys: [...hints(c, c.focusedField()), ...tail],
    ...(c.standing ? { standing: c.standing, beat: c.beat } : { right: ['esc', filter ? 'clear' : 'cancel'] as Hint }),
  }
}

function small(c: View, cols: number, rows: number, need: number): string {
  const [needs, leave] = say.tooSmall(need, MIN_COLS, cols, rows)

  return [needs, c.p.dim(leave)].map((line) => clip(line, cols)).join('\n')
}

function sectionLines(c: View, width: number, room: number, only: Section): string[] {
  const label = labelWidth(c.list.fields().filter((field) => field.section === only))
  const { lines, above, below } = c.list.window(Math.max(1, room - 3), only)
  const body = lines.map((line) => lineOf(c, line, width, label))

  while (body.length < room - 3) {
    body.push('')
  }

  return [
    `  ${c.p.dim(say.sectionAbout(only))}`,
    above > 0 ? more(c, -1, above) : '',
    ...body,
    below > 0 ? more(c, 1, below) : '',
  ].map((line) => fit(line, width, false))
}

function listLines(c: View, width: number, room: number): string[] {
  const label = labelWidth(c.fields)
  const { lines, above, below } = c.list.window(Math.max(1, room - 2))
  const typed = c.filter.value.trim()
  const body = lines.map((line) => lineOf(c, line, width, label))

  if (lines.length === 0 && typed) {
    body.push('', c.p.dim(`   ${say.noMatch(typed)}`))
  }

  while (body.length < room - 2) {
    body.push('')
  }

  return [above > 0 ? more(c, -1, above) : '', ...body, below > 0 ? more(c, 1, below) : ''].map((line) =>
    fit(` ${line}`, width + 1, false),
  )
}

function searchBox(c: View, width: number): string[] {
  const [top = '', ...rest] = framed(c.p, width, `${c.p.dim(MARKS.search)} ${searchText(c)}`)

  return [c.modal?.kind === 'keys' ? tipEdge(c.p, width, 'type') : top, ...rest]
}

function hubLook(c: View): HubLook {
  return {
    ...(c.inks ? { inks: c.inks } : {}),
    ...(c.hub ? { thumb: c.slides.thumb('hub', hubSpan(c.hub)) } : {}),
    tips: c.modal?.kind === 'keys',
  }
}

export function tipsOf(c: View): Tip[] {
  const field = c.focusedField()
  const key = field && hints(c, field).find(([one]) => !['↑↓', 'tab', '?'].includes(one))?.[0]

  if (c.modal?.kind !== 'keys' || !key) {
    return []
  }

  const at = c.list.focus

  return [{ match: (target) => isSpot(target) && target.kind === 'setting' && target.at === at, text: tipOf(c.p, key) }]
}

export function drawConfig(c: View, cols: number, rows: number): Drawn {
  if (cols < MIN_COLS || rows < MIN_ROWS) {
    return { text: small(c, cols, rows, MIN_ROWS), laid: { hinted: false } }
  }

  const width = cols - 1
  const wide = cols >= WIDE

  const head =
    rows >= ROOMY
      ? [heading(c, width), ...searchBox(c, width - 1).map((line) => ` ${line}`)]
      : [spread(` ${c.p.dim(MARKS.search)} ${searchText(c)}`, c.p.dim(counts(c)), width)]

  const pinned = rows >= PINNED ? strip(c, width - 1).map((line) => ` ${line}`) : []
  const keys = c.modal?.kind === 'help' ? pinned.map(() => '') : pinned
  const chrome = head.length + keys.length + 1 + (wide ? 0 : 1) + (c.hub ? 1 : 0)

  if (rows < chrome + MIN_ITEMS + 2) {
    return { text: small(c, cols, rows, chrome + MIN_ITEMS + 2), laid: { hinted: false } }
  }

  const room = rows - chrome
  const field = c.focusedField()
  const railed = cols >= RAILED && room >= RAIL_ROWS
  const only = railed && c.filter.value.trim() === '' ? field?.section : undefined

  let body: string[]

  if (railed) {
    const avail = width - RAIL
    const listW = Math.min(LIST_MAX, Math.max(LIST_MIN, avail - PANEL_MIN - 1))
    const rail = railLines(c, room)
    const list = only ? sectionLines(c, listW, room, only) : listLines(c, listW - 1, room)
    const right = side(c, field, avail - listW - 1, room)

    body = list.map((row, i) => `${fit(rail[i] ?? '', RAIL)}${fit(row, listW)} ${right[i] ?? ''}`)
  } else if (wide) {
    const widest = 1 + 2 + labelWidth(c.fields) + GAP + 2 + VALUE_MOST
    const left = Math.min(LEFT_MAX, width - PANEL_MIN - 1, Math.max(LEFT_MIN, widest))
    const list = listLines(c, left - 1, room)
    const right = side(c, field, width - left - 1, room)

    body = list.map((row, i) => `${fit(row, left)} ${right[i] ?? ''}`)
  } else {
    body = [...listLines(c, width, room), field ? ` ${brief(c.shownOf(field), width - 1)}` : '']
  }

  const frame = [
    ...(c.hub ? [fit(hubBar(c.hub, c.color, hubLook(c)), width, false)] : []),
    ...head.map((line) => fit(line, width, false)),
    ...body,
    ...keys,
    ` ${barLine(c.p, footer(c), width - 1)}`,
  ]

  const help = c.modal?.kind === 'help' ? c.modal.help.box(c.p, cols, rows) : undefined
  const lines = help ? overlay(frame, help.lines, cols, rows, frame.length - body.length - keys.length - 1) : frame

  return { text: lines.join('\n'), laid: { hinted: c.hinting() } }
}
