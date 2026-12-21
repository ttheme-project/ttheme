import { type Coloring, type Colors, type Hue, originalOpacity } from '../core/backdrop-tone.ts'
import { type Hex, rgb } from '../core/color.ts'
import { isLight } from '../core/contrast.ts'
import { holds } from '../core/need.ts'
import type { Edge } from '../core/picture-panel.ts'
import {
  alphaBox,
  blur,
  type Box,
  type Canvas,
  type Mask,
  type Plane,
  quantize,
  resample,
  resamplePlane,
  type Rgba,
  transparency,
} from '../core/png.ts'
import { CLOSED, paperOf, type Sides, sidesOf, stickered } from '../core/sticker.ts'
import { POSITIONS } from '../core/theme.ts'
import type { ProfileBackground } from './conf.ts'
import { keepable, matte } from './cutout.ts'

export const FILL = { width: 2560, height: 1550 }
const FIGURE = 2560

const WHITE = 0.99
const LIFT = 2
const PLACEMENT = { tall: 1.15, reach: 0.4, widest: 0.95, headroom: 0.04, margin: 0.03, stands: 12 }
const BAND = 12 / 1008

export interface Paint {
  hue: Hue
  colors: Colors
}

function figureBox(image: Rgba): Box {
  return alphaBox(image) ?? { x: 0, y: 0, w: image.width, h: image.height }
}

export function fillSize(width: number, height: number) {
  if (width <= 0 || height <= 0) {
    return FILL
  }

  const k = Math.min(1, FILL.width / Math.max(width, height))

  return { width: Math.round(width * k), height: Math.round(height * k) }
}

interface Frame {
  crop: Box
  at: Box
  focus: number
}

export function fillFrame(box: Box, width: number, height: number, clear: number, open: Sides = CLOSED): Frame {
  if (clear < PLACEMENT.stands) {
    const crop =
      box.w * height > box.h * width
        ? { x: box.x + (box.w - (box.h * width) / height) / 2, y: box.y, w: (box.h * width) / height, h: box.h }
        : { x: box.x, y: box.y, w: box.w, h: (box.w * height) / width }

    return { crop, at: { x: 0, y: 0, w: width, h: height }, focus: (crop.y - box.y + crop.h / 2) / box.h }
  }

  let h = Math.max(PLACEMENT.tall * height, (PLACEMENT.reach * width * box.h) / box.w)
  let w = (h * box.w) / box.h

  if (w > PLACEMENT.widest * width) {
    w = PLACEMENT.widest * width
    h = (w * box.h) / box.w
  }

  const headroom = open.top ? 0 : PLACEMENT.headroom * height
  const y = open.bottom ? Math.max(headroom, height - h) : headroom
  const shown = Math.min(1, (height - y) / h)

  return {
    crop: { x: box.x, y: box.y, w: box.w, h: box.h * shown },
    at: { x: open.right ? width - w : width * (1 - PLACEMENT.margin) - w, y, w, h: h * shown },
    focus: Math.max(0, Math.min(1, (height / 2 - y) / h)),
  }
}

function luma(data: Uint8Array, at: number): number {
  return 0.299 * (data[at] ?? 0) + 0.587 * (data[at + 1] ?? 0) + 0.114 * (data[at + 2] ?? 0)
}

export function liftOf(image: Rgba, box: Box, light = false): number {
  const counts = new Uint32Array(256)
  const step = Math.max(1, Math.floor((box.w * box.h) / 400_000))
  let seen = 0

  for (let i = 0; i < box.w * box.h; i += step) {
    const at = ((box.y + Math.floor(i / box.w)) * image.width + box.x + (i % box.w)) * 4

    if ((image.data[at + 3] ?? 0) >= 128) {
      const level = Math.round(light ? 255 - luma(image.data, at) : luma(image.data, at))
      counts[level] = (counts[level] ?? 0) + 1
      seen++
    }
  }

  let below = 0

  for (let level = 0; level < 256 && seen > 0; level++) {
    below += counts[level] ?? 0

    if (below >= seen * WHITE) {
      return Math.min(LIFT, Math.max(1, 255 / Math.max(1, level)))
    }
  }

  return 1
}

const LINEAR = Float64Array.from({ length: 256 }, (_, level) => {
  const s = level / 255

  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
})

function hexOf(r: number, g: number, b: number): Hex {
  return `#${[r, g, b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`
}

