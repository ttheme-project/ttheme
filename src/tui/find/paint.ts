import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { type Hex, rgb } from '../../core/color.ts'
import { cells } from '../../core/text.ts'
import type { Renderer } from '../../pictures/render.ts'
import { cutOf, type Stage, stageOf } from '../../pictures/stage.ts'
import {
  cropsInBands,
  layersUnderCells,
  movesPlacements,
  readsFiles,
  viewsInWindow,
  viewVar,
  wipesPlacements,
} from '../../terminals/terminal.ts'
import type { Mouse } from '../keys.ts'
import type { Snapshot } from '../kit/component.ts'
import type { Placement } from '../kitty.ts'
import { place, pngSize, release, SOLID, solid, transmit, unplace } from '../kitty.ts'
import { chase, GLIDE } from '../motion.ts'
import { type Frame, Screen } from '../screen.ts'
import type { Hit } from '../zones.ts'
import { findHovers, findTips } from './draw.ts'
import { gridLayout, TILE, TRY_ID } from './layout.ts'
import { renderFind } from './screen.ts'
import type { Grid } from './session.ts'
import { isFindSpot, layerOf, type Owns, type PaintView, type Query } from './types.ts'

const COVER_ID = 2 ** 31 - 3
const ANCHOR_ID = 2 ** 31 - 2
const COVER_Z = -1073741827
const ANCHOR_Z = -1073741828
const BAND_ID = 3 * 2 ** 30
const BANDS_HELD = 256

interface Canvas {
  view: Owns<PaintView>
  grid: () => Grid
  background: Hex
  renders: Renderer
  scratch: string
  signal: AbortSignal
  write: (text: string) => void
  snapshot: () => Snapshot
}

export class Paint {
  private readonly screen: Screen
  private gliding?: NodeJS.Timeout
  private readonly sent = new Map<number, string>()
  private readonly placed = new Map<number, string>()
  private covered = ''
  private anchored = false
  private viewed = ''
  private readonly sizes = new Map<string, { width: number; height: number }>()
  private readonly bands = cropsInBands(process.env)
  private readonly files = readsFiles(process.env)
  private readonly moves = movesPlacements(process.env)
  private readonly layers = layersUnderCells(process.env)
  private readonly wipes = wipesPlacements(process.env)
  private readonly views = viewsInWindow(process.env)
  private readonly bandFiles = new Map<string, { id: number; path: string; ready: boolean }>()
  private nextBand = BAND_ID

  private readonly view: Owns<PaintView>
  private readonly grid: () => Grid
  private readonly background: Hex
  private readonly renders: Renderer
  private readonly scratch: string
  private readonly signal: AbortSignal
  private readonly write: (text: string) => void
  private readonly snapshot: () => Snapshot

  constructor(canvas: Canvas) {
    this.view = canvas.view
    this.grid = canvas.grid
    this.background = canvas.background
    this.renders = canvas.renders
    this.scratch = canvas.scratch
    this.signal = canvas.signal
    this.write = canvas.write
    this.snapshot = canvas.snapshot
    this.screen = new Screen({
      write: (text) => this.write(text),
      view: () => this.frame(),
      beat: () => {
        this.view.beat++
      },
    })
  }

  draw(): void {
    if (!this.signal.aborted) {
      this.screen.request()
    }
  }

  soon(): void {
    if (!this.signal.aborted) {
      this.screen.soon()
    }
  }

  flush(): void {
    if (!this.signal.aborted) {
      this.screen.now()
    }
  }

  point(event: Mouse): Hit | undefined {
    return this.screen.point(event)
  }

  drop(): void {
    this.screen.drop()
  }

  hover(event: Mouse | undefined): void {
    if (!this.signal.aborted) {
      this.view.pointer = event && { row: event.row, col: event.col }
      this.screen.hover(event)
    }
  }

