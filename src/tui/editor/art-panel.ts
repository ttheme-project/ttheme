import { type Hex, luminance, mix } from '../../core/color.ts'
import { edgeChroma, srgb } from '../../core/fix.ts'
import { need } from '../../core/need.ts'
import { PLANE_BOTTOM, PLANE_TOP, RAINBOW_C, RAINBOW_L, reach } from '../../core/plane.ts'
import type { Rgba } from '../../core/png.ts'
import {
  blend,
  type Box,
  canvas,
  type Cell,
  type Color,
  fill,
  type Mask,
  maskOf,
  paint,
  type Rgb,
  rgbaOf,
  rgbOf,
  roundRect,
  stroke,
  THUMB_Z,
} from './art-canvas.ts'
import type { Art, Name, Piece } from './art.ts'

export interface PanelMasks {
  shadow: Mask
  fill: Mask
  border: Mask
  track: Mask
  segment: Mask
  field: Mask
  divider: Mask | undefined
}

export function panelLayout(art: Art, cell: Cell): string {
  return `${cell.w}x${cell.h} ${panelKey({ ...art, ground: '#000000', ink: '#000000', accent: '#000000' })}`
}

export function panelMasks(art: Art, cell: Cell, width: number, height: number): PanelMasks {
  const { panel } = art
  const body = { x: cell.w, y: 0, w: panel.cols * cell.w, h: panel.rows * cell.h }
  const radius = Math.round(cell.h * 0.45)
  const lift = Math.round(cell.h * 0.18)
  const blur = cell.h * 0.6
  const line = Math.max(1, Math.round(cell.h / 22))
  const at = (box: Box) => ({ x: (box.col - panel.col + 1) * cell.w, y: (box.row - panel.row) * cell.h })
  const inset = Math.max(1, Math.round(cell.h * 0.08))
  const tabs = at(art.tabs)
  const track = { x: tabs.x, y: tabs.y + inset, w: art.tabs.cols * cell.w, h: cell.h - 2 * inset }
  const segment = Math.floor(art.tabs.cols / art.tabs.count) * cell.w
  const pad = Math.max(1, Math.round(inset / 2))
  const last = track.w - (art.tabs.count - 1) * segment
  const grown = Math.max(0, art.tabs.active - (art.tabs.count - 2))

  const active = {
    x: track.x + art.tabs.active * segment + pad,
    y: track.y + pad,
    w: segment + (last - segment) * grown - 2 * pad,
    h: track.h - 2 * pad,
  }

  const field = at(art.field)
  const box = { x: field.x, y: field.y + inset, w: art.field.cols * cell.w, h: cell.h - 2 * inset }

  const divider =
    art.divider === undefined
      ? undefined
      : { x: body.x + cell.w * 0.6, y: (art.divider - panel.row) * cell.h, w: body.w - cell.w * 1.2, h: line }

  const masks: PanelMasks = {
    shadow: maskOf(width, height, (x, y) => {
      const d = roundRect(x, y, body.x, lift, body.w, body.h, radius)

      return d > 0 && d < blur ? (1 - d / blur) ** 2 : 0
    }),
    fill: maskOf(width, height, fill(body, radius), body),
    border: maskOf(width, height, stroke(body, radius, line), body),
    track: maskOf(width, height, fill(track, track.h * 0.3), track),
    segment: maskOf(width, height, fill(active, active.h * 0.3), active),
    field: maskOf(width, height, stroke(box, box.h * 0.3, line), box),
    divider: divider && maskOf(width, height, () => 1, divider),
  }

  return masks
}

function surfaceOf(art: Pick<Art, 'ground' | 'ink'>) {
  const dark = luminance(art.ground) < 0.18

  return { dark, surface: mix(art.ground, art.ink, dark ? 0.07 : 0.04) }
}

export type MasksOf = (width: number, height: number) => PanelMasks