export function peakOf(image: Rgba, box: Box, light = false): Hex {
  const counts = new Uint32Array(256)
  const sums = new Float64Array(256 * 3)
  const step = Math.max(1, Math.floor((box.w * box.h) / 400_000))
  let seen = 0

  for (let i = 0; i < box.w * box.h; i += step) {
    const at = ((box.y + Math.floor(i / box.w)) * image.width + box.x + (i % box.w)) * 4

    if ((image.data[at + 3] ?? 0) >= 128) {
      const r = image.data[at] ?? 0
      const g = image.data[at + 1] ?? 0
      const b = image.data[at + 2] ?? 0

      const bright = Math.round(
        255 * Math.sqrt(0.2126 * (LINEAR[r] ?? 0) + 0.7152 * (LINEAR[g] ?? 0) + 0.0722 * (LINEAR[b] ?? 0)),
      )

      const level = light ? 255 - bright : bright

      counts[level] = (counts[level] ?? 0) + 1
      sums[level * 3] = (sums[level * 3] ?? 0) + r
      sums[level * 3 + 1] = (sums[level * 3 + 1] ?? 0) + g
      sums[level * 3 + 2] = (sums[level * 3 + 2] ?? 0) + b
      seen++
    }
  }

  let below = 0

  for (let level = 0; level < 256 && seen > 0; level++) {
    below += counts[level] ?? 0

    if (below >= seen * WHITE) {
      const n = Math.max(1, counts[level] ?? 1)

      return hexOf((sums[level * 3] ?? 0) / n, (sums[level * 3 + 1] ?? 0) / n, (sums[level * 3 + 2] ?? 0) / n)
    }
  }

  return light ? '#000000' : '#ffffff'
}

function inkOf(image: Rgba, lift: number, light: boolean): Mask {
  const src = image.data
  const data = new Uint8Array(image.width * image.height)
  holds(src, data.length * 4, 'a picture')

  for (let i = 0, at = 0; i < data.length; i++, at += 4) {
    const a = src[at + 3] ?? 0

    if (a === 0) {
      continue
    }

    const luma = 0.299 * (src[at] ?? 0) + 0.587 * (src[at + 1] ?? 0) + 0.114 * (src[at + 2] ?? 0)

    const level = (light ? 255 - luma : luma) * lift

    data[i] = (Math.min(255, level) * a) / 255 + 0.5
  }

  return { width: image.width, height: image.height, data }
}

interface Window {
  x0: number
  y0: number
  x1: number
  y1: number
  box: Box
}

function windowOf(frame: Frame, width: number, height: number): Window | undefined {
  const x0 = Math.max(0, Math.round(frame.at.x))
  const y0 = Math.max(0, Math.round(frame.at.y))
  const x1 = Math.min(width, Math.round(frame.at.x + frame.at.w))
  const y1 = Math.min(height, Math.round(frame.at.y + frame.at.h))

  if (x1 <= x0 || y1 <= y0) {
    return undefined
  }

  const kx = frame.crop.w / frame.at.w
  const ky = frame.crop.h / frame.at.h

  return {
    x0,
    y0,
    x1,
    y1,
    box: {
      x: frame.crop.x + (x0 - frame.at.x) * kx,
      y: frame.crop.y + (y0 - frame.at.y) * ky,
      w: (x1 - x0) * kx,
      h: (y1 - y0) * ky,
    },
  }
}

export function place(source: Mask | Plane, frame: Frame, width: number, height: number): Plane {
  const data = new Float32Array(width * height)
  const at = windowOf(frame, width, height)

  if (at) {
    const part = resamplePlane(source, at.box, at.x1 - at.x0, at.y1 - at.y0)

    for (let y = at.y0; y < at.y1; y++) {
      data.set(part.data.subarray((y - at.y0) * (at.x1 - at.x0), (y - at.y0 + 1) * (at.x1 - at.x0)), y * width + at.x0)
    }
  }

  return { width, height, data }
}

export function placeColors(source: Rgba, frame: Frame, width: number, height: number): Rgba {
  const data = new Uint8Array(width * height * 4)
  const at = windowOf(frame, width, height)

  if (at) {
    const w = at.x1 - at.x0
    const part = resample(source, at.box, w, at.y1 - at.y0)

    for (let y = at.y0; y < at.y1; y++) {
      data.set(part.data.subarray((y - at.y0) * w * 4, (y - at.y0 + 1) * w * 4), (y * width + at.x0) * 4)
    }
  }

  return { width, height, data }
}

