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
} from '../core/builder-layout.ts'
import type { Hex } from '../core/color.ts'
import { isLight } from '../core/contrast.ts'
import { srgb } from '../core/fix.ts'
import { need } from '../core/need.ts'
import { PLANE_BOTTOM, PLANE_TOP, reach, shareOf } from '../core/plane.ts'
import type { Colors } from '../core/seeds.ts'
import { BASE, colorsOf, colorText, type Format, lchText, PAIRS, slotLabel } from '../core/slots.ts'
import { cells, printable } from '../core/text.ts'
import {
  actionsTitle,
  ansiTitle,
  applyButton,
  baseTitle,
  brightTitle,
  changedCount,
  changedFilter,
  contrastMissed,
  contrastOk,
  earlierLabel,
  exportButton,
  hueLabel,
  linkChoices,
  linkVerb,
  menuItems,
  menuTitle,
  normalTitle,
  noVersionsYet,
  originalLabel,
  pickerHints,
  pictureButton,
  placeGround,
  placesKeys,
  placesTitle,
  placeText,
  planeLabel,
  resetButton,
  sidebarTitle,
  unsavedLabel,
  versionsKeys,
  versionsTitle,
} from '../messages/tui/builder.ts'
import { fit, spread, wrapText } from './ansi.ts'
import type { Area } from './editor-backdrop.ts'
import {
  baseButton,
  channelSamples,
  contrastLine,
  detailChecks,
  type EditorSpot,
  fixHint,
  gateBox,
  gateMisses,
  gradient,
  ink,
  position,
  ratioAt,
  roleSgr,
  slotMarks,
  spot,
} from './editor-paint.ts'
import { editorBoxTopics } from './editor-topics.ts'
import { keysBox } from './help.ts'
import { cap, capped } from './keycaps.ts'
import { CHANNELS, CONTRAST, type Editing, type Modal } from './palette-editor.ts'
import { boxEdge, boxed, keyAfter, pillOf, SEP } from './parts.ts'
import { type Art, type Box, type Drawn, LIGHTS, type Mock } from './picker-art.ts'
import { BG_RESET, FG_RESET, INK_RESET, LOOKS, MARKS, open, type Paint, painter, RESET, surfaceOf } from './style.ts'
import { cover, keyZone, zone } from './zones.ts'

const POPOVER = 37
const GATE_LEAST = 5
const PICKER_COL = 2
const PLANE_MOST = 6
const PLANE_LEAST = 3
const ART_MOST = 7
const HINTS = pickerHints()

interface Part {
  row: number
  col: number
  cols: number
  rows: number
}

interface Popup {
  lines: string[]
  parts?: { plane: Part; hue: Part; contrast: Part; tabs: Part; field: Part; divider: number | undefined }
}

interface Piece {
  text: string
  sgr: string
  target?: EditorSpot
  lit?: string
}

type Cellrow = Piece[]

function sliceText(text: string, from: number, to: number): string {
  if (printable(text)) {
    return text.slice(from, to)
  }

  let out = ''
  let at = 0

  for (const ch of text) {
    const end = at + cells(ch)

    if (end > from && at < to) {
      out += at >= from && end <= to ? ch : ' '.repeat(Math.min(end, to) - Math.max(at, from))
    }

    at = end

    if (at >= to) {
      break
    }
  }

  return out
}

function widthOf(row: Cellrow): number {
  return row.reduce((n, piece) => n + cells(piece.text), 0)
}

function crop(row: Cellrow, from: number, to: number): Cellrow {
  const out: Cellrow = []
  let at = 0

  for (const piece of row) {
    const w = cells(piece.text)
    const a = Math.max(from, at)
    const b = Math.min(to, at + w)

    if (b > a) {
      out.push({ ...piece, text: sliceText(piece.text, a - at, b - at) })
    }

    at += w
  }

  return out
}

function overlay(row: Cellrow, col: number, over: Cellrow): Cellrow {
  const end = col + widthOf(over)
  const left: Cellrow = []
  const right: Cellrow = []
  let at = 0

  for (const piece of row) {
    const from = at
    at += cells(piece.text)
    const stop = Math.min(col, at)

    if (stop > from) {
      left.push({ ...piece, text: sliceText(piece.text, 0, stop - from) })
    }

    const start = Math.max(end, from)

    if (at > start) {
      right.push({ ...piece, text: sliceText(piece.text, start - from, at - from) })
    }
  }

  return [...left, ...over, ...right]
}