export function panelPixels(art: Art, cell: Cell, masksOf: MasksOf): Rgba {
  const image = canvas((art.panel.cols + 2) * cell.w, (art.panel.rows + 1) * cell.h)
  const masks = masksOf(image.width, image.height)
  const { dark, surface } = surfaceOf(art)
  paint(image, masks.shadow, [0, 0, 0, dark ? 0.45 : 0.18])
  paint(image, masks.fill, rgbaOf(surface))
  paint(image, masks.border, rgbaOf(art.ink, dark ? 0.16 : 0.2))
  paint(image, masks.track, rgbaOf(art.ink, dark ? 0.06 : 0.07))
  paint(image, masks.segment, rgbaOf(art.accent, dark ? 0.24 : 0.2))
  paint(image, masks.field, rgbaOf(art.ink, dark ? 0.22 : 0.28))

  if (masks.divider) {
    paint(image, masks.divider, rgbaOf(art.ink, dark ? 0.12 : 0.16))
  }

  return image
}

export function planePixels(box: Box, h: number, cell: Cell): Rgba {
  const image = canvas(Math.round(box.cols * cell.w), Math.round(box.rows * cell.h))
  const { width, height, data } = image
  const radius = Math.round(cell.h * 0.3)
  const span = Math.max(1, (box.cols - 1) * cell.w)
  const share = (x: number) => Math.min(1, Math.max(0, (x + 0.5 - cell.w / 2) / span))
  const rows = box.rows * 2 - 1

  const lightness = (y: number) =>
    PLANE_TOP - Math.min(1, Math.max(0, (((y + 0.5) / cell.h) * 2 - 0.5) / rows)) * (PLANE_TOP - PLANE_BOTTOM)

  let row: Rgb[] = []

  for (let y = 0; y < height; y++) {
    if (y % 2 === 0) {
      const l = lightness(y + 0.5)
      const most = reach(l, h)
      row = Array.from({ length: Math.ceil(width / 2) }, (_, k) =>
        rgbOf(srgb(l, share(k * 2 + 0.5) * most, h) ?? [0, 0, 0]),
      )
    }

    for (let x = 0; x < width; x++) {
      const near = (x < radius || x >= width - radius) && (y < radius || y >= height - radius)

      const coverage = near
        ? Math.min(1, Math.max(0, 0.5 - roundRect(x + 0.5, y + 0.5, 0, 0, width, height, radius)))
        : 1

      if (coverage <= 0) {
        continue
      }

      const color = need(row[x >> 1], 'the color of a column')
      const i = (y * width + x) * 4
      data[i] = color[0]
      data[i + 1] = color[1]
      data[i + 2] = color[2]
      data[i + 3] = Math.round(coverage * 255)
    }
  }

  return image
}

function pill(cell: Cell, cols: number) {
  const height = Math.max(4, Math.round(cell.h * 0.42))

  return { top: Math.round((cell.h - height) / 2), height, width: cols * cell.w }
}

export function huePixels(art: Art['hue'], cell: Cell): Rgba {
  const image = canvas(art.cols * cell.w, cell.h)
  const { top, height, width } = pill(cell, art.cols)

  const colors = Array.from({ length: width }, (_, x) => {
    const along = Math.min(1, Math.max(0, ((x + 0.5) / cell.w - 0.5) / Math.max(1, art.cols - 1)))
    const h = along * 360

    return rgbOf(srgb(RAINBOW_L, edgeChroma(RAINBOW_L, h, RAINBOW_C), h) ?? [0, 0, 0])
  })

  for (let y = top; y < top + height; y++) {
    for (let x = 0; x < width; x++) {
      const coverage = Math.min(1, Math.max(0, 0.5 - roundRect(x + 0.5, y + 0.5, 0, top, width, height, height / 2)))
      const color = need(colors[x], 'the color of a column')
      blend(image, x, y, [color[0], color[1], color[2], 1], coverage)
    }
  }

  return image
}

