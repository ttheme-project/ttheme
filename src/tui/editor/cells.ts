import { need } from '../../core/need.ts'
import type { Colors } from '../../core/seeds.ts'
import { BASE, lchText, PAIRS } from '../../core/slots.ts'
import { cells, printable } from '../../core/text.ts'
import { ansiTitle, brightTitle, normalTitle } from '../../messages/tui/builder.ts'
import { fit } from '../ansi.ts'
import { FG_RESET, INK_RESET, LOOKS, MARKS, type Paint, RESET } from '../style.ts'
import { zone } from '../zones.ts'
import type { Editing } from './model.ts'
import { type EditorSpot, slotMarks, spot } from './paint.ts'

export interface Part {
  row: number
  col: number
  cols: number
  rows: number
}

export interface Popup {
  lines: string[]
  parts?: { plane: Part; hue: Part; contrast: Part; tabs: Part; field: Part; divider: number | undefined }
}

export interface Piece {
  text: string
  sgr: string
  target?: EditorSpot
  lit?: string
}

export type Cellrow = Piece[]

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

export function widthOf(row: Cellrow): number {
  return row.reduce((n, piece) => n + cells(piece.text), 0)
}

export function crop(row: Cellrow, from: number, to: number): Cellrow {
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

export function overlay(row: Cellrow, col: number, over: Cellrow): Cellrow {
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

export function drawn(row: Cellrow, color: boolean): string {
  return row
    .map((piece) => {
      const body = color && piece.sgr ? `${piece.sgr}${piece.text}${RESET}` : piece.text

      const look = color && piece.lit ? () => `${piece.lit}${piece.text}${RESET}` : LOOKS.still

      return piece.target ? zone(piece.target, body, look) : body
    })
    .join('')
}

export function slotShort(slot: number): string {
  return slot < BASE.length
    ? need(BASE[slot], 'the name of a base color')
    : need(PAIRS[(slot - BASE.length) % 8], 'the name of an ANSI pair')
}

function swatch(e: Editing, p: Paint, slot: number, restore: string): string {
  const glyph = p.color ? MARKS.swatch : ' '

  return p.color ? `${p.fg(e.hexAt(slot))}${glyph}${restore}` : glyph
}

export function gutterOf(p: Paint, c: Colors, here: boolean): string {
  return here ? (p.color ? `${p.fg(c.cursor)}${MARKS.gutter}${FG_RESET} ` : `${MARKS.gutter} `) : '  '
}

export function baseRow(e: Editing, p: Paint, c: Colors, slot: number, inner: number, missed: Set<number>): string {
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

export function pairRow(e: Editing, p: Paint, c: Colors, row: number, side: number, missed: Set<number>): string {
  const normal = BASE.length + row
  const bright = normal + 8
  const here = e.row === normal
  const name = need(PAIRS[row], 'the name of an ANSI pair').padEnd(NAME)
  const link = e.linkOf(bright) !== undefined ? p.dim(MARKS.linked) : ' '

  const first = spot({ kind: 'open', slot: normal }, `${gutterOf(p, c, here)}${here ? p.bold(name) : name}`, LOOKS.row)

  return `${first}${cellText(e, p, c, normal, side, missed)}${link} ${cellText(e, p, c, bright, side, missed)}`
}

export function boxWidth(side: number): number {
  return 14 + 2 * cellWidth(side)
}

export function ansiLabels(side: number): [number, string][] {
  const roomy = side >= FULL_SIDE

  return [
    [2, ansiTitle()],
    [2 + NAME, normalTitle(roomy)],
    [4 + NAME + cellWidth(side), brightTitle(roomy)],
  ]
}
