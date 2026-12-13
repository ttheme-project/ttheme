import { createHash } from 'node:crypto'
import { join } from 'node:path'
import type { Hex } from '../core/color.ts'
import type { Mode } from '../core/mode.ts'
import {
  alphaOf,
  decodePng,
  encodeMask,
  encodeRgba,
  type Mask,
  quantize,
  resample,
  resamplePlane,
  toneOf,
} from '../core/png.ts'
import { stem as fileStem } from '../core/theme.ts'
import type { Drawing, Inks } from './drawing.ts'

export const THUMB = 160

export interface Made {
  stem: string
  fill: string
  files: [string, Uint8Array][]
  inks: [string, Uint8Array][]
}

export function stemOf(name: string, key: string, figure: Uint8Array, fill: Uint8Array): string {
  return `${fileStem(name)}.${createHash('sha1').update(key).update(figure).update(fill).digest('hex').slice(0, 8)}`
}

export function thumbFile(stem: string): string {
  return `${stem}@thumb.png`
}

export function thumbTextFile(stem: string): string {
  return `${stem}@thumb.b64`
}

const THUMB_LINE = 4096

function base64Lines(bytes: Uint8Array): Uint8Array {
  const text = Buffer.from(bytes).toString('base64')

  const lines = Array.from({ length: Math.ceil(text.length / THUMB_LINE) }, (_, i) =>
    text.slice(i * THUMB_LINE, (i + 1) * THUMB_LINE),
  )

  return Buffer.from(`${lines.join('\n')}\n`, 'latin1')
}

export function thumbFiles(stem: string, thumb: Uint8Array): [string, Uint8Array][] {
  return [
    [thumbFile(stem), thumb],
    [thumbTextFile(stem), base64Lines(thumb)],
  ]
}

function shrunk(width: number, height: number): { width: number; height: number } {
  return height <= THUMB
    ? { width, height }
    : { width: Math.max(1, Math.round((width * THUMB) / height)), height: THUMB }
}

function thumbOfMask(mask: Mask, tone: Hex): Buffer {
  const { width, height } = shrunk(mask.width, mask.height)

  return encodeMask(quantize(resamplePlane(mask, { x: 0, y: 0, w: mask.width, h: mask.height }, width, height)), tone)
}

function thumbOfDrawing(drawing: Drawing, tone: Hex): Buffer {
  if (drawing.coloring === 'tone') {
    return thumbOfMask(drawing.fill, tone)
  }

  const { width, height } = shrunk(drawing.fill.width, drawing.fill.height)

  return encodeRgba(
    resample(drawing.fill, { x: 0, y: 0, w: drawing.fill.width, h: drawing.fill.height }, width, height),
  )
}

export function thumbOf(fill: Uint8Array): Buffer {
  const image = decodePng(fill)
  const tone = toneOf(fill)
  const { width, height } = shrunk(image.width, image.height)
  const box = { x: 0, y: 0, w: image.width, h: image.height }

  return tone
    ? encodeMask(quantize(resamplePlane(alphaOf(image), box, width, height)), tone)
    : encodeRgba(resample(image, box, width, height))
}

const INKS = 'inks'

export function inkFiles(name: string, key: string, mode: Mode): [string, string, string] {
  const at = join(INKS, `${fileStem(name)}-${key}.${mode}`)

  return [`${at}.png`, `${at}.fill.png`, `${at}.thumb.png`]
}

export function laid(stem: string, focus: number, figure: Uint8Array, fill: Uint8Array, thumb: Uint8Array): Made {
  const named = `${stem}@fill-${focus}.png`

  return {
    stem,
    fill: named,
    files: [[`${stem}.png`, figure], [named, fill], ...thumbFiles(stem, thumb)],
    inks: [],
  }
}

function inksOf(name: string, key: string, mode: Mode, inks: Inks, tone: Hex): [string, Uint8Array][] {
  const [figure, fill, thumb] = inkFiles(name, key, mode)

  return [
    [figure, encodeMask(inks.figure, tone)],
    [fill, encodeMask(inks.fill, tone)],
    [thumb, thumbOfMask(inks.fill, tone)],
  ]
}

export function made(name: string, key: string, drawing: Drawing, tone: Hex): Made {
  const figure = drawing.coloring === 'original' ? encodeRgba(drawing.figure) : encodeMask(drawing.figure, tone)
  const fill = drawing.coloring === 'original' ? encodeRgba(drawing.fill) : encodeMask(drawing.fill, tone)

  const result = laid(
    stemOf(name, key, figure, fill),
    Math.round(drawing.focus * 100),
    figure,
    fill,
    thumbOfDrawing(drawing, tone),
  )

  return drawing.coloring === 'tone'
    ? {
        ...result,
        inks: [...inksOf(name, key, 'dark', drawing.dark, tone), ...inksOf(name, key, 'light', drawing.light, tone)],
      }
    : result
}