function drawn(row: Cellrow, color: boolean): string {
  return row
    .map((piece) => {
      const body = color && piece.sgr ? `${piece.sgr}${piece.text}${RESET}` : piece.text

      const look = color && piece.lit ? () => `${piece.lit}${piece.text}${RESET}` : LOOKS.still

      return piece.target ? zone(piece.target, body, look) : body
    })
    .join('')
}

function slotShort(slot: number): string {
  return slot < BASE.length
    ? need(BASE[slot], 'the name of a base color')
    : need(PAIRS[(slot - BASE.length) % 8], 'the name of an ANSI pair')
}

function swatch(e: Editing, p: Paint, slot: number, restore: string): string {
  const glyph = p.color ? MARKS.swatch : ' '

  return p.color ? `${p.fg(e.hexAt(slot))}${glyph}${restore}` : glyph
}

function gutterOf(p: Paint, c: Colors, here: boolean): string {
  return here ? (p.color ? `${p.fg(c.cursor)}${MARKS.gutter}${FG_RESET} ` : `${MARKS.gutter} `) : '  '
}

function baseRow(e: Editing, p: Paint, c: Colors, slot: number, inner: number, missed: Set<number>): string {
  const here = slot === e.slot()
  const restore = here ? p.fg(c.foreground) : FG_RESET
  const name = slotShort(slot).padEnd(12)
  const at = e.lchAt(slot)
  const body = `${gutterOf(p, c, here)}${swatch(e, p, slot, restore)} ${here ? p.bold(name) : name}${lchText(at)} ${slotMarks(e, p, slot, missed, restore)}`
  const line = fit(body, inner)

  return spot(
    { kind: 'open', slot },
    here && p.color ? `${p.bg(c.selection)}${p.fg(c.foreground)}${line}${INK_RESET}` : line,
    LOOKS.row,
  )
}

const NAME = 8
const FULL_SIDE = 44

function cellWidth(side: number): number {
  return side >= FULL_SIDE ? 19 : 13
}

function cellText(e: Editing, p: Paint, c: Colors, slot: number, side: number, missed: Set<number>): string {
  const width = cellWidth(side)

  if (!e.visible(slot)) {
    return ' '.repeat(width)
  }

  const here = slot === e.slot()
  const restore = here && p.color ? p.fg(c.foreground) : FG_RESET
  const at = e.lchAt(slot)
  const value = side >= FULL_SIDE ? lchText(at) : `${at.l.toFixed(2)} ${at.h.toFixed(0).padStart(3)}`
  const text = `${swatch(e, p, slot, restore)} ${value} ${slotMarks(e, p, slot, missed, restore)}`
  const shown = here && p.color ? `${p.bg(c.selection)}${p.fg(c.foreground)}${text}${INK_RESET}` : text

  return spot({ kind: 'open', slot }, shown, here ? LOOKS.still : LOOKS.bold)
}

function pairRow(e: Editing, p: Paint, c: Colors, row: number, side: number, missed: Set<number>): string {
  const normal = BASE.length + row
  const bright = normal + 8
  const here = e.row === normal
  const name = need(PAIRS[row], 'the name of an ANSI pair').padEnd(NAME)
  const link = e.linkOf(bright) !== undefined ? p.dim(MARKS.linked) : ' '

  const first = spot({ kind: 'open', slot: normal }, `${gutterOf(p, c, here)}${here ? p.bold(name) : name}`, LOOKS.row)

  return `${first}${cellText(e, p, c, normal, side, missed)}${link} ${cellText(e, p, c, bright, side, missed)}`
}

function boxWidth(side: number): number {
  return 14 + 2 * cellWidth(side)
}

function ansiLabels(side: number): [number, string][] {
  const roomy = side >= FULL_SIDE

  return [
    [2, ansiTitle()],
    [2 + NAME, normalTitle(roomy)],
    [4 + NAME + cellWidth(side), brightTitle(roomy)],
  ]
}

function lightnessAt(sample: number, rows: number): number {
  return PLANE_TOP - (sample * (PLANE_TOP - PLANE_BOTTOM)) / (rows * 2 - 1)
}

