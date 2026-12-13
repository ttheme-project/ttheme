import {
  joints,
  type Layout,
  layoutOf,
  lights,
  paneLines,
  type Tile,
  tabNames,
  usesSlot,
  VERSIONS,
  validSpot,
} from '../../core/builder-layout.ts'
import type { Hex } from '../../core/color.ts'
import { isLight } from '../../core/contrast.ts'
import { need } from '../../core/need.ts'
import type { Colors } from '../../core/seeds.ts'
import { BASE, colorsOf, PAIRS, slotLabel } from '../../core/slots.ts'
import { cells } from '../../core/text.ts'
import {
  actionsTitle,
  applyButton,
  baseTitle,
  changedCount,
  changedFilter,
  contrastMissed,
  contrastOk,
  earlierLabel,
  exportButton,
  menuItems,
  menuTitle,
  noVersionsYet,
  originalLabel,
  pictureButton,
  placeGround,
  placesKeys,
  placesTitle,
  placeText,
  resetButton,
  sidebarTitle,
  unsavedLabel,
  versionsKeys,
  versionsTitle,
} from '../../messages/tui/builder.ts'
import { fit, spread } from '../ansi.ts'
import { keysBox } from '../help.ts'
import { cap, capped } from '../keycaps.ts'
import { boxEdge, boxed, keyAfter, pillOf, SEP } from '../parts.ts'
import { BG_RESET, INK_RESET, LOOKS, MARKS, open, type Paint, painter, surfaceOf } from '../style.ts'
import { cover, keyZone } from '../zones.ts'
import { type Box, type Drawn, LIGHTS, type Mock } from './art.ts'
import type { Area } from './backdrop.ts'
import {
  ansiLabels,
  baseRow,
  boxWidth,
  type Cellrow,
  crop,
  drawn,
  gutterOf,
  overlay,
  type Piece,
  pairRow,
  widthOf,
} from './cells.ts'
import type { Editing, Modal } from './model.ts'
import { type EditorSpot, gateBox, gateMisses, roleSgr, spot } from './paint.ts'
import { PICKER_COL, picker } from './picker.ts'
import { editorBoxTopics } from './topics.ts'

const POPOVER = 37
const GATE_LEAST = 5

function actionsRow(e: Editing, p: Paint, width: number): string {
  const pictures = e.options.find || e.pictures > 0

  const button = (key: string, label: string, on: boolean, keyed: boolean) => {
    const shown = on ? pillOf(p, label) : p.dim(label)

    return keyZone(key, keyed ? keyAfter(p, shown, key) : shown)
  }

  const row = (keyed: boolean) =>
    [
      button('s', applyButton(), true, keyed),
      e.resettable() ? button('R', resetButton(), false, keyed) : '',
      pictures
        ? button('b', pictureButton(MARKS.pictures, e.pictures), e.pic && (e.pictures > 0 || !!e.options.find), keyed)
        : '',
      e.options.exports
        ? button('x', exportButton(), e.modal?.kind === 'menu' && e.modal.menu === 'export', keyed)
        : '',
    ]
      .filter(Boolean)
      .join('  ')

  const keyed = ` ${row(true)}`

  return cells(keyed) <= width ? keyed : ` ${row(false)}`
}