  private frame(): Frame | undefined {
    if (this.signal.aborted) {
      return undefined
    }

    const { cols, rows, cell } = this.grid()
    const frame = renderFind(this.view, cols, rows)
    const layer = layerOf(this.view)
    this.view.loaderFrom = frame.loader ? (this.view.loaderFrom ?? this.view.beat) : undefined

    if (frame.helpTop !== undefined && layer.on === 'help') {
      layer.help.scrolled(frame.helpTop)
    }

    return {
      lines: frame.lines,
      zones: frame.zones,
      hovers: (target) => findHovers(this.view, isFindSpot(target) ? target : undefined),
      after: (wiped) => this.images(frame.images, wiped, cell),
      ...(layer.on === 'query' ? { cursor: this.caret(layer.query) } : {}),
      ticking: frame.tick,
      moving: this.view.slides?.moving() === true,
      tips: findTips(this.view),
      snapshot: this.snapshot,
    }
  }

  private stage(): Stage {
    const { cols, rows, cell, padding } = this.grid()

    return stageOf(cols, rows, cell, padding)
  }

  private anchor(stage: Stage): string {
    if (!this.layers || !stage.reaches || this.anchored) {
      return ''
    }

    this.anchored = true

    return `\x1b_Ga=t,f=32,s=1,v=1,i=${ANCHOR_ID},q=2;AAAAAA==\x1b\\\x1b[H\x1b_Ga=p,i=${ANCHOR_ID},p=${ANCHOR_ID},c=1,r=1,C=1,z=${ANCHOR_Z},q=2\x1b\\`
  }

  private spread(p: Placement, stage: Stage, cell: Grid['cell']): string | undefined {
    const size = this.sizes.get(p.path) ?? pngSize(p.path)

    if (size) {
      this.sizes.set(p.path, size)
    }

    const cut = size && cutOf(size.width, size.height, stage.box, stage.box, cell, true)

    if (!cut) {
      return undefined
    }

    return `P=${ANCHOR_ID},Q=${ANCHOR_ID},H=${cut.col},V=${cut.row},X=${cut.X},Y=${cut.Y},x=${cut.x},y=${cut.y},w=${cut.w},h=${cut.h},c=${cut.cols},r=${cut.rows}`
  }

  private images(images: Placement[], wiped: ReadonlySet<number>, cell: Grid['cell']): string {
    const stage = this.stage()
    let out = this.anchor(stage)
    const keep = new Set<number>()
    let tried: Placement | undefined

    for (const wanted of images) {
      if (this.views && wanted.id >= TRY_ID) {
        tried = wanted
        continue
      }

      const p = this.bands ? this.banded(wanted) : wanted

      if (!p) {
        continue
      }

      if (this.wipes && wiped.values().some((r) => r >= p.row && r < p.row + p.rows)) {
        this.placed.delete(p.id)
      }

      keep.add(p.id)

      if (this.sent.get(p.id) !== p.path) {
        const data = transmit(p, this.files)

        if (data === undefined) {
          continue
        }

        out += data
        this.sent.set(p.id, p.path)
        this.placed.delete(p.id)
      }

      const spread = wanted.id >= TRY_ID && stage.reaches ? this.spread(p, stage, cell) : undefined
      const at = spread ?? `${p.row};${p.col};${p.cols};${p.rows};${p.crop};${p.z}`

      if (this.placed.get(p.id) !== at) {
        if (!this.moves && this.placed.has(p.id)) {
          out += unplace(p.id)
        }

        out += spread ? `\x1b_Ga=p,i=${p.id},p=${p.id},${spread},C=1,z=${p.z},q=2\x1b\\` : place(p, cell)
        this.placed.set(p.id, at)
      }
    }

    for (const id of this.sent.keys()) {
      if (!keep.has(id)) {
        out += release(id)
        this.sent.delete(id)
        this.placed.delete(id)
      }
    }

    return out + (this.views ? this.backdrop(tried) : this.cover(stage))
  }