export function planeAt(y: number, rows: number, x: number, width: number, hue: number) {
  const lightness = lightnessAt(Math.max(0, Math.min(rows * 2 - 1, y * 2 - 0.5)), rows)
  const share = Math.max(0, Math.min(1, (x - 0.5) / Math.max(1, width - 1)))

  return { lightness, chroma: share * reach(lightness, hue) }
}

function planeCell(one: { l: number; c: number; h: number }, width: number, rows: number) {
  const sample = Math.max(
    0,
    Math.min(rows * 2 - 1, Math.round(((PLANE_TOP - one.l) / (PLANE_TOP - PLANE_BOTTOM)) * (rows * 2 - 1))),
  )

  return { row: Math.floor(sample / 2), col: Math.round(shareOf(one.l, one.c, one.h) * (width - 1)) }
}

export function onBase(e: Editing, target: EditorSpot, x: number, width: number): boolean {
  const origin = e.origin()

  if (!origin) {
    return false
  }

  if (target.kind === 'plane') {
    const cell = planeCell(origin.lch, width, target.rows)

    return cell.row === target.row && cell.col === x
  }

  if (target.kind !== 'bar') {
    return false
  }

  if (target.channel === CONTRAST) {
    return ratioAt(origin.ratio, width) === x
  }

  const hue = CHANNELS[2]

  return target.channel === 2 && position(origin.lch.h, hue.min, hue.max, width) === x
}

function planeLines(
  p: Paint,
  at: { l: number; c: number; h: number },
  hex: Hex,
  width: number,
  rows: number,
  origin: { l: number; c: number; h: number } | undefined,
): string[] {
  const { row: markRow, col: markCol } = planeCell(at, width, rows)
  const was = origin ? planeCell(origin, width, rows) : { row: -1, col: -1 }

  const color = (l: number, share: number) => {
    const one = srgb(l, share * reach(l, at.h), at.h) ?? [0, 0, 0]

    return `#${one.map((v) => v.toString(16).padStart(2, '0')).join('')}`
  }

  return Array.from({ length: rows }, (_, r) => {
    let line = ''

    for (let k = 0; k < width; k++) {
      if (r === markRow && k === markCol) {
        line += p.color ? `${p.bg(hex)}${p.fg(ink(hex))}${MARKS.on}${INK_RESET}` : MARKS.on
        continue
      }

      const share = k / Math.max(1, width - 1)

      if (r === was.row && k === was.col) {
        const under = color(lightnessAt(r * 2 + 1, rows), share)
        line += p.color ? `${p.bg(under)}${p.fg(ink(under))}${MARKS.off}${INK_RESET}` : MARKS.off
        continue
      }

      line += p.color
        ? `${p.fg(color(lightnessAt(r * 2, rows), share))}${p.bg(color(lightnessAt(r * 2 + 1, rows), share))}▀${INK_RESET}`
        : '.'
    }

    return spot({ kind: 'plane', row: r, rows }, line)
  })
}

function notes(e: Editing, p: Paint, width: number): string[] {
  const slot = e.slot()
  const at = e.lchAt(slot)
  const checks = detailChecks(e, slot, at).filter((check) => check.ok === false || check.text.startsWith('Chroma ○'))

  const said = checks.flatMap((check) =>
    wrapText(check.text, width - 2).map(
      (line, i) => `${i === 0 ? (check.ok === false ? p.bold(MARKS.miss) : p.dim(MARKS.off)) : ' '} ${line}`,
    ),
  )

  const hint = fixHint(e, slot)

  return [...said.slice(0, 3), ...(hint ? [p.dim(hint)] : [])]
}

function linkLine(e: Editing, p: Paint, width: number): string | undefined {
  const pair = e.pair(e.slot())

  if (!pair) {
    return undefined
  }

  const bright = e.slot() >= pair.bright
  const other = slotShort(bright ? pair.normal : pair.bright).toLowerCase()
  const lift = `${pair.lift >= 0 ? '+' : ''}${pair.lift.toFixed(2)}`
  const room = width - 9

  const choices = linkChoices(bright, pair.on, other, lift, SEP)
  const text = choices.find((choice) => cells(choice) <= room) ?? choices.at(-1) ?? ''

  return spread(p.dim(text), keyZone('l', `${p.bold('l')} ${p.dim(linkVerb(pair.on))}`), width)
}