function sidebar(e: Editing, p: Paint, c: Colors, side: number, height: number) {
  const failing = gateMisses(e)
  const dot = e.changedOnly ? p.warn(MARKS.on) : ' '
  const gate = failing === 0 ? p.ok(contrastOk(MARKS.ok)) : p.bold(contrastMissed(MARKS.miss, failing))

  const head = ` ${p.bold(sidebarTitle())}  ${gate}`
  const toggle = `${e.changedOnly ? p.bold(changedFilter()) : p.dim(changedFilter())}${dot}`
  const keyed = keyZone('m', `${keyAfter(p, toggle, 'm')} `)
  const tabs = spread(head, cells(head) + cells(keyed) + 1 <= side ? keyed : keyZone('m', `${toggle} `), side)

  const body = height - 1
  const missed = e.misses()
  const width = boxWidth(side)
  const rows: string[] = []
  let anchor: number | undefined
  const bases = [...BASE.keys()].filter((slot) => e.visible(slot))

  if (bases.length > 0) {
    rows.push(p.dim(boxEdge(width, 'top', [[2, baseTitle()]])))

    for (const slot of bases) {
      if (slot === e.slot()) {
        anchor = rows.length
      }

      rows.push(boxed(p, baseRow(e, p, c, slot, width - 2, missed), width))
    }
  }

  const pairs = [...PAIRS.keys()].filter((row) => e.visible(BASE.length + row) || e.visible(BASE.length + row + 8))

  if (pairs.length > 0) {
    rows.push(p.dim(boxEdge(width, bases.length > 0 ? 'mid' : 'top', ansiLabels(side))))

    for (const row of pairs) {
      if (e.row === BASE.length + row) {
        anchor = rows.length
      }

      rows.push(boxed(p, pairRow(e, p, c, row, side, missed), width))
    }
  }

  rows.push(p.dim(boxEdge(width, rows.length > 0 ? 'mid' : 'top', [[2, actionsTitle()]])))
  const actions = rows.length
  rows.push(boxed(p, actionsRow(e, p, width - 2), width), p.dim(boxEdge(width, 'bottom')))

  const keys = keysBox(p, editorBoxTopics(e), width, true)
  const help = body - rows.length - keys.length >= GATE_LEAST ? keys : []
  const rules = gateBox(p, e, body - rows.length - help.length, width)
  const gap = body - rows.length - rules.length - help.length
  rows.push(...rules, ...Array.from({ length: Math.max(0, gap) }, () => ''), ...help)

  return {
    lines: [tabs, ...rows.slice(0, body)],
    anchor: anchor === undefined ? undefined : anchor + 1,
    actions: actions + 1,
  }
}

function topBar(e: Editing, p: Paint, width: number): string {
  const mark = p.accent(MARKS.current)
  const titled = `${mark} ${p.bold(e.options.title)}  ${p.dim(e.options.name)}`
  const changes = e.changes()
  const dot = p.warn(MARKS.on)
  const unsaved = `${dot} ${p.dim(unsavedLabel())}`
  const counted = changes > 0 ? `${dot} ${p.dim(`${unsavedLabel()}${SEP}${changedCount(changes)}`)}` : unsaved
  const states = e.dirty() ? [counted, unsaved, dot] : ['']

  for (const head of [titled, `${mark} ${p.dim(e.options.name)}`]) {
    for (const state of states) {
      const bar = [head, state].filter(Boolean).join('   ')

      if (cells(bar) < width) {
        return fit(bar, width)
      }
    }
  }

  const last = states.at(-1) ?? ''
  const room = width - cells(last) - 6

  return fit([`${mark} ${p.dim(fit(e.options.name, room, false))}`, last].filter(Boolean).join('   '), width)
}

function stampOf(at: number | undefined, now: Date): string {
  if (at === undefined) {
    return earlierLabel()
  }

  const day = new Date(at)
  const two = (n: number) => String(n).padStart(2, '0')
  const date = `${two(day.getMonth() + 1)}-${two(day.getDate())}`

  return day.getFullYear() === now.getFullYear()
    ? `${date} ${two(day.getHours())}:${two(day.getMinutes())}`
    : `${day.getFullYear()}-${date}`
}

function stripOf(p: Paint, list: readonly Hex[]): string {
  if (!p.color) {
    return ''
  }

  const c = colorsOf([...list])
  const accents = c.ansi.slice(1, 7).map((hex) => `${p.fg(hex)}${MARKS.swatch}`)

  return `${p.bg(c.background)}${accents.join('')}${p.fg(c.foreground)}Aa${INK_RESET}`
}

