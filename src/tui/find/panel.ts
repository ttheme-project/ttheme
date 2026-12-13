import { SITES } from '../../core/booru-sites.ts'
import { need } from '../../core/need.ts'
import * as say from '../../messages/tui/find-screen.ts'
import { SEP } from '../parts.ts'
import { MARKS, open } from '../style.ts'
import { B, D, type FindLine, lineAt, lit, PICTURE, type Seen, width, wrapped } from './draw.ts'
import { type Foot, foot } from './notes.ts'
import type { Count, Panel, Row } from './types.ts'

export const DIGITS = 6
const TEXT_ROOM = 24

export function pageOf(settings: readonly Row[], advanced: boolean): number[] {
  return [...settings.flatMap((row, i) => (Boolean(row.advanced) === advanced ? [i] : [])), settings.length]
}

function lowered(label: string): string {
  return label.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())
}

function pageAbout(settings: readonly Row[], advanced: boolean): string {
  const names = settings.flatMap((row) => (Boolean(row.advanced) === advanced ? [] : [lowered(row.label)]))

  return say.pageAbout(advanced, names.join(', '))
}

export function stepped(choices: readonly string[], value: string, step: 1 | -1): string {
  const at = choices.indexOf(value)

  if (at !== -1) {
    return need(choices[(at + step + choices.length) % choices.length], 'a choice')
  }

  const n = Number(value) || 0
  const next = step > 0 ? choices.find((c) => (Number(c) || 0) > n) : choices.findLast((c) => (Number(c) || 0) < n)

  return next ?? need(choices[step > 0 ? 0 : choices.length - 1], 'a choice')
}

interface Chip {
  text: string
  sgr: string
  choice?: string
}

function ordered(row: Row): string[] {
  if (row.entry !== 'number' || row.choices.includes(row.value)) {
    return row.choices
  }

  const at = row.choices.findIndex((choice) => (Number(choice) || 0) > Number(row.value))

  return at === -1 ? [...row.choices, row.value] : row.choices.toSpliced(at, 0, row.value)
}

function chips(row: Row, focused: boolean, typing: string | undefined, ansi: number): Chip[] {
  const glow = lit(ansi)
  const typed = focused && typing !== undefined

  if (row.entry === 'text') {
    const text = typed ? `${typing}█` : row.value || 'none'

    return [{ text: ` ${text} `, sgr: typed || (focused && row.value) ? glow : row.value ? '' : D }]
  }

  const on = typed ? [] : row.value.split(' ')

  const out = (typed ? row.choices : ordered(row)).map((choice, k): Chip => {
    const shown = on.includes(choice)
    const under = row.multi && focused && k === row.cursor ? open('under') : ''

    return {
      text: row.multi ? ` ${shown ? '[x]' : '[ ]'} ${choice} ` : ` ${choice} `,
      sgr: shown ? (focused ? `${under}${glow}` : '') : under ? `${under}${D}` : D,
      choice,
    }
  })

  return typed ? [...out, { text: ` ${typing}█ `, sgr: glow }] : out
}

function widest(row: Row): Chip[] {
  if (row.entry === 'text') {
    return [{ text: ' '.repeat(TEXT_ROOM), sgr: '' }]
  }

  const all = row.choices.map((choice) => ({ text: row.multi ? ` [x] ${choice} ` : ` ${choice} `, sgr: '' }))

  return row.entry === 'number' ? [...all, { text: ` ${'0'.repeat(DIGITS)}█ `, sgr: '' }] : all
}

function span(list: Chip[]): number {
  return list.reduce((n, chip) => n + width(chip.text) + 1, 0) - 1
}

function pack(list: Chip[], room: number): Chip[][] {
  const packed: Chip[][] = [[]]
  let used = 0

  for (const chip of list) {
    const shown =
      width(chip.text) > room
        ? {
            ...chip,
            text: ` …${Array.from(chip.text)
              .slice(-(room - 2))
              .join('')}`,
          }
        : chip

    if (used > 0 && used + width(shown.text) > room) {
      packed.push([])
      used = 0
    }

    packed[packed.length - 1]?.push(shown)
    used += width(shown.text) + 1
  }

  return packed
}

function standard(row: Row): string {
  if (row.multi && row.choices.every((choice) => row.default.split(' ').includes(choice))) {
    return say.defaultAll()
  }

  return say.defaultValue(row.default && row.default !== row.multi?.none ? row.default : 'none')
}

function tally(view: Seen, counts: readonly Count[] | undefined): string {
  if (!view.tag) {
    return ''
  }

  if (!counts) {
    return say.counting(view.tag)
  }

  const each = counts.map(({ site, count }) =>
    say.siteCount(site, count === undefined ? say.noCount() : count.toLocaleString('en-US')),
  )

  return say.counts(view.tag, each.join(SEP))
}

