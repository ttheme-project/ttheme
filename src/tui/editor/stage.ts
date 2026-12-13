import {
  joints,
  type Layout,
  layoutOf,
  lights,
  paneLines,
  type Tile,
  tabNames,
  usesSlot,
  type validSpot,
} from '../../core/builder-layout.ts'
import type { Hex } from '../../core/color.ts'
import { isLight } from '../../core/contrast.ts'
import type { Colors } from '../../core/seeds.ts'
import { cells } from '../../core/text.ts'
import { cap } from '../keycaps.ts'
import { BG_RESET, open, type Paint, surfaceOf } from '../style.ts'
import type { Mock } from './art.ts'
import type { Box } from './art-canvas.ts'
import { LIGHTS } from './art-stage.ts'
import type { Area } from './backdrop.ts'
import { type Cellrow, crop, type Piece, widthOf } from './cells.ts'
import type { Editing } from './model.ts'
import { type EditorSpot, roleSgr } from './paint.ts'

const GROUND: EditorSpot = { kind: 'open', slot: 0 }

function groundOf(p: Paint, c: Colors, behind: boolean): string {
  return p.color ? `${behind ? BG_RESET : p.bg(c.background)}${p.fg(c.foreground)}` : ''
}

export function contentRows(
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

function sceneAt(e: Editing): number {
  const count = tabNames().length

  return ((e.scene % count) + count) % count
}

const LIGHTS_WIDTH = 2 * LIGHTS.length + 2

function lightsFit(width: number): boolean {
  return width >= 1 + LIGHTS_WIDTH + tabNames().reduce((n, name) => n + cells(name) + 3, 0)
}

export function titleBar(e: Editing, p: Paint, ui: Colors, width: number, flat: boolean): Cellrow {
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

export function frameRows(p: Paint, ui: Colors, ground: Hex, layout: Layout): [number, number, Cellrow][] {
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

export function stageOf(ui: Colors): Hex {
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

export function mockOf(e: Editing, ui: Colors, ground: Hex, layout: Layout, title: Cellrow, rows: number): Mock {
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