function versionsPane(e: Editing, p: Paint, ui: Colors, height: number): string[] {
  const kept = e.kept()
  const at = e.keptAt()
  const now = new Date()
  const inner = VERSIONS - 1

  const head = [` ${p.bold(versionsTitle())}`, p.dim('─'.repeat(VERSIONS))]
  const pending = at < 0 ? [` ${p.warn(MARKS.on)} ${p.dim(unsavedLabel())}`] : []

  const rows = kept.map((one, i) => {
    const here = i === at
    const label = (one.original ? originalLabel() : stampOf(one.at, now)).padEnd(12)
    const line = fit(`${gutterOf(p, ui, here)}${here ? p.bold(label) : label}${stripOf(p, one.list)}`, inner)

    return spot(
      { kind: 'version', index: i },
      here && p.color ? `${p.bg(ui.selection)}${p.fg(ui.foreground)}${line}${INK_RESET}` : line,
      LOOKS.row,
    )
  })

  const foot = [
    ...(kept.every((one) => one.original) ? [` ${p.dim(fit(noVersionsYet(), inner - 1))}`] : []),
    ` ${p.dim(capped(versionsKeys()))}`,
  ]

  const room = Math.max(0, height - head.length - pending.length - foot.length - 1)
  const top = Math.max(0, Math.min(at - Math.floor(room / 2), rows.length - room))
  const shown = rows.slice(top, top + room)

  return [...head, ...pending, ...shown, '', ...foot]
}

const GROUND: EditorSpot = { kind: 'open', slot: 0 }

function groundOf(p: Paint, c: Colors, behind: boolean): string {
  return p.color ? `${behind ? BG_RESET : p.bg(c.background)}${p.fg(c.foreground)}` : ''
}

function contentRows(
  e: Editing,
  p: Paint,
  c: Colors,
  tile: Tile,
  pinned: ReturnType<typeof validSpot>,
  behind: boolean,
): Cellrow[] {
  const lines = paneLines(tile)
  const base = groundOf(p, c, behind)
  const slot = e.slot()

  return Array.from({ length: tile.rows }, (_, i) => {
    const row: Cellrow = [
      { text: ' ', sgr: base },
      ...(lines[i] ?? []).map((part, r): Piece => {
        const here = pinned && pinned.pane === tile.id && pinned.line === i && pinned.run === r

        const sgr = p.color
          ? here
            ? `${base}${p.bg(c.foreground)}${p.fg(c.background)}`
            : `${base}${roleSgr(p, c, part.role, usesSlot(part.role, slot))}${e.where && !lights(part.role, slot) ? open('dim') : ''}`
          : ''

        return {
          text: part.text,
          sgr,
          target: { kind: 'run', spot: { pane: tile.id, line: i, run: r } },
          ...(p.color && !here ? { lit: `${sgr}${open('under')}` } : {}),
        }
      }),
    ]

    const inner = crop(row, 0, tile.width - 1)
    const pad = tile.width - widthOf(inner)

    return pad > 0 ? [...inner, { text: ' '.repeat(pad), sgr: base, target: GROUND }] : inner
  })
}

function popupInks(p: Paint, ui: Colors) {
  const base = p.color ? `${p.bg(ui.background)}${p.fg(ui.foreground)}` : ''

  return {
    base,
    dim: p.color ? `${base}${open('dim')}` : '',
    lit: p.color ? `${base}${p.bg(ui.selection)}${p.fg(ui.foreground)}` : '',
    warn: p.color ? `${base}${open('warn')}` : '',
    bold: p.color ? `${base}${open('bold')}` : '',
  }
}