function blurColors(image: Rgba, sigma: number): Rgba {
  if (sigma <= 0) {
    return image
  }

  const { width, height } = image
  const fresh = () => ({ width, height, data: new Float32Array(width * height) })
  const planes = [fresh(), fresh(), fresh(), fresh()] as const
  const [red, green, blue, alpha] = planes

  for (let i = 0; i < width * height; i++) {
    const a = image.data[i * 4 + 3] ?? 0

    red.data[i] = ((image.data[i * 4] ?? 0) * a) / 255
    green.data[i] = ((image.data[i * 4 + 1] ?? 0) * a) / 255
    blue.data[i] = ((image.data[i * 4 + 2] ?? 0) * a) / 255
    alpha.data[i] = a
  }

  const blurred = planes.map((plane) => blur(plane, sigma).data)
  const data = new Uint8Array(width * height * 4)

  for (let i = 0; i < width * height; i++) {
    const a = blurred[3]?.[i] ?? 0

    if (a <= 0) {
      continue
    }

    for (let c = 0; c < 3; c++) {
      data[i * 4 + c] = Math.min(255, Math.max(0, Math.round(((blurred[c]?.[i] ?? 0) * 255) / a)))
    }

    data[i * 4 + 3] = Math.min(255, Math.round(a))
  }

  return { width, height, data }
}

export interface Inked {
  box: Box
  clear: number
  ink: (light: boolean) => Mask
  image: Rgba
  plain: Rgba
  peak: (light: boolean) => Hex
  open: Sides
  outline: Edge
  stands: boolean
}

function bandOf(box: Box, clear: number, open: Sides): number {
  const frame = fillFrame(box, FILL.width, FILL.height, clear, open)

  return (BAND * FILL.height * frame.crop.w) / frame.at.w
}

export function inked(source: Rgba, cut = false, sticker = false): Inked {
  const plain = cut ? matte(source) : source
  const bare = figureBox(plain)
  const clear = transparency(plain, bare)
  const inks = new Map<boolean, Mask>()
  const peaks = new Map<boolean, Hex>()

  const peak = (light: boolean) => {
    const held = peaks.get(light) ?? peakOf(plain, bare, light)
    peaks.set(light, held)

    return held
  }

  const sides = sticker && clear >= PLACEMENT.stands ? sidesOf(plain, bare) : CLOSED

  const drawn =
    sticker && clear >= PLACEMENT.stands
      ? stickered(plain, bare, bandOf(bare, clear, sides), sides, { paper: paperOf(peak(false)), erase: cut })
      : undefined

  const image = drawn ?? plain

  return {
    box: drawn ? figureBox(drawn) : bare,
    clear,
    ink: (light) => {
      const held = inks.get(light) ?? inkOf(image, liftOf(plain, bare, light), light)
      inks.set(light, held)

      return held
    },
    image,
    plain,
    peak,
    open: drawn ? sides : CLOSED,
    outline: drawn ? 'sticker' : cut || keepable(clear) ? 'cut' : 'whole',
    stands: clear >= PLACEMENT.stands,
  }
}

export interface Inks {
  figure: Mask
  fill: Mask
}

export type Drawing =
  | ({ coloring: 'tone'; focus: number; outline: Edge; stands: boolean; dark: Inks; light: Inks } & Inks)
  | { coloring: 'original'; figure: Rgba; fill: Rgba; focus: number; outline: Edge; stands: boolean; peak: Hex }

export function draw(
  source: Rgba,
  width: number,
  height: number,
  blurring: number,
  coloring: Coloring,
  cut: boolean,
  light: boolean,
  sticker: boolean,
): Drawing {
  const held = inked(source, cut, sticker)
  const { box, clear, image, open } = held
  const frame = fillFrame(box, width, height, clear, open)
  const k = Math.min(1, FIGURE / Math.max(box.w, box.h))
  const at = { x: 0, y: 0, w: Math.round(box.w * k), h: Math.round(box.h * k) }
  const across = (blurring * at.w * frame.crop.w) / (box.w * frame.at.w)

  if (coloring === 'original') {
    return {
      coloring,
      figure: blurColors(resample(image, box, at.w, at.h), across),
      fill: blurColors(placeColors(image, frame, width, height), blurring),
      focus: frame.focus,
      outline: held.outline,
      stands: held.stands,
      peak: held.peak(light),
    }
  }

  const inks = (lit: boolean): Inks => {
    const ink = held.ink(lit)

    return {
      figure: quantize(blur(place(ink, { crop: box, at, focus: frame.focus }, at.w, at.h), across)),
      fill: quantize(blur(place(ink, frame, width, height), blurring)),
    }
  }

  const dark = inks(false)
  const lit = inks(true)

  return {
    coloring,
    ...(light ? lit : dark),
    focus: frame.focus,
    outline: held.outline,
    stands: held.stands,
    dark,
    light: lit,
  }
}