  glide(): void {
    if (this.bands) {
      this.prebake()
    }

    if (this.gliding) {
      return
    }

    const { cols, rows } = this.grid()
    const span = gridLayout(cols, rows).height

    const step = (): void => {
      const view = this.view
      const target = view.top * TILE.height
      const d = target - view.scroll

      if (d === 0 || view.mode.on !== 'grid') {
        view.scroll = target
        const settled = this.gliding !== undefined
        this.gliding = undefined

        if (settled) {
          this.draw()
        }

        return
      }

      view.scroll = chase(view.scroll, target, { span })
      this.draw()
      this.gliding = setTimeout(step, GLIDE)
    }

    step()
  }

  snap(): void {
    clearTimeout(this.gliding)
    this.gliding = undefined
    this.view.scroll = this.view.top * TILE.height
  }

  resized(): void {
    this.screen.reset()
  }

  stop(): void {
    this.screen.stop()
    clearTimeout(this.gliding)
  }

  private prebake(): void {
    const view = this.view
    const { cols, rows } = this.grid()

    for (const p of renderFind({ ...view, scroll: view.top * TILE.height }, cols, rows).images) {
      if (p.crop !== undefined) {
        this.band(p.path, p.crop, p.rows)
      }
    }
  }

  private cover(stage: Stage): string {
    const { cols, rows } = this.grid()
    const at = `${cols};${rows};${stage.margin?.x ?? 0};${stage.margin?.y ?? 0}`

    if (!this.layers || this.covered === at) {
      return ''
    }

    let out = ''

    if (!this.covered) {
      out += solid(COVER_ID, rgb(this.background))
    } else if (!this.moves) {
      out += unplace(COVER_ID)
    }

    this.covered = at

    if (stage.margin) {
      const { x, y } = stage.margin

      return `${out}\x1b_Ga=p,i=${COVER_ID},p=${COVER_ID},P=${ANCHOR_ID},Q=${ANCHOR_ID},H=${-x},V=${-y},c=${cols + 2 * x},r=${rows + 2 * y},${SOLID},C=1,z=${COVER_Z},q=2\x1b\\`
    }

    return `${out}\x1b[H\x1b_Ga=p,i=${COVER_ID},p=${COVER_ID},c=${cols},r=${rows},${SOLID},C=1,z=${COVER_Z},q=2\x1b\\`
  }

  private backdrop(tried: Placement | undefined): string {
    const { w: W, h: H } = this.stage().box

    const view = tried
      ? `${this.background}|${tried.path}|1|${W}|${H}|${W}|${H}|0|0|${tried.at ?? 5}|cover`
      : `${this.background}||1|${W}|${H}|0|0|0|0|5|cover`

    if (view === this.viewed) {
      return ''
    }

    this.viewed = view

    return viewVar(view)
  }

  private caret(query: Query): string {
    return `\x1b[1;${Math.min(this.grid().cols, cells(`⌕ ${query.text}`) + 1)}H`
  }

  private banded(p: Placement): Placement | undefined {
    if (p.crop === undefined) {
      return p
    }

    const band = this.band(p.path, p.crop, p.rows, !this.gliding)

    return band?.ready ? { ...p, id: band.id, path: band.path, crop: undefined } : undefined
  }

  private band(
    from: string,
    crop: number,
    rows: number,
    make = true,
  ): { id: number; path: string; ready: boolean } | undefined {
    const key = `${from}|${crop}|${rows}`
    const held = this.bandFiles.get(key)

    if (held || !make) {
      return held
    }

    const { cell } = this.grid()
    const id = this.nextBand++
    const made = { id, path: join(this.scratch, `band-${id}.png`), ready: false }
    this.bandFiles.set(key, made)
    this.renders
      .run({ job: 'band', from, to: made.path, y: crop * cell.h, height: rows * cell.h })
      .then(() => {
        made.ready = true
        this.draw()
      })
      .catch(() => {})
    this.trimBands()

    return made
  }

  private trimBands(): void {
    for (const [key, band] of this.bandFiles) {
      if (this.bandFiles.size <= BANDS_HELD) {
        return
      }

      if (band.ready && !this.sent.has(band.id)) {
        this.bandFiles.delete(key)
        rmSync(band.path, { force: true })
      }
    }
  }
}
