import { type Hex, type Oklch, oklch } from '../../core/color.ts'
import { brightDrift, confusions, hueGap, lookalikes, offRole, ROLE_HUES, roleOf } from '../../core/contrast.ts'
import { need } from '../../core/need.ts'
import { BASE, colorsOf, gatedOf, slotLabel } from '../../core/slots.ts'
import {
  ANSI_SHORT,
  confusionNote,
  driftNote,
  lookalikeNote,
  outsideNote,
  editorWords as words,
} from '../../messages/tui/editor-screen.ts'
import { spread } from '../ansi.ts'
import { SEP } from '../parts.ts'
import { FG_RESET, INK_RESET, MARKS, type Paint } from '../style.ts'
import type { Chart } from './art.ts'
import type { Editing } from './model.ts'

const PLOT = 6
const SPAN = 40

function chart(
  p: Paint,
  e: Editing,
  shown: Hex[],
  pick: (o: Oklch) => number,
  top: number,
  bottom: number,
  rows: number,
  pictured: boolean,
): string[] {
  const step = (top - bottom) / (rows - 1)
  const lit = litColumns(e)
  const c = colorsOf(shown)
  const at = (hex: Hex) => Math.min(rows - 1, Math.max(0, Math.round((top - pick(oklch(hex))) / step)))

  return Array.from({ length: rows }, (_, r) => {
    const label = r % 2 === 0 ? (top - step * r).toFixed(top >= 1 ? 1 : 2).replace(/^0(?=\.\d\d)/, '') : ''

    if (pictured) {
      return `${label.padStart(4)} ${p.dim(r % 2 === 0 ? '┤' : '│')}${' '.repeat(SPAN)}`
    }

    const columns = Array.from({ length: 8 }, (_, k) => {
      const normal = need(c.ansi[k], 'an ANSI color')
      const bright = need(c.ansi[k + 8], 'an ANSI color')
      const n = at(normal) === r
      const b = at(bright) === r

      const cellOf = (j: number) => {
        if (j === 1 && n) return p.color ? `${p.fg(normal)}${MARKS.on}` : MARKS.on

        if (j === 3 && b) return p.color ? `${p.fg(bright)}${MARKS.off}` : MARKS.off

        return ' '
      }

      const cells = [0, 1, 2, 3, 4].map(cellOf).join('')

      return lit.has(k)
        ? p.color
          ? `${p.bg(c.selection)}${cells}${INK_RESET}`
          : cells
        : `${cells}${p.color ? FG_RESET : ''}`
    })

    return `${label.padStart(4)} ${p.dim(r % 2 === 0 ? '┤' : '│')}${columns.join('')}`
  })
}

function litColumns(e: Editing): Set<number> {
  const slots = e.mode === 'tune' ? e.scoped() : [e.slot()]

  return new Set(slots.filter((slot) => slot >= BASE.length).map((slot) => (slot - BASE.length) % 8))
}

function axisLabels(p: Paint, e: Editing): string {
  const lit = litColumns(e)

  return `      ${ANSI_SHORT.map((name, k) => (lit.has(k) ? p.bold(` ${name}  `) : p.dim(` ${name}  `))).join('')}`
}

function bandAt(angle: number): number {
  let best = -1
  let gap = 999

  for (const [role, hue] of ROLE_HUES) {
    const d = hueGap(angle, hue.center)

    if (d <= hue.width && d < gap) {
      gap = d
      best = role
    }
  }

  return best
}

function hueLines(p: Paint, shown: Hex[], pictured: boolean): string[] {
  const c = colorsOf(shown)
  const head = `${p.bold(words.hue)}   ${p.dim('0°        90°       180°      270°      360°')}`

  if (pictured) {
    return [head, `${p.dim(words.bands)} ${' '.repeat(SPAN)}`, '', '']
  }

  const band = Array.from({ length: SPAN }, (_, cell) => {
    const best = bandAt(cell * 9 + 4.5)

    return best < 0 ? ' ' : p.color ? `${p.fg(need(c.ansi[best], 'an ANSI color'))}─` : '─'
  }).join('')

  const dots = (offset: number, glyph: string) => {
    const cells = Array.from({ length: SPAN }, () => ' ')

    for (const role of ROLE_HUES.keys()) {
      const hex = need(c.ansi[role + offset], 'an ANSI color')
      const at = Math.min(SPAN - 1, Math.round(oklch(hex).h / 9))
      cells[at] = p.color ? `${p.fg(hex)}${glyph}${FG_RESET}` : glyph
    }

    return `      ${cells.join('')}`
  }

  return [head, `${p.dim(words.bands)} ${band}${p.color ? FG_RESET : ''}`, dots(0, MARKS.on), dots(8, MARKS.off)]
}

function levelChart(
  name: 'lightness' | 'chroma',
  e: Editing,
  shown: Hex[],
  pick: (o: Oklch) => number,
  span: { top: number; bottom: number; rows: number },
  ink: Hex,
  row: number,
): Chart {
  const c = colorsOf(shown)
  const { top, bottom, rows } = span
  const yOf = (hex: Hex) => 0.5 + Math.min(1, Math.max(0, (top - pick(oklch(hex))) / (top - bottom))) * (rows - 1)
  const dots: Chart['dots'] = []
  const links: Chart['links'] = []

  for (let k = 0; k < 8; k++) {
    const normal = need(c.ansi[k], 'an ANSI color')
    const bright = need(c.ansi[k + 8], 'an ANSI color')
    const from = { x: k * 5 + 1.5, y: yOf(normal) }
    const to = { x: k * 5 + 3.5, y: yOf(bright) }
    links.push({ from, to, color: ink, alpha: 0.3 })
    dots.push({ ...from, color: normal, ring: false }, { ...to, color: bright, ring: true })
  }

  return {
    name,
    box: { row, col: PLOT, cols: SPAN, rows },
    ink,
    rules: Array.from({ length: Math.ceil(rows / 2) }, (_, i) => i * 2 + 0.5),
    ticks: [],
    lit: [...litColumns(e)].map((k) => ({ x: k * 5, w: 5, color: c.selection })),
    bars: [],
    links,
    dots,
  }
}

