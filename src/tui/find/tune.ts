import {
  type Edge,
  type EdgeBlock,
  type EdgeBlocks,
  frameCells,
  orbitLit,
  resetCells,
  resized,
  STRIP,
  stripFirst,
  type StripFit,
  stripFit,
  TUNE,
  TUNE_COLORINGS,
  TUNE_EDGES,
  TUNE_ROWS,
  TUNE_SIZE_LEAST,
  TUNE_SIZE_WHOLE,
  TUNE_VALUE_AT,
  tuneTrack,
} from '../../core/picture-panel.ts'
import { POSITIONS } from '../../core/theme.ts'
import { resetButton } from '../../messages/tui/builder.ts'
import { lineStep } from '../keys.ts'
import type { Action } from '../kit/action.ts'
import type { Placement } from '../kitty.ts'
import { cut } from '../line.ts'
import { MARKS, open } from '../style.ts'
import { type Span, spanOf } from '../track.ts'
import type { LinkKeys } from './credits.ts'
import { credits, linkFocus } from './credits.ts'
import { B, beat, D, findHovers, type FindLine, frameBox, HEAVY, lineOf, ROUND, type Seen, trackParts } from './draw.ts'
import { SAMPLE_REACH, STRIP_ID, TUNE_PER_ROW } from './layout.ts'
import { loaderFade } from './loader.ts'
import { pictureBusy, redrawing } from './notes.ts'
import type { Paint } from './paint.ts'
import type { FindSpot, FindView, Owns, Tile, TrialView, TunePanel } from './types.ts'

const TUNE_WIDE = 44
export const TUNE_WIDEST = 64
export const TUNE_BESIDE = SAMPLE_REACH + TUNE_WIDE + 4

interface TuneView extends Pick<FindView, 'tune' | 'untuned' | 'coloring' | 'fill'> {
  edge: Edge
  picked: boolean
  blocks: EdgeBlocks
  tuning?: TunePanel
  slide?: (name: string, target: Span) => Span
}

export function edgePicked(view: Pick<FindView, 'sticker' | 'stickerDefault' | 'shown'>): boolean {
  return view.sticker !== view.stickerDefault || view.shown?.cut === 'off'
}

function tunedField(view: TuneView, field: number): boolean {
  const { tune, untuned } = view

  return field === TUNE.size
    ? tune.size !== untuned.size
    : field === TUNE.position
      ? tune.at !== untuned.at
      : field === TUNE.opacity && tune.opacity !== untuned.opacity
}

function opacityText(opacity: number): string {
  return opacity.toFixed(2)
}

export interface PanelDrawn {
  spun: boolean
  sourced: boolean
}

export function tunePanel(
  lines: FindLine[],
  images: Placement[],
  top: number,
  left: number,
  wide: number,
  rows: number,
  view: Seen,
  accent: string,
): PanelDrawn {
  const tall = rows - top >= 24
  const head = top + 1
  const r0 = top + (tall ? STRIP.rows + 5 : 2)
  const col = left + 2
  const end = left + wide - 3
  const tuning = view.mode.on === 'tune' ? view.mode : undefined
  const onLinks = linkFocus(view) !== undefined
  const browsing = tuning === undefined && !onLinks
  const sourced = r0 + 13 < rows - 2

  for (let r = head; r < r0 + 8; r++) {
    lines[r]?.put(left + 1, ' '.repeat(wide - 2))
  }

  frameBox(lines, top, left, r0 + 9 - top, wide, onLinks ? D : accent)
  lines[top]?.run(left + 2, [[' Picture ', onLinks ? D : B + accent]])

  if (sourced) {
    for (let r = r0 + 10; r < r0 + 13; r++) {
      lines[r]?.put(left + 1, ' '.repeat(wide - 2))
    }

    frameBox(lines, r0 + 9, left, 5, wide, onLinks ? accent : D)
    lines[r0 + 9]?.run(left + 2, [[' Source ', onLinks ? B + accent : D]])
    credits(lines, r0 + 10, col, col + TUNE_VALUE_AT, end, view, accent)
  }

  lines[top]?.right(end + 1, [[` ${cut(view.palette, wide - 16)} `, accent]])

  if (browsing) {
    lines[head]?.put(col, MARKS.focus, accent, undefined, { kind: 'field', field: -1 })
  }

  lines[head]?.put(col + 2, 'Pictures', browsing ? B : D, undefined, { kind: 'field', field: -1 })
  lines[head]?.right(end + 1, [[`${view.focus + 1}/${view.tiles.length}`, D]])
  let spun = false

  if (tall) {
    const fit = stripFit(view.tiles.length, TUNE_PER_ROW, end - col)

    for (let r = head + 1; r <= head + STRIP.rows + 2; r++) {
      lines[r]?.mark(col, end - col + 1, { kind: 'field', field: -1 })
    }

    const over = findHovers(view, { kind: 'tile', index: 0 }) ? view.pointer : undefined
    const shown = pictureStrip(lines, images, head, col, view.tiles, view.focus, fit, browsing, accent, over)

    const tile = view.tiles[view.focus]

    const lap = frameCells(fit.cols, fit.rows)

    if (tile && pictureBusy(view, tile.key, lap) && (redrawing(view, tile.key, lap) || loaderFade(view) > 0)) {
      frameSpinner(lines, head + 1, shown, fit, beat(view), accent)
      spun = true
    }
  }

  tuneRows(
    lines,
    r0,
    col,
    end,
    {
      tune: view.tune,
      untuned: view.untuned,
      coloring: view.coloring,
      edge: view.shown?.outline ?? 'whole',
      picked: edgePicked(view),
      blocks: view.shown?.blocks ?? {},
      fill: view.fill,
      ...(tuning ? { tuning } : {}),
      ...(view.slides ? { slide: (name: string, target: Span) => view.slides?.thumb(name, target) ?? target } : {}),
    },
    accent,
  )

  return { spun, sourced }
}