function valueLine(e: Editing, p: Paint, width: number): string {
  const slot = e.slot()
  const hex = e.hexAt(slot)
  const at = e.lchAt(slot)

  const typed =
    e.modal?.kind === 'type' ? p.bold(`${e.modal.text}▏`) : keyZone('#', p.bold(colorText(e.format, hex, at)))

  return spread(typed, e.changed(slot) ? baseButton(p, e, width - cells(typed) - 1) : '', width)
}

function pickerLines(e: Editing, p: Paint, outer: number, room: number): Popup {
  const slot = e.slot()
  const at = e.lchAt(slot)
  const hex = e.hexAt(slot)
  const width = outer - 4
  const edge = p.dim('│')
  const boxed = (content: string) => `${edge} ${fit(content, width)} ${edge}`
  const link = linkLine(e, p, width)
  const fixed = 6 + (link ? 1 : 0)
  const extra = notes(e, p, width).slice(0, Math.max(0, room - fixed - PLANE_LEAST))
  const rows = Math.max(PLANE_LEAST, Math.min(PLANE_MOST, room - fixed - extra.length))
  const left = ` ${planeLabel()} `
  const right = ` ${hueLabel(at.h.toFixed(0))} `
  const dashes = Math.max(0, outer - 4 - cells(left) - cells(right))
  const origin = e.origin()
  const hue = CHANNELS[2]

  const tab = (label: string, format: Format) =>
    spot({ kind: 'format', format }, e.format === format ? pillOf(p, label) : p.dim(` ${label} `))

  const bottom = fit(` ${capped(HINTS)} `, outer - 4, false)

  const lines = [
    `${p.dim('╭─')}${p.dim(left)}${p.dim('─'.repeat(dashes))}${p.dim(right)}${p.dim('─╮')}`,
    ...planeLines(p, at, hex, width, rows, origin?.lch).map((line) => boxed(line)),
    boxed(
      spot(
        { kind: 'bar', channel: 2 },
        gradient(
          p,
          channelSamples(at, hue, width),
          position(at.h, hue.min, hue.max, width),
          e.mode === 'tune' && e.channel === 2,
          origin && position(origin.lch.h, hue.min, hue.max, width),
        ),
      ),
    ),
    boxed(contrastLine(p, e, Math.max(8, width - 11), origin?.ratio)),
    boxed(FORMATS.map(([label, format]) => tab(label, format)).join(' ')),
    boxed(valueLine(e, p, width)),
    ...(link ? [boxed(link)] : []),
    ...extra.map((line) => boxed(line)),
    `${p.dim('╰─')}${p.dim(bottom)}${p.dim('─'.repeat(Math.max(0, outer - 4 - cells(bottom))))}${p.dim('─╯')}`,
  ]

  return { lines: lines.map((line) => spot({ kind: 'picker' }, line)) }
}

const FORMATS: [string, Format][] = [
  ['Hex', 'hex'],
  ['OKLCH', 'oklch'],
]

