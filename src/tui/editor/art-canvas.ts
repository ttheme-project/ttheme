import { type Hex, rgb } from '../../core/color.ts'
import { need } from '../../core/need.ts'
import type { Rgba } from '../../core/png.ts'

export const STAGE_Z = -1073741836
export const TABS_Z = -1073741835
export const BODY_Z = -1073741834
export const PANEL_Z = -1073741828
export const ART_Z = -1073741827
export const ORIGIN_Z = -1073741826
export const THUMB_Z = -1073741825

export type Color = [number, number, number, number]

export type Rgb = [number, number, number]

export function rgbOf(color: readonly number[]): Rgb {
  return [
    need(color[0], 'the red of a color'),
    need(color[1], 'the green of a color'),
    need(color[2], 'the blue of a color'),
  ]
}

export interface Cell {
  w: number
  h: number
}

export interface Box {
  row: number
  col: number
  cols: number
  rows: number
}

export interface Point {
  x: number
  y: number
}

export function canvas(width: number, height: number): Rgba {
  return { width, height, data: new Uint8Array(width * height * 4) }
}

export function blend(image: Rgba, x: number, y: number, color: Color, cover: number): void {
  const a = color[3] * cover

  if (a <= 0 || x < 0 || y < 0 || x >= image.width || y >= image.height) {
    return
  }

  const i = (y * image.width + x) * 4
  const d = image.data

  if (a >= 1) {
    d[i] = color[0]
    d[i + 1] = color[1]
    d[i + 2] = color[2]
    d[i + 3] = 255

    return
  }

  const da = (d[i + 3] ?? 0) / 255
  const out = a + da * (1 - a)

  const mixed = (k: number, over: number) => Math.round((over * a + (d[i + k] ?? 0) * da * (1 - a)) / out)

  d[i] = mixed(0, color[0])
  d[i + 1] = mixed(1, color[1])
  d[i + 2] = mixed(2, color[2])

  d[i + 3] = Math.round(out * 255)
}

export function rgbaOf(hex: Hex, alpha = 1): Color {
  return [...rgb(hex), alpha]
}

export function roundRect(x: number, y: number, left: number, top: number, w: number, h: number, r: number): number {
  const cx = Math.abs(x - (left + w / 2)) - (w / 2 - r)
  const cy = Math.abs(y - (top + h / 2)) - (h / 2 - r)

  return Math.hypot(Math.max(cx, 0), Math.max(cy, 0)) + Math.min(Math.max(cx, cy), 0) - r
}

export interface Mask {
  at: Uint32Array
  cover: Float32Array
}

export function maskOf(width: number, height: number, cover: (x: number, y: number) => number, area?: Rect): Mask {
  const at: number[] = []
  const covers: number[] = []
  const x0 = Math.max(0, Math.floor(area?.x ?? 0))
  const y0 = Math.max(0, Math.floor(area?.y ?? 0))
  const x1 = Math.min(width, Math.ceil(area ? area.x + area.w : width))
  const y1 = Math.min(height, Math.ceil(area ? area.y + area.h : height))

  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const c = cover(x + 0.5, y + 0.5)

      if (c > 0.002) {
        at.push(y * width + x)
        covers.push(Math.min(1, c))
      }
    }
  }

  return { at: Uint32Array.from(at), cover: Float32Array.from(covers) }
}

export function paint(image: Rgba, mask: Mask, color: Color): void {
  for (let k = 0; k < mask.at.length; k++) {
    const i = mask.at[k] ?? 0
    blend(image, i % image.width, Math.floor(i / image.width), color, mask.cover[k] ?? 0)
  }
}

interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export function fill(rect: Rect, r: number): (x: number, y: number) => number {
  return (x, y) => Math.max(0, 0.5 - roundRect(x, y, rect.x, rect.y, rect.w, rect.h, r))
}

export function stroke(rect: Rect, r: number, width: number): (x: number, y: number) => number {
  return (x, y) =>
    Math.max(0, 0.5 - Math.abs(roundRect(x, y, rect.x, rect.y, rect.w, rect.h, r) + width / 2) + width / 2)
}

export function clamp(v: number): number {
  return Math.min(1, Math.max(0, v))
}

export function inside(area: Rect): (x: number, y: number) => number {
  return (x, y) =>
    clamp(Math.min(x + 0.5, area.x + area.w) - Math.max(x - 0.5, area.x)) *
    clamp(Math.min(y + 0.5, area.y + area.h) - Math.max(y - 0.5, area.y))
}

export function stamp(image: Rgba, area: Rect, color: Color, cover: (x: number, y: number) => number): void {
  const x1 = Math.min(image.width, Math.ceil(area.x + area.w))
  const y1 = Math.min(image.height, Math.ceil(area.y + area.h))

  for (let y = Math.max(0, Math.floor(area.y)); y < y1; y++) {
    for (let x = Math.max(0, Math.floor(area.x)); x < x1; x++) {
      blend(image, x, y, color, clamp(cover(x + 0.5, y + 0.5)))
    }
  }
}

export function toSegment(x: number, y: number, a: Point, b: Point): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const length = dx * dx + dy * dy
  const t = length === 0 ? 0 : clamp(((x - a.x) * dx + (y - a.y) * dy) / length)

  return Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy))
}

export function hairOf(cell: Cell): number {
  return Math.max(1, Math.round(cell.h / 22))
}
