import { existsSync, readFileSync } from 'node:fs'
import { isHex } from '../core/color.ts'
import { need } from '../core/need.ts'
import {
  alphaOf,
  type Canvas,
  decodePng,
  encodeMask,
  encodeRgb,
  encodeRgba,
  flatten,
  lay,
  layMask,
  type Rgba,
  toneOf,
} from '../core/png.ts'
import {
  imageCanvasUsage,
  imageColored,
  imageDropped,
  imageEdged,
  imageFlattenUsage,
  imageShowNeedsKey,
  imageShown,
  imageUnknownAction,
} from '../messages/images.ts'
import { dropImage, showImage } from '../pictures/backdrop.ts'
import { find, readAvailable } from '../store/available.ts'
import { rewrite, writeAtomic } from '../store/edits.ts'
import { readInstalled } from '../store/installed.ts'
import { homesOf } from '../store/paths.ts'
import { InputError } from './answer.ts'
import { redrawColoring, redrawEdge } from './redraw.ts'
import { refreshPictures } from './sync.ts'

export async function runImage(asked: string, action: string, key?: string): Promise<number> {
  const homes = homesOf()
  const { name } = find(readAvailable(homes).palettes, asked, readInstalled(homes).palettes)

  if (action === 'show') {
    if (!key) {
      throw new InputError(imageShowNeedsKey())
    }

    const { at, of } = showImage(homes.dataHome, name, key)
    refreshPictures(homes)
    process.stderr.write(`${imageShown(name, at, of, key)}\n`)

    return 0
  }

  if (action === 'drop') {
    const { key: gone, left } = dropImage(homes.dataHome, name, key)
    refreshPictures(homes)
    process.stderr.write(`${imageDropped(name, gone, left)}\n`)

    return 0
  }

  if (action === 'tone' || action === 'original') {
    const drawn = await redrawColoring(homes, name, action, key)
    process.stderr.write(`${imageColored(name, drawn.key, action)}\n`)

    return 0
  }

  if (action === 'whole' || action === 'cut' || action === 'sticker' || action === 'follow') {
    const drawn = await redrawEdge(homes, name, action === 'follow' ? null : action, key)
    process.stderr.write(`${imageEdged(name, drawn.key, action)}\n`)

    return 0
  }

  if (action === 'tuned') {
    refreshPictures(homes)

    return 0
  }

  throw new InputError(imageUnknownAction(action))
}

function geometry(canvas: string, place: string): Canvas {
  const size = /^(\d+)x(\d+)$/.exec(canvas)
  const at = /^(\d+)x(\d+)([+-]\d+)([+-]\d+)$/.exec(place)

  if (!size || !at) {
    throw new InputError(imageCanvasUsage())
  }

  const number = (text: string | undefined) => Number(need(text, 'a number of the canvas'))
  const width = number(size[1])
  const height = number(size[2])
  const w = number(at[1])
  const h = number(at[2])
  const x = number(at[3])
  const y = number(at[4])

  return { width, height, at: { x, y, w, h } }
}

export function canvasOf(image: Rgba, canvas: string, place: string): Canvas {
  const frame = geometry(canvas, place)
  const k = Math.min(1, image.width / frame.at.w)

  if (k === 1) {
    return frame
  }

  return {
    width: Math.max(1, Math.round(frame.width * k)),
    height: Math.max(1, Math.round(frame.height * k)),
    at: { x: Math.round(frame.at.x * k), y: Math.round(frame.at.y * k), w: image.width, h: image.height },
  }
}

export function runBake(source: string, out: string, canvas: string, place: string): number {
  const bytes = new Uint8Array(readFileSync(source))
  const frame = geometry(canvas, place)
  const image = decodePng(bytes)
  const tone = toneOf(bytes)
  writeAtomic(out, tone ? encodeMask(layMask(alphaOf(image), frame), tone) : encodeRgba(lay(image, frame)))

  return 0
}

export function runFlatten(
  source: string,
  out: string,
  background: string,
  opacity: string,
  canvas?: string,
  place?: string,
  into?: string,
): number {
  const level = Number(opacity)

  if (!isHex(background) || !Number.isFinite(level)) {
    throw new InputError(imageFlattenUsage())
  }

  const image = decodePng(new Uint8Array(readFileSync(source)))
  const frame = canvas ? canvasOf(image, canvas, place ?? '') : undefined
  const bytes = encodeRgb(flatten(image, background, Math.max(0, Math.min(1, level)), frame))

  if (into && existsSync(into)) {
    rewrite(into, out, bytes)
  } else {
    writeAtomic(out, bytes)
  }

  return 0
}