function popoverRows(e: Editing, p: Paint, ui: Colors, width: number): Cellrow[] | undefined {
  const here = e.slotsHere()

  if (!here) {
    return undefined
  }

  const ink = popupInks(p, ui)
  const edge = (text: string): Piece => ({ text, sgr: ink.dim })
  const top = `┌ ${placesTitle()} `
  const shut = fit(`└ ${capped(placesKeys())} `, width - 1, false)
  const slots: [string, number][] = [[placeText(), here.text]]
  const missed = e.misses()
  const room = width - 15
  const name = Math.min(14, room)
  const tail = room - name

  if (here.ground !== here.text) {
    slots.push([placeGround(), here.ground])
  }

  const rows: Cellrow[] = [
    [edge(`${top}${'─'.repeat(Math.max(0, width - cells(top) - 1))}┐`)],
    ...slots.map(([label, slot]): Cellrow => {
      const target: EditorSpot = { kind: 'place', slot }
      const hex = need(e.shown()[slot], 'the shown color of a slot')
      const about = slot < BASE.length ? '' : slotLabel(slot).about

      return [
        { text: '│ ', sgr: ink.dim, target },
        { text: label.padEnd(7), sgr: ink.dim, target, lit: ink.lit },
        {
          text: MARKS.swatch,
          sgr: p.color ? `${ink.base}${p.fg(hex)}` : '',
          target,
          lit: p.color ? `${ink.lit}${p.fg(hex)}` : '',
        },
        { text: ' ', sgr: ink.base, target, lit: ink.lit },
        { text: slotLabel(slot).name.slice(0, name).padEnd(name), sgr: ink.base, target, lit: ink.lit },
        { text: e.changed(slot) ? MARKS.on : ' ', sgr: ink.warn, target, lit: ink.lit },
        { text: missed.has(slot) ? MARKS.miss : ' ', sgr: ink.bold, target, lit: ink.lit },
        { text: (tail > about.length ? ` ${about}` : '').padEnd(tail), sgr: ink.dim, target, lit: ink.lit },
        { text: ' │', sgr: ink.dim, target },
      ]
    }),
    [edge(`${shut}${'─'.repeat(Math.max(0, width - cells(shut) - 1))}┘`)],
  ]

  return rows.map((row) => crop(row, 0, width))
}

function menuRows({ menu, entry }: Modal & { kind: 'menu' }, p: Paint, ui: Colors): Cellrow[] {
  const items = menuItems(menu)
  const width = 24
  const ink = popupInks(p, ui)
  const title = `${menuTitle(menu)} `

  return [
    [{ text: `┌ ${title}${'─'.repeat(Math.max(0, width - 3 - title.length))}┐`, sgr: ink.dim }],
    ...items.map((item, index): Cellrow => {
      const here = index === entry
      const target: EditorSpot = { kind: 'entry', index }

      return [
        { text: '│', sgr: ink.dim },
        {
          text: ` ${here ? MARKS.gutter : ' '} ${item.padEnd(width - 6)}`,
          sgr: here && p.color ? `${ink.lit}${open('bold')}` : ink.base,
          target,
          ...(p.color && !here ? { lit: ink.lit } : {}),
        },
        { text: '│', sgr: ink.dim },
      ]
    }),
    [{ text: `└${'─'.repeat(width - 2)}┘`, sgr: ink.dim }],
  ]
}

function withMenu(lines: string[], menu: Cellrow[], actions: number, color: boolean): string[] {
  const below = actions + 1 + menu.length <= lines.length
  const first = below ? actions + 1 : Math.max(0, actions - menu.length)
  const out = [...lines]

  menu.forEach((row, i) => {
    const current = out[first + i]

    if (current !== undefined) {
      out[first + i] = cover(current, PICKER_COL, drawn(row, color))
    }
  })

  return out
}

function sceneAt(e: Editing): number {
  const count = tabNames().length

  return ((e.scene % count) + count) % count
}

const LIGHTS_WIDTH = 2 * LIGHTS.length + 2

function lightsFit(width: number): boolean {
  return width >= 1 + LIGHTS_WIDTH + tabNames().reduce((n, name) => n + cells(name) + 3, 0)
}