function frameEdge(w: number, h: number): [number, number, string][] {
  const [topLeft, across, topRight, side, bottomLeft, bottomRight] = HEAVY

  return [
    ...Array.from({ length: w }, (_, c): [number, number, string] => [
      0,
      c,
      c === 0 ? topLeft : c === w - 1 ? topRight : across,
    ]),
    ...Array.from({ length: h - 2 }, (_, r): [number, number, string] => [r + 1, w - 1, side]),
    ...Array.from({ length: w }, (_, c): [number, number, string] => [
      h - 1,
      w - 1 - c,
      c === 0 ? bottomRight : c === w - 1 ? bottomLeft : across,
    ]),
    ...Array.from({ length: h - 2 }, (_, r): [number, number, string] => [h - 2 - r, 0, side]),
  ]
}

function frameSpinner(lines: FindLine[], row: number, col: number, fit: StripFit, tick: number, accent: string): void {
  const edge = frameEdge(fit.cols + 2, fit.rows + 2)
  const tip = (tick * STRIP.step) % edge.length

  edge.forEach(([down, across, glyph], i) => {
    lines[row + down]?.put(col + across, glyph, (orbitLit(i, tip, edge.length) ? B : D) + accent)
  })
}

export function drawnFrameSpinner(
  fit: StripFit,
  tick: number,
  cols: number,
  rows: number,
  row: number,
  col: number,
): string[] {
  const lines = Array.from({ length: rows }, () => lineOf(cols))
  frameSpinner(lines, row, col, fit, tick, open('accent'))

  return lines.map((line) => line.render())
}

function pictureStrip(
  lines: FindLine[],
  images: Placement[],
  head: number,
  col: number,
  tiles: readonly Pick<Tile, 'thumb'>[],
  focus: number,
  fit: StripFit,
  lit: boolean,
  accent: string,
  over?: { row: number; col: number },
): number {
  const { show, cols: thumb, rows } = fit
  const first = stripFirst(focus, tiles.length, show)
  const pitch = thumb + STRIP.gap

  for (let i = 0; i < show && first + i < tiles.length; i++) {
    const x = col + i * pitch
    const current = first + i === focus
    const path = tiles[first + i]?.thumb

    const hovered =
      over !== undefined && over.row > head && over.row <= head + rows + 2 && over.col >= x && over.col <= x + thumb + 1

    const sgr = current ? (lit ? B + accent : D) : hovered ? accent : D

    frameBox(lines, head + 1, x, rows + 2, thumb + 2, sgr, current ? HEAVY : ROUND)

    for (let r = head + 1; r <= head + rows + 2; r++) {
      lines[r]?.mark(x, thumb + 2, { kind: 'tile', index: first + i })
    }

    if (path) {
      images.push({ id: STRIP_ID + i, path, row: head + 2, col: x + 1, cols: thumb, rows, z: -1 })
    }
  }

  return col + (focus - first) * pitch
}

export function drawnPictureStrip(
  count: number,
  focus: number,
  perRow: number,
  cols: number,
  rows: number,
  head: number,
  col: number,
  end: number,
): string[] {
  const lines = Array.from({ length: rows }, () => lineOf(cols))
  const tiles = Array.from({ length: count }, () => ({}))
  pictureStrip(lines, [], head, col, tiles, focus, stripFit(count, perRow, end - col), true, open('accent'))

  return lines.map((line) => line.render())
}