function hueChart(shown: Hex[], ink: Hex, row: number): Chart {
  const c = colorsOf(shown)
  const bars: Chart['bars'] = []
  const dots: Chart['dots'] = []
  const links: Chart['links'] = []
  const across = (degrees: number) => (degrees * SPAN) / 360
  let from = 0
  let held = bandAt(0)

  for (let degrees = 0.25; degrees <= 360; degrees += 0.25) {
    const role = degrees === 360 ? -2 : bandAt(degrees)

    if (role !== held) {
      if (held >= 0) {
        bars.push({ x0: across(from), x1: across(degrees), y: 0.5, color: need(c.ansi[held], 'an ANSI color') })
      }

      from = degrees
      held = role
    }
  }

  for (const role of ROLE_HUES.keys()) {
    const normal = need(c.ansi[role], 'an ANSI color')
    const bright = need(c.ansi[role + 8], 'an ANSI color')
    const a = { x: across(oklch(normal).h), y: 1.5 }
    const b = { x: across(oklch(bright).h), y: 2.5 }

    if (!Number.isFinite(a.x) || !Number.isFinite(b.x)) {
      continue
    }

    if (Math.abs(a.x - b.x) <= SPAN / 2) {
      links.push({ from: a, to: b, color: normal, alpha: 0.55 })
    } else {
      const [low, high] = a.x < b.x ? [a, b] : [b, a]
      const seam = low.y + ((high.y - low.y) * low.x) / (low.x + SPAN - high.x)
      links.push(
        { from: low, to: { x: 0, y: seam }, color: normal, alpha: 0.55 },
        { from: { x: SPAN, y: seam }, to: high, color: normal, alpha: 0.55 },
      )
    }

    dots.push({ ...a, color: normal, ring: false }, { ...b, color: bright, ring: true })
  }

  return {
    name: 'hue',
    box: { row, col: PLOT, cols: SPAN, rows: 3 },
    ink,
    rules: [],
    ticks: [0, 90, 180, 270, 360].map(across),
    lit: [],
    bars,
    links,
    dots,
  }
}

function relationNotes(p: Paint, shown: Hex[]): string[] {
  const theme = gatedOf(shown)
  const name = (ansi: number) => slotLabel(BASE.length + ansi).name
  const hue = (ansi: number) => oklch(need(shown[BASE.length + ansi], 'the color of an ANSI slot')).h.toFixed(0)

  const notes = [
    ...brightDrift(theme)
      .filter(({ gap }) => gap > 25)
      .map(({ normal, gap }) => driftNote(name(normal), hue(normal), hue(normal + 8), gap.toFixed(0), SEP)),
    ...offRole(theme).map(({ slot, over }) => {
      const band = need(ROLE_HUES.get(roleOf(slot)), 'the hue band of a role')

      return outsideNote(name(slot), hue(slot), over.toFixed(0), `${band.name} ${band.center}±${band.width}°`, SEP)
    }),
    ...lookalikes(theme).map(([a, b]) => lookalikeNote(name(a), name(b))),
    ...confusions(theme).map(([a, b]) => confusionNote(name(a), name(b))),
  ]

  return notes.length > 0
    ? notes.map((note) => `${p.bold(MARKS.miss)} ${note}`)
    : [p.dim(`${MARKS.ok} ${words.allGood}`)]
}

export interface Plotted {
  lines: string[]
  charts: Chart[]
}

export function relations(
  p: Paint,
  e: Editing,
  width: number,
  height: number,
  full: boolean,
  ink: Hex | undefined,
): Plotted {
  const shown = e.shown()
  const maxC = Math.max(...shown.slice(BASE.length).map((hex) => oklch(hex).c))
  const topC = Math.max(0.2, Math.ceil(maxC / 0.05) * 0.05)
  const lines = [spread(p.bold(words.lightness), p.dim(words.levels), width)]
  const charts: Chart[] = []
  const pictures = (rows: number) => (width >= PLOT + SPAN && lines.length + rows <= height ? ink : undefined)

  const level = (
    name: 'lightness' | 'chroma',
    pick: (o: Oklch) => number,
    top: number,
    bottom: number,
    rows: number,
  ) => {
    const drawn = pictures(rows)

    if (drawn) {
      charts.push(levelChart(name, e, shown, pick, { top, bottom, rows }, drawn, lines.length))
    }

    lines.push(...chart(p, e, shown, pick, top, bottom, rows, drawn !== undefined))
  }

  level('lightness', (o) => o.l, 1, 0.3, 8)
  lines.push(axisLabels(p, e))

  if (full) {
    lines.push('', p.bold(words.chroma))
    level('chroma', (o) => o.c, topC, 0, 5)
    lines.push('')
    const drawn = pictures(4)

    if (drawn) {
      charts.push(hueChart(shown, drawn, lines.length + 1))
    }

    lines.push(...hueLines(p, shown, drawn !== undefined))
  }

  return { lines: [...lines, ...relationNotes(p, shown)].slice(0, height), charts }
}

export function moved(charts: readonly Chart[], rows: number, cols: number): Chart[] {
  return charts.map((chart) => ({
    ...chart,
    box: { ...chart.box, row: chart.box.row + rows, col: chart.box.col + cols },
  }))
}