function artLines(e: Editing, p: Paint, outer: number, room: number): Popup {
  const at = e.lchAt(e.slot())
  const width = outer - 2
  const link = linkLine(e, p, width)
  const fixed = 6 + (link ? 1 : 0)
  const extra = notes(e, p, width).slice(0, Math.max(0, room - fixed - PLANE_LEAST))
  const rows = Math.max(PLANE_LEAST, Math.min(ART_MOST, room - fixed - extra.length))
  const padded = (content: string) => ` ${fit(content, width)} `

  const lines = [
    padded(spread(p.dim(planeLabel()), p.dim(hueLabel(at.h.toFixed(0))), width)),
    ...Array.from({ length: rows }, (_, row) => padded(spot({ kind: 'plane', row, rows }, ' '.repeat(width)))),
  ]

  const hue = lines.length
  lines.push(padded(spot({ kind: 'bar', channel: 2 }, ' '.repeat(width))))
  const contrast = lines.length
  const here = e.mode === 'tune' && e.channel === CONTRAST
  const grip: EditorSpot = { kind: 'channel', channel: CONTRAST }
  const ratio = `${e.ratio().toFixed(2)}:1`.padStart(8)
  const track = width - 11
  lines.push(
    padded(
      `${spot(grip, here ? p.bold(MARKS.contrast) : p.dim(MARKS.contrast))} ${spot({ kind: 'bar', channel: CONTRAST }, ' '.repeat(track))} ${spot(grip, here ? p.bold(ratio) : p.dim(ratio))}`,
    ),
  )
  const tabs = lines.length
  const segment = Math.floor(width / FORMATS.length)
  lines.push(
    padded(
      FORMATS.map(([label, format], i) => {
        const room = i === FORMATS.length - 1 ? width - segment * i : segment
        const before = Math.floor((room - cells(label)) / 2)
        const text = `${' '.repeat(before)}${label}${' '.repeat(room - before - cells(label))}`
        const shown = e.format === format ? (p.color ? p.accent(p.bold(text)) : `[${label}]`.padEnd(room)) : p.dim(text)

        return spot({ kind: 'format', format }, shown)
      }).join(''),
    ),
  )
  const field = lines.length
  lines.push(padded(` ${valueLine(e, p, width - 2)} `))
  const divider = link ? lines.length : undefined

  if (link) {
    lines.push(padded(link))
  }

  lines.push(...extra.map((line) => padded(line)), padded(p.dim(capped(HINTS))))

  return {
    lines: lines.map((line) => spot({ kind: 'picker' }, line)),
    parts: {
      plane: { row: 1, col: 1, cols: width, rows },
      hue: { row: hue, col: 1, cols: width, rows: 1 },
      contrast: { row: contrast, col: 3, cols: track, rows: 1 },
      tabs: { row: tabs, col: 1, cols: width, rows: 1 },
      field: { row: field, col: 1, cols: width, rows: 1 },
      divider,
    },
  }
}

function artOf(
  e: Editing,
  shown: Colors,
  popup: Required<Popup>['parts'],
  row: number,
  col: number,
  height: number,
): Art {
  const slot = e.slot()
  const at = e.lchAt(slot)
  const hex = e.hexAt(slot)
  const box = (part: Part) => ({ row: row + part.row, col: col + part.col, cols: part.cols, rows: part.rows })
  const along = (ratio: number) => Math.log(Math.max(1, ratio)) / Math.log(21)
  const floor = e.partner().floor
  const origin = e.origin()

  return {
    panel: { row, col, cols: popup.plane.cols + 2, rows: height },
    ground: shown.background,
    ink: shown.foreground,
    accent: shown.cursor,
    plane: { ...box(popup.plane), h: at.h, l: at.l, c: at.c },
    hue: { ...box(popup.hue), h: at.h, color: hex },
    contrast: {
      ...box(popup.contrast),
      at: along(e.ratio()),
      floor: floor === undefined ? undefined : along(floor),
      color: hex,
      lit: e.channel === CONTRAST,
    },
    tabs: { ...box(popup.tabs), active: FORMATS.findIndex(([, format]) => format === e.format), count: FORMATS.length },
    field: box(popup.field),
    divider: popup.divider === undefined ? undefined : row + popup.divider,
    origin: origin && { ...origin.lch, color: origin.hex, at: along(origin.ratio) },
  }
}

function picker(
  e: Editing,
  p: Paint,
  c: Colors,
  side: number,
  lines: string[],
  anchor: number | undefined,
  height: number,
  drawn: boolean,
): Drawn {
  const top = 2
  const at = anchor ?? top - 1
  const below = height - 1 - at
  const above = at - top
  const outer = boxWidth(side) - 2 - PICKER_COL
  const make = drawn ? artLines : pickerLines
  const natural = make(e, p, outer, Number.POSITIVE_INFINITY)
  const down = natural.lines.length <= below || (natural.lines.length > above && below >= above)
  const room = down ? below : above
  const pop = natural.lines.length <= room ? natural : make(e, p, outer, room)
  const first = down ? at + 1 : at - pop.lines.length
  const out = Array.from({ length: height }, (_, i) => lines[i] ?? '')
  pop.lines.forEach((line, i) => {
    const row = first + i
    const current = row >= 0 ? out[row] : undefined

    if (current !== undefined) {
      out[row] = cover(current, PICKER_COL, line)
    }
  })

  return { lines: out, art: pop.parts && artOf(e, c, pop.parts, first, PICKER_COL, pop.lines.length) }
}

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