export function drawnTuneRows(
  view: TuneView,
  cols: number,
  rows: number,
  r0: number,
  col: number,
  end: number,
): string[] {
  const lines = Array.from({ length: rows }, () => lineOf(cols))
  tuneRows(lines, r0, col, end, view, open('accent'))

  return lines.map((line) => line.render())
}

function tuneRows(lines: FindLine[], r0: number, col: number, end: number, view: TuneView, accent: string): void {
  const track = tuneTrack(col, end)
  const lo = TUNE_SIZE_LEAST
  const hi = Math.max(TUNE_SIZE_WHOLE, view.fill ?? 0)
  const valueAt = col + TUNE_VALUE_AT
  const reset = resetCells(col, end)

  for (const [k, { label, row }] of TUNE_ROWS.entries()) {
    const r = r0 + row
    const on = view.tuning?.field === k
    const style = on ? B : D

    if (on) {
      lines[r]?.put(col, MARKS.focus, accent, undefined, { kind: 'field', field: k })
    }

    lines[r]?.put(col + 2, label, style, undefined, { kind: 'field', field: k })

    if (k === TUNE.colors) {
      choiceRow(
        lines[r],
        valueAt,
        TUNE_COLORINGS,
        view.coloring,
        on,
        (coloring) => ({ kind: 'coloring', coloring }),
        (target) => view.slide?.('colors', target) ?? target,
      )

      continue
    }

    if (k === TUNE.edge) {
      choiceRow(
        lines[r],
        valueAt,
        TUNE_EDGES,
        view.edge,
        on,
        (edge) => ({ kind: 'edge', edge }),
        (target) => view.slide?.('edge', target) ?? target,
        view.blocks,
      )

      if (view.picked) {
        putReset(lines[r], end, reset, k)
      }

      continue
    }

    let value: string

    if (k === TUNE.position) {
      for (let i = 1; i <= 9; i++) {
        const here = i === view.tune.at
        const line = lines[r - 1 + Math.floor((i - 1) / 3)]
        const at = valueAt + ((i - 1) % 3) * 3
        line?.mark(at - 1, 3, { kind: 'place', at: i })
        line?.put(at, here ? '■' : MARKS.spot, here ? B + accent : D, undefined, { kind: 'place', at: i })
      }

      value = POSITIONS[view.tune.at - 1] ?? 'center'
    } else {
      let knob: number

      if (k === TUNE.size) {
        const { size } = view.tune
        knob = size === 'fill' ? track - 1 : Math.floor(((size - lo) * (track - 1)) / (hi - lo + 1))
        value = size === 'fill' ? 'fill' : `${size}%`
      } else {
        knob = Math.floor((Math.round(view.tune.opacity * 100) * (track - 1)) / 100)
        value = opacityText(view.tune.opacity)
      }

      knob = Math.max(0, Math.min(track - 1, knob))
      knob = view.slide?.(k === TUNE.size ? 'size' : 'opacity', { x: knob, w: 1 }).x ?? knob
      lines[r]?.run(valueAt, [
        ['━'.repeat(knob), accent],
        [MARKS.on, B],
        ['─'.repeat(track - 1 - knob), D, undefined, { kind: 'track', field: k }],
      ])
      lines[r]?.mark(valueAt, track, { kind: 'track', field: k })
    }

    lines[r]?.right(end - reset, [[value, style]])

    if (tunedField(view, k)) {
      putReset(lines[r], end, reset, k)
    }
  }
}

function putReset(line: FindLine | undefined, end: number, cells: number, field: number): void {
  if (cells > 0) {
    line?.put(end - cells + 1, ` ${resetButton()} `, open('chip'), undefined, { kind: 'reset', field })
  }
}

function choiceRow<T extends string>(
  line: FindLine | undefined,
  from: number,
  choices: readonly (readonly [T, string])[],
  held: T,
  on: boolean,
  spot: (choice: T) => FindSpot,
  slide: (target: Span) => Span,
  blocks: Partial<Record<T, EdgeBlock>> = {},
): void {
  const labels = choices.map(([, word]) => word)

  const at = Math.max(
    0,
    choices.findIndex(([choice]) => choice === held),
  )

  const parts = trackParts(labels, at, open(on ? 'pill' : 'chip'), (i) => spot(choices[i]?.[0] ?? held), {
    thumb: slide(spanOf(labels, at)),
    off: choices.map(([choice]) => choice !== held && blocks[choice] !== undefined),
  })

  line?.run(from, parts)
}