function titleBar(e: Editing, p: Paint, ui: Colors, width: number, flat: boolean): Cellrow {
  const bar = p.color ? `${flat ? '' : p.bg(barOf(ui))}${p.fg(ui.foreground)}` : ''
  const at = sceneAt(e)
  const chosen = flat ? '' : p.bg(surfaceOf(ui.background, ui.foreground, 'tab'))
  const hover = p.bg(surfaceOf(ui.background, ui.foreground, 'selection'))

  const lights: Cellrow = lightsFit(width)
    ? [
        ...LIGHTS.flatMap((hex) => [
          { text: flat ? ' ' : '●', sgr: p.color ? `${bar}${p.fg(hex)}` : '' },
          { text: ' ', sgr: bar },
        ]),
        { text: '  ', sgr: bar },
      ]
    : []

  const row: Cellrow = [
    { text: ' ', sgr: bar },
    ...lights,
    ...tabNames().flatMap((name, i): Cellrow => {
      const target: EditorSpot = { kind: 'scene', scene: i }

      return [
        i === at
          ? { text: ` ${name} `, sgr: p.color ? `${bar}${chosen}${open('bold')}` : '', target }
          : {
              text: ` ${name} `,
              sgr: p.color ? `${bar}${open('dim')}` : '',
              target,
              ...(p.color ? { lit: `${bar}${hover}${open('bold')}` } : {}),
            },
        { text: ' ', sgr: bar },
      ]
    }),
  ]

  const hint = `${cap('shift+←→')} `
  const room = width - widthOf(row)

  if (room < cells(hint)) {
    return crop([...row, { text: ' '.repeat(Math.max(0, room)), sgr: bar }], 0, width)
  }

  return [
    ...row,
    { text: ' '.repeat(room - cells(hint)), sgr: bar },
    { text: hint, sgr: p.color ? `${bar}${open('dim')}` : '' },
  ]
}

function barOf(ui: Colors): Hex {
  return surfaceOf(ui.background, ui.foreground, 'bar')
}

function shadowOf(ui: Colors): Hex {
  return surfaceOf(ui.background, ui.foreground, isLight(ui) ? 'selection' : 'shade')
}

function frameRows(p: Paint, ui: Colors, ground: Hex, layout: Layout): [number, number, Cellrow][] {
  if (!p.color) {
    return [...joints(layout.rules)].flatMap(([row, cols]) =>
      [...cols].map(([col, text]): [number, number, Cellrow] => [row, col, [{ text, sgr: '' }]]),
    )
  }

  const { frame } = layout
  const left = frame.col
  const right = frame.col + frame.cols - 1
  const top = frame.row
  const bottom = frame.row + frame.rows - 1
  const across = right - left - 1
  const stage = stageOf(ui)
  const bar = barOf(ui)
  const shadow = shadowOf(ui)

  const at = (row: number, col: number, text: string, ink: Hex, under: Hex): [number, number, Cellrow] => [
    row,
    col,
    [{ text, sgr: `${p.bg(under)}${p.fg(ink)}` }],
  ]

  const out = [
    at(top, left, '▗', bar, stage),
    at(top, left + 1, '▄'.repeat(across), bar, stage),
    at(top, right, '▖', bar, stage),
    at(top + 1, left, '▐', bar, stage),
    at(top + 1, right, '▌', bar, stage),
    at(top + 2, left + 1, ' '.repeat(across), ground, ground),
    at(bottom, left, '▝', ground, stage),
    at(bottom, left + 1, '▀', ground, stage),
    at(bottom, left + 2, '▀'.repeat(across - 1), ground, shadow),
    at(bottom, right, '▘', ground, shadow),
  ]

  for (let row = top + 2; row < bottom; row++) {
    out.push(at(row, left, '▐', ground, stage), at(row, right, '▌', ground, row === top + 2 ? stage : shadow))
  }

  return out
}

function stageOf(ui: Colors): Hex {
  return surfaceOf(ui.background, ui.foreground, 'stage')
}

export function pictureArea(cols: number, rows: number): Area | undefined {
  return layoutOf(cols, rows, 0)?.inner
}

export interface Look {
  behind?: boolean
  art?: boolean
  mock?: boolean
  chrome?: readonly Hex[]
}

