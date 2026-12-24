import { getPaletteSync } from 'colorthief'
import { apart, heldBy, span } from '@/lib/picks'
import type { Hex } from '../../src/core/color.ts'

interface Box {
  left: number
  top: number
  width: number
  height: number
}

const SHOWN = 1600
const READ = 640
const WHOLE = { most: 20, whole: true }
const SPOT = { most: 6, whole: false }
const SPOT_MOST = 3
const CLOSE = { share: 0.015, most: 2 }
const WIDE = 0.06

function scaled(canvas: HTMLCanvasElement, from: CanvasImageSource, width: number, height: number, side: number) {
  const scale = Math.min(1, side / Math.max(width, height))
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  canvas.getContext('2d', { willReadFrequently: true })?.drawImage(from, 0, 0, canvas.width, canvas.height)
}

function colorsOf(canvas: HTMLCanvasElement, box: Box, { most, whole }: { most: number; whole: boolean }): Hex[] {
  const part = document.createElement('canvas')
  part.width = box.width
  part.height = box.height
  const context = part.getContext('2d', { willReadFrequently: true })

  if (!context) return []
  context.drawImage(canvas, -box.left, -box.top)
  const blends = getPaletteSync(part, { colorCount: most, quality: 1, ignoreWhite: whole }) ?? []

  return heldBy(
    context.getImageData(0, 0, box.width, box.height),
    blends.map((color) => color.hex()),
    whole,
  )
}

export async function readPicture(file: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file)
  const canvas = document.createElement('canvas')

  try {
    scaled(canvas, bitmap, bitmap.width, bitmap.height, SHOWN)
  } finally {
    bitmap.close()
  }

  return canvas
}

export function colorsIn(canvas: HTMLCanvasElement): Hex[] {
  const small = document.createElement('canvas')
  scaled(small, canvas, canvas.width, canvas.height, READ)

  return colorsOf(small, { left: 0, top: 0, width: small.width, height: small.height }, WHOLE)
}

export function colorsAt(canvas: HTMLCanvasElement, x: number, y: number): Hex[] {
  const long = Math.max(canvas.width, canvas.height)

  const around = (share: number) => {
    const reach = Math.max(1, Math.round(long * share))
    const { from: left, size: width } = span(Math.round(x * canvas.width), reach, canvas.width)
    const { from: top, size: height } = span(Math.round(y * canvas.height), reach, canvas.height)

    return colorsOf(canvas, { left, top, width, height }, SPOT)
  }

  const here = apart(around(CLOSE.share), CLOSE.most)

  return here.length === 0 ? here : apart([...here, ...around(WIDE)], SPOT_MOST)
}
