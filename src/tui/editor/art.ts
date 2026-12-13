import type { Hex } from '../../core/color.ts'
import { PLANE_BOTTOM, PLANE_TOP, shareOf } from '../../core/plane.ts'
import { encodeRgba, type Rgba } from '../../core/png.ts'
import { colorless } from '../../terminals/osc.ts'
import { layersUnderCells, previewsPictures } from '../../terminals/terminal.ts'
import { placeAt, release, sendPng } from '../kitty.ts'
import { ART_Z, type Box, type Cell, ORIGIN_Z, PANEL_Z, type Point } from './art-canvas.ts'
import {
  contrastPixels,
  huePixels,
  type MasksOf,
  type PanelMasks,
  panelKey,
  panelLayout,
  panelMasks,
  panelPixels,
  planePixels,
  thumb,
} from './art-panel.ts'
import { chartPieces, mockPieces } from './art-stage.ts'

const FIRST_ID = 2 ** 31 - 128

const NAMES = [
  'panel',
  'plane',
  'hue',
  'contrast',
  'mark',
  'hue-thumb',
  'contrast-thumb',
  'origin',
  'hue-origin',
  'contrast-origin',
  'stage-top',
  'stage-top-left',
  'stage-top-right',
  'stage-bottom',
  'stage-bottom-left',
  'stage-bottom-right',
  'stage-left',
  'stage-right',
  'body-seam',
  'body-left',
  'body-right',
  'body-bottom',
  'tabs',
  'chart-lightness',
  'chart-lightness-grid',
  'chart-lightness-lit',
  'chart-chroma',
  'chart-chroma-grid',
  'chart-chroma-lit',
  'chart-hue',
  'chart-hue-grid',
  'chart-hue-lit',
] as const

type Env = Record<string, string | undefined>

export type Name = (typeof NAMES)[number]

export interface Drawn {
  lines: string[]
  art: Art | undefined
  mock?: Mock
  charts?: Chart[]
  helpTop?: number
}

export interface Chart {
  name: 'lightness' | 'chroma' | 'hue'
  box: Box
  ink: Hex
  rules: number[]
  ticks: number[]
  lit: { x: number; w: number; color: Hex }[]
  bars: { x0: number; x1: number; y: number; color: Hex }[]
  links: { from: Point; to: Point; color: Hex; alpha: number }[]
  dots: (Point & { color: Hex; ring: boolean })[]
}

export interface Mock {
  panel: Box
  frame: Box
  tabs: Box[]
  active: number
  stage: Hex
  bar: Hex
  track: Hex
  tab: Hex
  ink: Hex
  body: Hex
  dark: boolean
  lights?: false
}

export interface Art {
  panel: Box
  ground: Hex
  ink: Hex
  accent: Hex
  plane: Box & { h: number; l: number; c: number }
  hue: Box & { h: number; color: Hex }
  contrast: Box & { at: number; floor: number | undefined; color: Hex; lit: boolean }
  tabs: Box & { active: number; count: number }
  field: Box
  divider: number | undefined
  origin: { l: number; c: number; h: number; color: Hex; at: number } | undefined
}

export interface Piece {
  name: Name
  key: string
  box: Box
  z: number
  paint: () => Rgba
}

interface Shown {
  key: string
  id: number
  at: string
}

