import type { Hex } from '../../core/color.ts'
import { srgb } from '../../core/fix.ts'
import { PLANE_BOTTOM, PLANE_TOP, reach, shareOf } from '../../core/plane.ts'
import type { Colors } from '../../core/seeds.ts'
import { colorText, type Format } from '../../core/slots.ts'
import { cells } from '../../core/text.ts'
import { hueLabel, linkChoices, linkVerb, planeLabel } from '../../messages/tui/builder.ts'
import { fit, spread, wrapText } from '../ansi.ts'
import { buttonOf, SEP } from '../parts.ts'
import { INK_RESET, MARKS, type Paint } from '../style.ts'
import { spanOf, trackOf } from '../track.ts'
import { cover, keyZone } from '../zones.ts'
import type { Art, Drawn } from './art.ts'
import { boxWidth, type Part, type Popup, slotShort } from './cells.ts'
import type { Editing } from './model.ts'
import {
  baseButton,
  channelSamples,
  contrastLine,
  detailChecks,
  type EditorSpot,
  fixHint,
  gradient,
  ink,
  position,
  ratioAt,
  spot,
} from './paint.ts'
import { CHANNELS, CONTRAST } from './tuning.ts'

export const PICKER_COL = 2
const PLANE_MOST = 6
const PLANE_LEAST = 3
const ART_MOST = 7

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

  return spread(p.dim(text), keyZone('l', buttonOf(p, linkVerb(pair.on), 'idle')), width)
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

  const labels = FORMATS.map(([label]) => label)
  const chosen = FORMATS.findIndex(([, format]) => format === e.format)

  const formats = trackOf(p, labels, chosen, {
    thumb: e.slides.thumb('format', spanOf(labels, chosen)),
    zone: (i, text) => spot({ kind: 'format', format: FORMATS[i]?.[1] ?? e.format }, text),
  })

  const lines = [
    `${p.dim('╭─')}${p.dim(left)}${p.dim('─'.repeat(dashes))}${p.dim(right)}${p.dim('─╮')}`,
    ...planeLines(p, at, hex, width, rows, origin?.lch).map((line) => boxed(line)),
    boxed(
      spot(
        { kind: 'bar', channel: 2 },
        gradient(
          p,
          channelSamples(at, hue, width),
          e.slides.knob('hue', position(at.h, hue.min, hue.max, width)),
          e.mode === 'tune' && e.channel === 2,
          origin && position(origin.lch.h, hue.min, hue.max, width),
        ),
      ),
    ),
    boxed(contrastLine(p, e, Math.max(8, width - 11), origin?.ratio)),
    boxed(formats),
    boxed(valueLine(e, p, width)),
    ...(link ? [boxed(link)] : []),
    ...extra.map((line) => boxed(line)),
    p.dim(`╰${'─'.repeat(Math.max(0, outer - 2))}╯`),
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

  lines.push(...extra.map((line) => padded(line)))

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
  const chosen = FORMATS.findIndex(([, format]) => format === e.format)
  const segment = Math.max(1, Math.floor(popup.tabs.cols / FORMATS.length))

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
    tabs: {
      ...box(popup.tabs),
      active: e.slides.knob('format', chosen * segment) / segment,
      count: FORMATS.length,
    },
    field: box(popup.field),
    divider: popup.divider === undefined ? undefined : row + popup.divider,
    origin: origin && { ...origin.lch, color: origin.hex, at: along(origin.ratio) },
  }
}

export function picker(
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
