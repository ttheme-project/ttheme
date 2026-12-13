import { BLOCKS, SITES, unsigned } from '../../core/booru.ts'
import { unqualified } from '../../core/names.ts'
import { need } from '../../core/need.ts'
import { cells as columns } from '../../core/text.ts'
import * as say from '../../messages/tui/find-screen.ts'
import { linked } from '../ansi.ts'
import { type Help, overlay } from '../help.ts'
import { cap, capped } from '../keycaps.ts'
import { cut, partsWidth } from '../line.ts'
import { boxEdge, boxed, boxTitle, buttonOf, framed, moreOf, SEP } from '../parts.ts'
import { FG_RESET, LOOKS, MARKS, open, painter, slotFg } from '../style.ts'
import { unzoned, type Zone, zone } from '../zones.ts'
import {
  B,
  badge,
  beat,
  D,
  dims,
  type FindLine,
  findHovers,
  frameBox,
  installMark,
  keyed,
  lineAt,
  lineOf,
  lit,
  type Part,
  PICTURE,
  reference,
  SEARCH_BADGE,
  type Seen,
  siteColor,
  spin,
  WARN,
  width,
  wrapped,
} from './draw.ts'
import { GRID_TOP, gridLayout, HELD, HELD_ID, heldFit, MIN, TILE } from './layout.ts'
import { loader } from './loader.ts'
import { type Foot, foot, noteLine, pictureBusy, stageCount, stageLabel, status, where } from './notes.ts'
import { trial, trialKeys } from './try.ts'
import {
  type AccountAsk,
  type Count,
  type FindSpot,
  type FindView,
  type Frame,
  layerOf,
  type Panel,
  type Placement,
  type Query,
  type Row,
  type Tile,
} from './types.ts'

const NO_PREVIEW = say.noPreview()

const TIP_BEATS = 50

const TIPS = ['space', 'o', 'c', 'a', '1-9', 'ctrl+v']

function tabs(line: FindLine, cols: number, view: Seen): void {
  const strip = [undefined, ...SITES].flatMap((site, i): Part[] => {
    const name = site?.name ?? 'all'
    const label = `${name}${site?.moved ? '*' : ''}`
    const needed = site !== undefined && unsigned(site)
    const current = name === view.site
    const [text, sgr] = current ? badge(view, needed ? `${label} ${MARKS.needed}` : label) : [` ${label} `, D]
    const spot = { kind: 'site', tab: i } as const

    const tab: Part[] = [
      [text, sgr, undefined, spot],
      ...(needed && !current ? [[`${MARKS.needed} `, WARN, undefined, spot] satisfies Part] : []),
    ]

    return i ? [[' ', ''], ...tab] : tab
  })

  const fits = partsWidth(strip) <= cols
  line.run(0, fits ? strip : [badge(view)])
}

function tagRow(line: FindLine, cols: number, view: Seen, accent: string): void {
  if (view.chips.length === 0) {
    return
  }

  const parts: Part[] = [['tags ', D]]
  let used = width('tags ')
  let left = view.chips.length

  for (const [i, chip] of view.chips.entries()) {
    const text = ` ${i + 1} ${chip.name} `

    if (used + width(text) + 1 > cols - 2) {
      break
    }

    parts.push([text, chip.on ? `${open('reverse')}${accent}` : D, undefined, { kind: 'chip', index: i }], [' ', ''])
    used += width(text) + 1
    left--
  }

  if (left > 0) {
    parts.push([`+${left}`, D])
  }

  line.run(0, parts)
}

function shelf(lines: FindLine[], images: Placement[], cols: number, view: Seen, accent: string): void {
  lines[GRID_TOP - 1]?.put(0, '─'.repeat(cols - 1), D)
  const head = lineAt(lines, HELD.top - 1)
  const fit = heldFit(cols)
  const shown = view.held.length > fit ? Math.max(0, fit - 1) : view.held.length

  for (const [i, held] of view.held.slice(0, shown).entries()) {
    const x = i * HELD.pitch
    const sgr = held.up ? B : ''
    head.run(
      x + 1,
      held.page
        ? reference(String(held.id), sgr, held.page, siteColor(held.ansi))
        : [
            ['● ', siteColor(held.ansi)],
            [String(held.id), sgr],
          ],
    )

    if (held.up) {
      for (let r = 0; r < HELD.rows; r++) {
        lines[HELD.top + r]?.put(x, MARKS.gutter, accent)
      }
    }

    if (held.thumb) {
      images.push({
        id: HELD_ID + i,
        path: held.thumb,
        row: HELD.top,
        col: x + 1,
        cols: HELD.cols,
        rows: HELD.rows,
        z: -1,
      })
    }
  }

  if (shown < view.held.length) {
    head.put(shown * HELD.pitch + 1, `+${view.held.length - shown}`, D)
  }
}