function piecesOf(art: Art, cell: Cell, masksOf: MasksOf): Piece[] {
  const size = `${cell.w}x${cell.h}`
  const radius = Math.max(4, Math.round(cell.h * 0.34))
  const along = (box: Box, at: number) => (box.col + 0.5 + at * (box.cols - 1)) * cell.w
  const middle = (box: Box) => (box.row + 0.5) * cell.h
  const plane = art.plane

  const yOf = (l: number) => {
    const sample = ((PLANE_TOP - l) / (PLANE_TOP - PLANE_BOTTOM)) * (plane.rows * 2 - 1)

    return plane.row * cell.h + ((Math.min(plane.rows * 2 - 1, Math.max(0, sample)) + 0.5) * cell.h) / 2
  }

  const markY = yOf(plane.l)

  const pieces: Piece[] = [
    {
      name: 'panel',
      key: `${size} ${panelKey(art)}`,
      box: { row: art.panel.row, col: art.panel.col - 1, cols: art.panel.cols + 2, rows: art.panel.rows + 1 },
      z: PANEL_Z,
      paint: () => panelPixels(art, cell, masksOf),
    },
    {
      name: 'plane',
      key: `${size} ${plane.cols}x${plane.rows} ${plane.h.toFixed(2)}`,
      box: plane,
      z: ART_Z,
      paint: () => planePixels(plane, plane.h, cell.h >= 24 ? { w: cell.w / 2, h: cell.h / 2 } : cell),
    },
    {
      name: 'hue',
      key: `${size} ${art.hue.cols}`,
      box: { ...art.hue, rows: 1 },
      z: ART_Z,
      paint: () => huePixels(art.hue, cell),
    },
    {
      name: 'contrast',
      key: `${size} ${art.contrast.cols} ${art.contrast.floor ?? '-'} ${art.contrast.lit} ${art.ink}`,
      box: { ...art.contrast, rows: 1 },
      z: ART_Z,
      paint: () => contrastPixels(art.contrast, art.ink, cell),
    },
    thumb('mark', along(plane, shareOf(plane.l, plane.c, plane.h)), markY, radius, undefined, cell),
    thumb('hue-thumb', along(art.hue, art.hue.h / 360), middle(art.hue), radius, art.hue.color, cell),
    thumb(
      'contrast-thumb',
      along(art.contrast, art.contrast.at),
      middle(art.contrast),
      radius,
      art.contrast.color,
      cell,
    ),
  ]

  const origin = art.origin

  if (origin) {
    const small = Math.max(3, Math.round(radius * 0.55))
    pieces.push(
      thumb(
        'origin',
        along(plane, shareOf(origin.l, origin.c, origin.h)),
        yOf(origin.l),
        small,
        origin.color,
        cell,
        ORIGIN_Z,
      ),
      thumb('hue-origin', along(art.hue, origin.h / 360), middle(art.hue), small, origin.color, cell, ORIGIN_Z),
      thumb(
        'contrast-origin',
        along(art.contrast, origin.at),
        middle(art.contrast),
        small,
        origin.color,
        cell,
        ORIGIN_Z,
      ),
    )
  }

  return pieces
}

export class PickerLayer {
  private cell: Cell = { w: 0, h: 0 }
  private readonly shown = new Map<Name, Shown>()
  private readonly made = new Map<Name, { key: string; png: Buffer }>()
  private stale = false
  private layout: { key: string; masks: PanelMasks } | undefined

  static of(env: Env, terminals: readonly string[]): PickerLayer | undefined {
    return colorless(env) || !previewsPictures(env, terminals) || !layersUnderCells(env) ? undefined : new PickerLayer()
  }

  get ready(): boolean {
    return this.cell.w > 0
  }

  measured(cell: Cell): void {
    if (this.cell.w === 0 && cell.w > 0 && cell.h > 0) {
      this.cell = cell
    }
  }

  resized(): void {
    this.stale = true
  }

  draw(art: Art | undefined, mock?: Mock, charts: readonly Chart[] = []): string {
    if (!this.ready) {
      return ''
    }

    const pieces = [
      ...(art ? piecesOf(art, this.cell, this.masksOf(art)) : []),
      ...(mock ? mockPieces(mock, this.cell) : []),
      ...chartPieces(charts, this.cell),
    ]

    const fresh = this.stale
    this.stale = false
    let out = ''

    for (const piece of pieces) {
      out += this.put(piece, fresh)
    }

    for (const [name, shown] of this.shown) {
      if (!pieces.some((piece) => piece.name === name)) {
        out += release(shown.id)
        this.shown.delete(name)
      }
    }

    return out
  }

  private masksOf(art: Art): MasksOf {
    return (width, height) => {
      const key = panelLayout(art, this.cell)

      if (this.layout?.key !== key) {
        this.layout = { key, masks: panelMasks(art, this.cell, width, height) }
      }

      return this.layout.masks
    }
  }

  clear(): string {
    const out = [...this.shown.values()].map((shown) => release(shown.id)).join('')
    this.shown.clear()

    return out
  }

  private put(piece: Piece, fresh: boolean): string {
    const at = `${piece.box.row};${piece.box.col};${piece.box.cols};${piece.box.rows}`
    const was = this.shown.get(piece.name)

    if (was && was.key === piece.key && !fresh) {
      if (was.at === at) {
        return ''
      }

      was.at = at

      return placeAt(was.id, piece.box, piece.z)
    }

    const base = FIRST_ID + NAMES.indexOf(piece.name) * 2
    const id = was?.id === base ? base + 1 : base
    this.shown.set(piece.name, { key: piece.key, id, at })

    return `${sendPng(id, this.png(piece))}${placeAt(id, piece.box, piece.z)}${was ? release(was.id) : ''}`
  }

  private png(piece: Piece): Buffer {
    const made = this.made.get(piece.name)

    if (made?.key === piece.key) {
      return made.png
    }

    const png = encodeRgba(piece.paint())
    this.made.set(piece.name, { key: piece.key, png })

    return png
  }
}