function shade(mask: Mask, background: Hex, tone: Hex, opacity: number): Rgba {
  const bg = rgb(background)
  const to = rgb(tone)
  const data = new Uint8Array(mask.width * mask.height * 4)

  for (let i = 0; i < mask.data.length; i++) {
    const k = ((mask.data[i] ?? 0) / 255) * opacity

    for (let c = 0; c < 3; c++) {
      data[i * 4 + c] = Math.round((bg[c] ?? 0) + ((to[c] ?? 0) - (bg[c] ?? 0)) * k)
    }

    data[i * 4 + 3] = 255
  }

  return { width: mask.width, height: mask.height, data }
}

function veil(image: Rgba, background: Hex, opacity: number): Rgba {
  const bg = rgb(background)
  const data = new Uint8Array(image.width * image.height * 4)

  for (let i = 0; i < image.width * image.height; i++) {
    const k = ((image.data[i * 4 + 3] ?? 0) / 255) * opacity

    for (let c = 0; c < 3; c++) {
      data[i * 4 + c] = Math.round((bg[c] ?? 0) + ((image.data[i * 4 + c] ?? 0) - (bg[c] ?? 0)) * k)
    }

    data[i * 4 + 3] = 255
  }

  return { width: image.width, height: image.height, data }
}

export interface Framing {
  size: 'fill' | number
  at: number
  opacity: number
}

export function tryOn(
  held: Inked,
  colors: Colors,
  tone: Hue,
  width: number,
  height: number,
  blurring: number,
  framing?: Partial<Framing> & { scale?: number },
  coloring: Coloring = 'tone',
) {
  const { box, clear, open } = held
  const ink = held.ink(isLight(colors))
  const frame = fillFrame(box, width, height, clear, open)
  const fill = Math.round((100 * frame.at.w) / frame.crop.w / Math.min(width / box.w, height / box.h))
  const size = framing?.size ?? 'fill'

  const placed =
    size === 'fill'
      ? frame
      : {
          crop: box,
          at: frameAt(
            box.w,
            box.h,
            width,
            height,
            size,
            framing?.at ?? 5,
            false,
            size > 100 ? Math.round(frame.focus * 100) : -1,
          ),
          focus: frame.focus,
        }

  const fallback = coloring === 'original' ? originalOpacity(colors, held.peak(isLight(colors))) : tone.opacity
  const opacity = framing?.opacity ?? (framing?.scale === undefined ? fallback : rescaled(framing.scale, 1, fallback))

  return {
    image:
      coloring === 'original'
        ? veil(blurColors(placeColors(held.image, placed, width, height), blurring), colors.background, opacity)
        : shade(quantize(blur(place(ink, placed, width, height), blurring)), colors.background, tone.color, opacity),
    fill,
    opacity: fallback,
  }
}

export function rescaled(opacity: number, from: number, to: number): number {
  return Math.min(1, Math.round((opacity / from) * to * 1000) / 1000)
}

export function frameAt(
  iw: number,
  ih: number,
  W: number,
  H: number,
  size: number,
  at: number,
  cover: boolean,
  focus = -1,
): Box {
  const t = Math.trunc
  const ax = (at - 1) % 3
  const ay = t((at - 1) / 3)
  const wide = W * ih >= H * iw !== !cover
  const dw = wide ? t((size * W) / 100) : t((size * H * iw) / (100 * ih))
  const dh = wide ? t((size * W * ih) / (100 * iw)) : t((size * H) / 100)
  let x = t((ax * (W - dw)) / 2)
  let y = t((ay * (H - dh)) / 2)

  if (focus >= 0) {
    if (dw > W) {
      x = t((W - dw) / 2)
    }

    if (dh > H) {
      y = Math.max(H - dh, Math.min(0, t(H / 2) - t((focus * dh) / 100)))
    }
  }

  return { x, y, w: dw, h: dh }
}

export interface WindowSize {
  width: number
  height: number
}

export function canvasFor(
  width: number,
  height: number,
  picture: ProfileBackground,
  window: WindowSize | undefined,
): Canvas {
  const W = window?.width ?? width
  const H = window?.height ?? height
  const at = (POSITIONS as readonly string[]).indexOf(picture.position) + 1 || 5
  const box = frameAt(width, height, W, H, 100, at, picture.cover)
  const k = Math.min(1, width / Math.max(1, box.w))

  return {
    width: Math.max(1, Math.round(W * k)),
    height: Math.max(1, Math.round(H * k)),
    at: { x: Math.round(box.x * k), y: Math.round(box.y * k), w: Math.round(box.w * k), h: Math.round(box.h * k) },
  }
}