function query(line: FindLine, cols: number, view: Seen, accent: string): void {
  if (view.query) {
    const c = line.run(0, [
      ['⌕ ', accent],
      [view.query.text, ''],
      ['█', accent],
    ])

    if (!view.query.text) {
      line.put(c, capped(`${SEP}${say.queryAsk()}${view.tag ? SEP : ''}`) + view.tag, D)
    }

    return
  }

  const c = line.run(0, [
    ['⌕ ', accent, undefined, { kind: 'query' }],
    [view.tag || capped(say.noTagYet()), view.tag ? '' : D, undefined, { kind: 'query' }],
  ])

  const allowed = BLOCKS.filter((block) => !view.block.includes(block))
  const skipped = SITES.filter((site) => !view.enabled.includes(site.name)).map((site) => site.name)

  const state = [
    view.preset,
    ...(view.solo ? [say.stateSolo()] : []),
    view.order,
    ...(view.rating.join('+') === 'safe' ? [] : [view.rating.join('+')]),
    ...(allowed.length > 0 ? [say.stateAllows(allowed.join('+'))] : []),
    ...(view.narrow.size > 0 ? [say.stateMinSize(view.narrow.size)] : []),
    ...(view.narrow.score > 0 ? [say.stateMinScore(view.narrow.score)] : []),
    ...(view.narrow.png ? [say.statePng()] : []),
    ...(view.hide.length + view.hideTags.length > 0
      ? [say.stateHides([...view.hide, ...view.hideTags].join('+'))]
      : []),
    ...(skipped.length > 0 ? [say.stateAllSkips(skipped.join('+'))] : []),
  ]

  line.put(c, `  ${state.join('  ')}`, D)

  if (view.total > 0 || !view.hunt) {
    const counter: Part[] = [[`${view.tiles.length}/${view.checked}`, '']]

    if (view.checked < view.total) {
      counter.push([say.ofTotal(view.total), D])
    }

    line.right(cols, counter)
  }
}

function rail(lines: FindLine[], cols: number, view: Seen, height: number, content: number, accent: string): void {
  if (content <= height) {
    return
  }

  const size = Math.max(1, Math.round((height * height) / content))
  const at = Math.max(0, Math.min(height - size, Math.round((view.scroll * height) / content)))

  for (let r = 0; r < height; r++) {
    const on = r >= at && r < at + size
    lines[GRID_TOP + r]?.put(cols - 1, on ? '┃' : '│', on ? accent : D)
  }
}

function loading(view: Seen, waiting: boolean, shown: Tile[]): Part | undefined {
  if (waiting) {
    return [`${spin(view)} ${stageLabel(view)}${stageCount(view, SEP)}`, D]
  }

  const due = shown.filter((tile) => !tile.missing)
  const ready = due.filter((tile) => tile.thumb).length

  return ready < due.length ? [`${spin(view)} ${say.loadingThumbnails()}${SEP}${ready}/${due.length}`, D] : undefined
}

function gridKeys(line: FindLine, cols: number, used: number, view: Seen): void {
  const hints: [string, string][] = [
    ['space', 'unfold'],
    ['o', 'open'],
    ...(view.chips.length > 0 ? ([['1-9', 'tags']] as [string, string][]) : []),
    ['c', 'cutouts'],
    ['a', 'filters'],
    ['pgup', 'page'],
  ]

  const partsOf = (shown: [string, string][]) =>
    shown.flatMap(([k, l], i): Part[] => [
      ...(i > 0 ? ([['   ', '']] as Part[]) : []),
      [cap(k), B, undefined, keyed(k)],
      [` ${l}`, D, undefined, keyed(k)],
    ])

  while (hints.length > 0 && partsWidth(partsOf(hints)) > cols - used - 3) {
    hints.pop()
  }

  if (hints.length > 0) {
    line.right(cols, partsOf(hints))
  }
}