function panelKeys(shown: Panel, row: Row | undefined): Foot {
  const page = shown.advanced ? 'basic' : 'advanced'

  if (!row) {
    return {
      keys: [
        ['↑↓', 'setting'],
        ['enter', page],
        ['s', 'save'],
      ],
      right: ['esc', 'cancel'],
    }
  }

  if (shown.typing !== undefined) {
    return {
      keys: [
        ['bksp', 'erase'],
        ['enter', 'done'],
      ],
      right: ['esc', 'cancel'],
    }
  }

  if (row.entry) {
    return {
      keys: [
        ['↑↓', 'setting'],
        ...(row.entry === 'number' ? ([['←→', 'step']] as [string, string][]) : []),
        ['a', page],
        ['enter', 'type'],
        ['s', 'save'],
      ],
      right: ['esc', 'cancel'],
    }
  }

  return {
    keys: [
      ['↑↓', 'move'],
      ['←→', 'change'],
      ['a', page],
      ...(row.multi ? ([['space', 'toggle']] as [string, string][]) : []),
      ['enter', 'save'],
    ],
    right: ['esc', 'cancel'],
  }
}

export function panel(lines: FindLine[], cols: number, rows: number, view: Seen, shown: Panel, accent: string): void {
  const { at } = shown
  const link = view.settings.length
  const label = Math.max(...view.settings.map((row) => width(row.label)))
  const lead = 6 + label
  const said = Math.max(...view.settings.map((row) => width(standard(row))))
  const wanted = lead + Math.max(...view.settings.map((row) => span(widest(row)))) + said + 5
  const w = Math.min(cols - 2, Math.max(48, wanted))
  const room = w - lead - said - 5
  const text = w - 7

  const pages = [false, true].map((advanced) => ({
    advanced,
    rows: pageOf(view.settings, advanced).slice(0, -1),
  }))

  const held = view.settings.map((row) => pack(widest(row), room).length)

  const body = Math.max(
    ...pages.map((page) => page.rows.reduce((n, i) => n + need(held[i], 'the height of a setting'), 0)),
  )

  const aboutRoom = Math.max(
    ...pages.map((page) => wrapped(pageAbout(view.settings, page.advanced), text).length),
    ...view.settings.map((row) => wrapped(row.about, text).length),
  )

  const worst = `${view.tag}: ${SITES.map((site) => say.siteCount(site.name, '0,000,000')).join(SEP)}`

  const countRoom = view.tag
    ? Math.max(wrapped(worst, text).length, wrapped(tally(view, shown.counts), text).length)
    : 0

  const h = body + aboutRoom + countRoom + 8
  const x = Math.floor((cols - w) / 2)
  const y = Math.max(1, Math.floor((rows - 1 - h) / 2))
  const glow = lit(view.siteAnsi)
  lines[y]?.put(x, `╭─ Settings ${'─'.repeat(Math.max(0, w - 13))}╮`)

  for (let r = y + 1; r < y + h - 1; r++) {
    lines[r]?.put(x, `│${' '.repeat(w - 2)}│`)
  }

  let r = y + 2

  for (const i of pageOf(view.settings, shown.advanced).slice(0, -1)) {
    const row = need(view.settings[i], 'a setting row')
    const focused = i === at

    if (focused) {
      lines[r]?.put(x + 2, MARKS.focus, accent)
    } else {
      lines[r]?.put(x + 2, ' ', '', undefined, { kind: 'setting', index: i })
    }

    lines[r]?.mark(x + 2, lead - 3, { kind: 'setting', index: i })
    lines[r]?.put(x + 4, row.label, focused ? B : '')

    if (row.value !== row.default) {
      lines[r]?.right(x + w - 3, [[standard(row), D]])
    }

    pack(chips(row, focused, shown.typing, view.siteAnsi), room).forEach((chipLine, k) => {
      let col = x + lead

      for (const chip of chipLine) {
        col =
          (lines[r + k]?.put(col, chip.text, chip.sgr, undefined, {
            kind: 'choice',
            index: i,
            choice: chip.choice,
          }) ?? col) + 1
      }
    })
    r += need(held[i], 'the height of a setting')
  }

  const other = pages.find((page) => page.advanced !== shown.advanced)?.rows ?? []
  const linkLine = lines[y + 3 + body]

  if (linkLine) {
    if (at === link) {
      linkLine.put(x + 2, MARKS.focus, accent)
    }

    const end = linkLine.put(x + 3, shown.advanced ? ' ‹ Basic ' : ' Advanced › ', at === link ? glow : B, undefined, {
      kind: 'setting',
      index: link,
    })

    if (other.some((i) => view.settings[i]?.value !== view.settings[i]?.default)) {
      linkLine.put(end + 1, '•', D)
    }
  }

  lines[y + 5 + body]?.put(x + 2, '─'.repeat(w - 4), D)
  wrapped(view.settings[at]?.about ?? pageAbout(view.settings, shown.advanced), text).forEach((line, k) => {
    lines[y + 6 + body + k]?.put(x + 4, line)
  })
  wrapped(tally(view, shown.counts), text).forEach((line, k) => {
    lines[y + 6 + body + aboutRoom + k]?.put(x + 4, line, D)
  })
  lines[y + h - 1]?.put(x, `╰${'─'.repeat(w - 2)}╯`)
  const { keys, right } = panelKeys(shown, view.settings[at])
  foot(lineAt(lines, rows - 1), cols, { badge: `${PICTURE} (SETTINGS)`, keys, right })
}