export function contrastPixels(art: Art['contrast'], ink: Hex, cell: Cell): Rgba {
  const image = canvas(art.cols * cell.w, cell.h)
  const { top, height, width } = pill(cell, art.cols)
  const tick = art.floor === undefined ? -1 : Math.round((art.floor * (art.cols - 1) + 0.5) * cell.w)
  const thin = Math.max(2, Math.round(height * 0.45))
  const thinTop = top + Math.round((height - thin) / 2)

  for (let y = thinTop; y < thinTop + thin; y++) {
    for (let x = 0; x < width; x++) {
      const coverage = Math.min(1, Math.max(0, 0.5 - roundRect(x + 0.5, y + 0.5, 0, thinTop, width, thin, thin / 2)))
      const passes = tick < 0 || x >= tick
      blend(image, x, y, rgbaOf(ink, passes ? (art.lit ? 0.5 : 0.36) : 0.14), coverage)
    }
  }

  if (tick >= 0) {
    const w = Math.max(2, Math.round(cell.w / 5))

    for (let y = top - 1; y < top + height + 1; y++) {
      for (let x = tick - Math.floor(w / 2); x < tick - Math.floor(w / 2) + w; x++) {
        blend(image, x, y, rgbaOf(ink, 0.85), 1)
      }
    }
  }

  return image
}

function thumbPixels(
  cols: number,
  rows: number,
  x: number,
  y: number,
  radius: number,
  fill: Hex | undefined,
  cell: Cell,
): Rgba {
  const image = canvas(cols * cell.w, rows * cell.h)
  const ring = Math.max(2, Math.round(radius * 0.3))
  const cover = (r: number, d: number) => Math.min(1, Math.max(0, r - d + 0.5))
  const dark: Color = [0, 0, 0, 0.5]

  for (let py = 0; py < image.height; py++) {
    for (let px = 0; px < image.width; px++) {
      const d = Math.hypot(px + 0.5 - x, py + 0.5 - y)

      if (fill) {
        blend(image, px, py, rgbaOf(fill), cover(radius - ring, d))
      } else {
        blend(image, px, py, dark, cover(radius - ring, d) - cover(radius - ring - 1, d))
      }

      blend(image, px, py, dark, cover(radius + 1, d) - cover(radius, d))
      blend(image, px, py, [255, 255, 255, 1], cover(radius, d) - cover(radius - ring, d))
    }
  }

  return image
}

export function thumb(
  name: Name,
  cx: number,
  cy: number,
  radius: number,
  fill: Hex | undefined,
  cell: Cell,
  z = THUMB_Z,
): Piece {
  const c0 = Math.floor((cx - radius - 2) / cell.w)
  const c1 = Math.floor((cx + radius + 2) / cell.w)
  const r0 = Math.floor((cy - radius - 2) / cell.h)
  const r1 = Math.floor((cy + radius + 2) / cell.h)
  const box = { row: r0, col: c0, cols: c1 - c0 + 1, rows: r1 - r0 + 1 }
  const x = Math.round((cx - c0 * cell.w) * 2) / 2
  const y = Math.round((cy - r0 * cell.h) * 2) / 2

  return {
    name,
    key: `${box.cols}x${box.rows} ${x},${y} ${radius} ${fill ?? '-'}`,
    box,
    z,
    paint: () => thumbPixels(box.cols, box.rows, x, y, radius, fill, cell),
  }
}

export function panelKey(art: Art): string {
  const { panel } = art
  const at = (box: Box) => `${box.row - panel.row},${box.col - panel.col},${box.cols}`
  const divider = art.divider === undefined ? '-' : art.divider - panel.row

  return `${panel.cols}x${panel.rows} ${art.ground} ${art.ink} ${art.accent} ${at(art.tabs)},${art.tabs.active}/${art.tabs.count} ${at(art.field)} ${divider}`
}