function mockOf(e: Editing, ui: Colors, ground: Hex, layout: Layout, title: Cellrow, rows: number): Mock {
  const tabs: Box[] = []
  let col = layout.title.col

  for (const piece of title) {
    if (piece.target?.kind === 'scene') {
      tabs.push({ row: layout.title.row, col, cols: cells(piece.text), rows: 1 })
    }

    col += cells(piece.text)
  }

  return {
    panel: { row: 2, col: layout.side + 1, cols: layout.width, rows: rows - 3 },
    frame: layout.frame,
    tabs,
    active: sceneAt(e),
    stage: stageOf(ui),
    bar: barOf(ui),
    track: surfaceOf(ui.background, ui.foreground, 'selection'),
    tab: surfaceOf(ui.background, ui.foreground, 'tab'),
    ink: ui.foreground,
    body: ground,
    dark: !isLight(ui),
    ...(lightsFit(layout.title.cols) ? {} : { lights: false as const }),
  }
}

export function renderBuilder(
  e: Editing,
  cols: number,
  rows: number,
  color: boolean,
  look: Look = {},
): Drawn | undefined {
  const layout = layoutOf(cols, rows, e.scene)

  if (!layout) {
    return undefined
  }

  const p = painter(color)
  const shown = e.shown()
  const c = colorsOf(shown)
  const ui = colorsOf(look.chrome ? [...look.chrome] : e.list)
  const bar = sidebar(e, p, ui, layout.side, rows - 1)

  const popped =
    e.mode === 'tune'
      ? picker(e, p, ui, layout.side, bar.lines, bar.anchor, rows - 1, color && look.art === true)
      : { lines: bar.lines, art: undefined }

  const side =
    e.modal?.kind === 'menu' ? withMenu(popped.lines, menuRows(e.modal, p, ui), bar.actions, color) : popped.lines

  const behind = look.behind === true
  const pinned = e.inspect ? validSpot(layout, e.inspect.spot) : undefined
  const pictured = p.color && look.mock === true
  const stage = p.color && !pictured ? p.bg(stageOf(ui)) : ''
  const grid: Cellrow[] = Array.from({ length: rows - 3 }, () => [{ text: ' '.repeat(layout.width), sgr: stage }])

  const put = (row: number, col: number, cellrow: Cellrow) => {
    const at = row - 2

    const current = at >= 0 ? grid[at] : undefined

    if (current) {
      grid[at] = overlay(current, col, cellrow)
    }
  }

  const origin = layout.side + 1

  if (!pictured) {
    for (const [row, col, cellrow] of frameRows(p, ui, c.background, layout)) {
      put(row, col - origin, cellrow)
    }
  }

  for (const tile of layout.tiles) {
    contentRows(e, p, c, tile, pinned, behind).forEach((row, i) => {
      put(tile.row + i, tile.col - origin, row)
    })
  }

  const title = titleBar(e, p, ui, layout.title.cols, pictured)
  put(layout.title.row, layout.title.col - origin, title)
  const wide = Math.min(POPOVER, layout.width)
  const pop = pinned ? popoverRows(e, p, ui, wide) : undefined

  if (pinned && pop) {
    const tile = need(
      layout.tiles.find((t) => t.id === pinned.pane),
      'the pinned tile',
    )

    const part = paneLines(tile)[pinned.line]?.[pinned.run]

    if (part) {
      const col = Math.max(0, Math.min(tile.col - origin + 1 + part.col, layout.width - wide))
      const line = tile.row + pinned.line
      const below = line + 1
      const top = below + pop.length - 2 > rows - 2 ? line - pop.length : below
      pop.forEach((row, i) => {
        put(top + i, col, row)
      })
    }
  }

  const top = topBar(e, p, layout.width)
  const rule = p.dim('─'.repeat(layout.width))
  const divider = p.dim('│')
  const versions = versionsPane(e, p, ui, rows - 1)

  const lines = Array.from({ length: rows - 1 }, (_, r) => {
    const right = r === 0 ? top : r === 1 ? rule : drawn(crop(grid[r - 2] ?? [], 0, layout.width), color)

    return `${fit(side[r] ?? '', layout.side)}${r === 1 ? p.dim('├') : divider}${fit(right, layout.width)}${p.dim(r === 1 ? '┼' : '│')}${fit(versions[r] ?? '', VERSIONS)}`
  })

  return pictured
    ? { lines, art: popped.art, mock: mockOf(e, ui, c.background, layout, title, rows) }
    : { lines, art: popped.art }
}