const PLACE_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9']

const STEPS = new Map([
  ['left', -1],
  ['right', 1],
  ['shift-left', -10],
  ['shift-right', 10],
])

interface Host {
  view: Owns<TrialView>
  paint: Paint
  links: LinkKeys
  step: (key: string) => void
  swap: () => void
  recolor: () => void
  edge: (edge: Edge) => void
  followEdge: () => void
  tuned: (change: () => void, run?: string) => void
  install: () => void
  back: () => void
}

export class TuneKeys {
  private readonly view: Owns<TrialView>
  private readonly paint: Paint
  private readonly links: LinkKeys
  private readonly step: (key: string) => void
  private readonly swap: () => void
  private readonly recolor: () => void
  private readonly edge: (edge: Edge) => void
  private readonly followEdge: () => void
  private readonly tuned: (change: () => void, run?: string) => void
  private readonly install: () => void
  private readonly back: () => void

  constructor(host: Host) {
    this.view = host.view
    this.paint = host.paint
    this.links = host.links
    this.step = host.step
    this.swap = host.swap
    this.recolor = host.recolor
    this.edge = host.edge
    this.followEdge = host.followEdge
    this.tuned = host.tuned
    this.install = host.install
    this.back = host.back
  }

  actions(): Action[] {
    const panel = this.view.mode

    if (panel.on !== 'tune') {
      return []
    }

    const field = panel.field

    return [
      { name: 'next', keys: ['.', ','], run: (key) => this.step(key) },
      { name: 'swap', keys: ['x'], run: () => this.swap() },
      { name: 'move', keys: ['down', 'up', 'ctrl-j', 'ctrl-k'], run: (key) => this.move(field, key) },
      { name: 'adjust', keys: ['right', 'left', 'shift-right', 'shift-left'], run: (key) => this.adjust(field, key) },
      { name: 'place', keys: PLACE_KEYS, run: (key) => this.place(key) },
      { name: 'reset', keys: ['='], run: () => this.reset(field) },
      { name: 'reset-all', keys: ['+'], run: () => this.resetAll() },
      { name: 'install', keys: ['enter'], run: () => this.installTuned() },
      { name: 'recolor', keys: ['c'], run: () => this.recolor() },
      { name: 'back', keys: ['esc'], run: () => this.close() },
    ]
  }

  private move(field: number, key: string): void {
    const next = field + ((lineStep(key) ?? 0) < 0 ? -1 : 1)
    this.view.mode =
      next < TUNE.colors
        ? { on: 'try' }
        : next > TUNE.opacity
          ? this.links.sources({ on: 'try' })
          : { on: 'tune', field: next }

    this.paint.draw()
  }

  private adjust(field: number, key: string): void {
    const view = this.view
    const step = STEPS.get(key) ?? 0

    if (field === TUNE.colors) {
      this.recolor()

      return
    }

    if (field === TUNE.edge) {
      const edges = TUNE_EDGES.map(([edge]) => edge)
      const next = edges[edges.indexOf(view.shown?.outline ?? 'whole') + Math.sign(step)]

      if (next) {
        this.edge(next)
      }

      return
    }

    this.tuned(() => {
      const { tune } = view

      if (field === TUNE.size) {
        tune.size = resized(tune.size, step, view.fill ?? 0)
      } else if (field === TUNE.position) {
        tune.at = ((tune.at - 1 + Math.sign(step) + 9) % 9) + 1
      } else {
        tune.opacity = Math.max(0, Math.min(100, Math.round(tune.opacity * 100) + step)) / 100
        view.rescale = undefined
      }
    }, String(field))
  }

  private place(key: string): void {
    this.view.mode = { on: 'tune', field: TUNE.position }
    this.tuned(() => {
      this.view.tune.at = Number(key)
    })
  }

  private reset(field: number): boolean {
    if (field === TUNE.edge) {
      this.followEdge()

      return true
    }

    if (field === TUNE.colors) {
      return false
    }

    this.tuned(() => {
      const { tune, untuned: base } = this.view

      if (field === TUNE.size) {
        tune.size = base.size
      } else if (field === TUNE.position) {
        tune.at = base.at
      } else {
        tune.opacity = base.opacity
        this.view.rescale = undefined
      }
    })

    return true
  }

  private resetAll(): void {
    this.tuned(() => {
      this.view.tune = { ...this.view.untuned }
      this.view.rescale = undefined
    })
  }

  private installTuned(): void {
    this.view.mode = { on: 'try' }
    this.install()
    this.paint.draw()
  }

  private close(): void {
    this.view.mode = { on: 'try' }
    this.back()
  }
}