function grid(
  lines: FindLine[],
  images: Placement[],
  tiles: Zone<FindSpot>[],
  cols: number,
  rows: number,
  view: Seen,
  accent: string,
): boolean {
  const { perRow, rowsVis, height } = gridLayout(cols, rows)
  query(lineAt(lines, 0), cols, view, accent)
  tabs(lineAt(lines, 1), cols, view)
  tagRow(lineAt(lines, 2), cols, view, accent)
  shelf(lines, images, cols, view, accent)
  const inside = lines.map((line, r) => (r >= GRID_TOP && r < GRID_TOP + height ? line : undefined))
  const first = Math.floor(view.scroll / TILE.height)
  const last = Math.floor((view.scroll + height - 1) / TILE.height)
  const shown: Tile[] = []

  for (let t = first; t <= last; t++) {
    const r0 = GRID_TOP + t * TILE.height - view.scroll

    for (let c = 0; c < perRow; c++) {
      const i = t * perRow + c
      const c0 = c * TILE.pitch
      const tile = view.tiles[i]

      if (!tile) {
        continue
      }

      shown.push(tile)
      const seen = Math.max(r0, GRID_TOP)
      const ends = Math.min(r0 + TILE.height, GRID_TOP + height)

      if (ends > seen) {
        tiles.push({
          row: seen,
          col: c0,
          width: TILE.pitch - 1,
          height: ends - seen,
          target: { kind: 'tile', index: i },
          hot: true,
        })
      }

      const on = i === view.focus
      const at = view.pointer

      const over =
        findHovers(view, { kind: 'tile', index: i }) &&
        at !== undefined &&
        at.row >= seen &&
        at.row < ends &&
        at.col >= c0 &&
        at.col < c0 + TILE.pitch - 1

      if (on) {
        frameBox(inside, r0, c0, TILE.height, TILE.pitch - 1, accent)
      } else if (over) {
        frameBox(inside, r0, c0, TILE.height, TILE.pitch - 1, D)
      }

      const top = r0 + 1
      const from = Math.max(top, GRID_TOP)
      const to = Math.min(top + TILE.rows, GRID_TOP + height)

      if (tile.thumb && to > from) {
        images.push({
          id: tile.key,
          path: tile.thumb,
          row: from,
          col: c0 + 1,
          cols: TILE.cols,
          rows: to - from,
          ...(to - from < TILE.rows ? { crop: from - top } : {}),
          z: -1,
        })
      } else if (tile.missing) {
        const middle = top + Math.floor(TILE.rows / 2)

        if (middle >= from && middle < to) {
          inside[middle]?.put(c0 + 1 + Math.floor((TILE.cols - width(NO_PREVIEW)) / 2), NO_PREVIEW, D)
        }
      }

      const row: Part[] = [
        ...installMark(view, tile.key),
        ...(tile.page || view.site !== 'all'
          ? reference(String(tile.id), on || over ? B : '', tile.page || undefined, siteColor(tile.siteAnsi))
          : ([
              ['● ', siteColor(tile.siteAnsi)],
              [String(tile.id), on || over ? B : ''],
            ] as Part[])),
        [' ', ''],
        dims(tile),
      ]

      const room = TILE.cols - (tile.mates.length > 0 ? 1 : 0)
      inside[r0 + 10]?.run(
        c0 + 1,
        partsWidth(row) > room
          ? row.map(([text, sgr, link, spot]): Part => [text.replace(/^(\S) $/, '$1'), sgr, link, spot])
          : row,
      )

      if (tile.mates.length > 0) {
        inside[r0 + 10]?.put(c0 + TILE.cols, '≈', accent)
      }

      inside[r0 + 11]?.put(c0 + 1, tile.artist ? unqualified(tile.artist, true).slice(0, TILE.cols - 8) : '—', D)
      const marks: Part[] = []

      if (tile.score > 0) {
        marks.push([`★${tile.score}`, D])
      }

      if (tile.variants > 1) {
        marks.push([` ×${tile.variants}`, accent])
      }

      if (marks.length > 0) {
        inside[r0 + 11]?.right(c0 + TILE.cols + 1, marks)
      }
    }
  }

  const filled = Math.ceil(view.tiles.length / perRow) * TILE.height
  rail(lines, cols, view, height, filled, accent)
  const below = Math.max(GRID_TOP, GRID_TOP + filled - view.scroll)
  const room = GRID_TOP + height - below
  const waiting = view.hunt !== undefined && room >= 2

  if (waiting) {
    loader(inside, below, room, cols - 1, view)
  }

  const quiet = view.hunt !== undefined && view.tiles.length === 0
  const stage = loading(view, waiting, shown)
  const used = noteLine(lines, rows, cols, status(view, stage))
  const above = view.top * perRow
  const more = view.tiles.length - (view.top + rowsVis) * perRow
  const scroll = [...(above > 0 ? [moreOf(-1, above)] : []), ...(more > 0 ? [moreOf(1, more)] : [])].join('   ')

  if (scroll && used + width(scroll) <= cols) {
    lines[rows - 2]?.put(used, scroll, D)
  }

  if (view.keyed && !quiet && !view.query) {
    gridKeys(lineAt(lines, rows - 2), cols, used + width(scroll), view)
  }

  if (!view.hunt && view.tiles.length === 0 && !view.notice && view.tag) {
    lines[GRID_TOP + 1]?.put(
      0,
      view.preset === 'cutouts'
        ? say.noCutouts(view.tag, where(view), cap('tab'), view.nextSite)
        : say.noPosts(view.tag, where(view), cap('tab'), view.nextSite),
      D,
    )
  }

  const closing = layerOf(view).on === 'closing'
  const tip = need(TIPS[Math.floor(beat(view) / TIP_BEATS) % TIPS.length], 'a tip')

  const tipParts: Part[] = [
    [say.tipLead(), D],
    [cap(tip), B],
    [` ${say.tip(tip)}`, D],
  ]

  if (view.query && !closing) {
    foot(lineAt(lines, rows - 1), cols, {
      badge: `${PICTURE} (TAG)`,
      keys: [
        ...(view.query.suggest ? ([['↑↓', 'pick']] as [string, string][]) : []),
        ['enter', 'search'],
        ['ctrl+v', 'paste'],
      ],
      right: ['esc', 'back'],
    })

    return waiting
  }

  foot(lineAt(lines, rows - 1), cols, {
    badge: SEARCH_BADGE,
    ...(quiet && !closing ? { lead: tipParts } : {}),
    keys:
      closing || quiet
        ? []
        : [
            ['←↑↓→', 'move'],
            ['enter', 'try on'],
            ['tab', 'site'],
            ['ctrl+v', 'paste'],
            ['s', 'settings'],
            ['/', 'search'],
            ['?', 'keys'],
          ],
    right: closing ? undefined : ['esc', 'back'],
  })

  return waiting
}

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

function panel(lines: FindLine[], cols: number, rows: number, view: Seen, shown: Panel, accent: string): void {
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

function accountDialog(ask: AccountAsk, cols: number): string[] {
  const p = painter(true)
  const w = Math.min(62, cols - 4)
  const row = (content: string) => boxed(p, content, w)
  const room = w - 6
  const ink = slotFg(ask.siteAnsi)
  const shown = cut(ask.link.replace(/^https?:\/\//, ''), room - 2)

  const link = zone(
    { kind: 'link', url: ask.link } satisfies FindSpot,
    `${ink}${MARKS.link} ${linked(shown, ask.link)}${FG_RESET}`,
    LOOKS.bold,
  )

  const told = ask.note
    ? p.warn(cut(ask.note, room))
    : ask.read
      ? p.dim(`→ ${ask.read}`)
      : ask.typed.trim()
        ? p.warn(ask.unread)
        : ''

  const typing = ask.focus === 'field'
  const empty = typing ? '_' : p.dim(ask.field)
  const box = framed(p, w - 6, ask.typed ? `${ask.typed}${typing ? '_' : ''}` : empty, typing)
  const field = box.map((line) => zone({ kind: 'account', act: 'field' } satisfies FindSpot, line, LOOKS.soft))
  const saveState = ask.read ? (ask.focus === 'save' ? 'focus' : 'idle') : 'off'
  const saveChip = buttonOf(p, 'Save', saveState)
  const save = ask.read ? zone({ kind: 'account', act: 'save' } satisfies FindSpot, saveChip, LOOKS.flat) : saveChip

  return [
    boxTitle(w, ` ${ask.title} `, p.dim, p.bold),
    row(''),
    ...wrapped(ask.about, room).map((line) => row(`  ${line}`)),
    row(''),
    row(`  ${link}`),
    row(''),
    row(`  ${ask.field}`),
    ...field.map((line) => row(`  ${line}`)),
    row(`  ${told}`),
    row(''),
    row(`${' '.repeat(Math.max(0, Math.floor((w - 2 - columns(save)) / 2)))}${save}`),
    row(''),
    p.dim(boxEdge(w, 'bottom')),
  ]
}

function helpOver(lines: FindLine[], cols: number, rows: number, help: Help) {
  const { badge, keys, right } = help.bar(PICTURE)
  foot(lineAt(lines, rows - 1), cols, { badge, keys, ...(right ? { right } : {}) })
  const box = help.box(painter(true), cols, rows - 1)

  return {
    lines: overlay(
      lines.map((l) => l.render()),
      box.lines,
      cols,
      rows,
      1,
    ),
    top: box.top,
  }
}

function suggestions(lines: FindLine[], { list, pick }: NonNullable<Query['suggest']>, accent: string): void {
  const sayOf = (item: (typeof list)[number]) => (item.count > 0 ? String(item.count) : (item.palette ?? '0'))
  const said = list.map(sayOf)
  const wide = Math.max(...list.map((item) => width(item.value)))
  const note = Math.max(7, ...said.map(width))
  list.forEach((item, i) => {
    const on = i === pick
    const line = lines[1 + i]
    line?.run(0, [
      [on ? '▸ ' : '  ', accent, undefined, { kind: 'suggest', index: i }],
      [item.value, on ? B + accent : '', undefined, { kind: 'suggest', index: i }],
    ])
    line?.right(2 + wide + 2 + note, [[sayOf(item), D]])
  })
}

function zonesOf(lines: FindLine[], under: Zone[] = []): Zone[] {
  return [...under, ...lines.flatMap((line, row) => line.zones(row))]
}

export function renderFind(told: FindView, cols: number, rows: number): Frame {
  const lines = Array.from({ length: rows }, () => lineOf(cols))
  const images: Placement[] = []
  const tiles: Zone<FindSpot>[] = []
  const accent = open('accent')
  const view: Seen = { ...told, reads: { beat: false } }

  if (cols < MIN.cols || rows < MIN.rows) {
    lines[0]?.put(0, 'ttheme find', B + accent)
    lines[1]?.put(0, say.tooSmall(MIN.cols, MIN.rows, cols, rows))
    lines[2]?.put(0, capped('esc back'), D, undefined, { kind: 'key', key: 'esc' })

    return { lines: lines.map((l) => l.render()), images, zones: zonesOf(lines), loader: false, tick: false }
  }

  const layer = layerOf(view)
  let waiting = false

  if (view.mode.on === 'grid') {
    waiting = grid(lines, images, tiles, cols, rows, view, accent)
  } else {
    trial(lines, images, cols, rows, view, accent)
    const tile = view.tiles[view.focus]
    waiting = tile !== undefined && pictureBusy(view, tile.key)
  }

  if (layer.on === 'query' && layer.query.suggest) {
    for (let r = 1; r < rows - 1; r++) {
      lines[r] = lineOf(cols)
    }

    suggestions(lines, layer.query.suggest, accent)

    return { lines: lines.map((l) => l.render()), images: [], zones: zonesOf(lines), loader: false, tick: false }
  }

  if (layer.on === 'account') {
    const dialog = accountDialog(layer.account, cols)
    const w = Math.max(...dialog.map((line) => columns(unzoned(line))))
    const x = Math.floor((cols - w) / 2)
    const y = Math.max(0, Math.min(Math.max(1, Math.floor((rows - dialog.length) / 2)), rows - 1 - dialog.length))
    lines[rows - 2] = lineOf(cols)
    lines[rows - 1] = lineOf(cols)
    foot(lineAt(lines, rows - 1), cols, {
      badge: `${PICTURE} (ACCOUNT)`,
      keys: [
        ['↑↓', 'move'],
        ['enter', 'save'],
        ['ctrl+v', 'paste'],
        ['ctrl+o', 'profile'],
      ],
      right: ['esc', 'close'],
    })

    return {
      lines: overlay(
        lines.map((l) => l.render()),
        dialog,
        cols,
        rows,
        1,
      ),
      images: images.filter(
        (image) =>
          image.col + image.cols <= x ||
          image.col >= x + w ||
          image.row + image.rows <= y ||
          image.row >= y + dialog.length,
      ),
      zones: [],
      loader: waiting,
      tick: view.reads.beat,
    }
  }

  if (layer.on === 'help' || layer.on === 'panel') {
    const keep = view.mode.on === 'grid' ? [] : images

    for (let r = 0; r < rows; r++) {
      lines[r] = lineOf(cols)
    }

    if (layer.on === 'help') {
      const drawn = helpOver(lines, cols, rows, layer.help)

      return {
        lines: drawn.lines,
        images: keep,
        zones: zonesOf(lines),
        loader: false,
        tick: false,
        helpTop: drawn.top,
      }
    }

    panel(lines, cols, rows, view, layer.panel, accent)

    return { lines: lines.map((l) => l.render()), images: keep, zones: zonesOf(lines), loader: false, tick: false }
  }

  const drawn = lines.map((l) => l.render())

  return {
    lines: view.keyed && layer.on === 'try' ? trialKeys(drawn, cols, rows, view) : drawn,
    images,
    zones: zonesOf(lines, tiles),
    loader: waiting,
    tick: view.reads.beat,
  }
}
