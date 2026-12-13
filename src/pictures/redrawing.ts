import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Coloring } from '../core/backdrop-tone.ts'
import { MAX_PIXELS } from '../core/booru-terms.ts'
import { need } from '../core/need.ts'
import type { Edge } from '../core/picture-panel.ts'
import { decodeImage, decodePng, type Rgba, transparency } from '../core/png.ts'
import type { DataHome } from '../store/paths.ts'
import { redrawn, standingOf } from './backdrop.ts'
import { canRemoveBackground, keepable, removeBackground } from './cutout.ts'
import type { Paint } from './drawing.ts'
import { backgroundsDir, type Picture, rackIn, readStore, stickerFor } from './store.ts'

export const TIMEOUT = 90_000

async function cutOut(source: string): Promise<Rgba | undefined> {
  if (!canRemoveBackground()) {
    return undefined
  }

  const dir = mkdtempSync(join(tmpdir(), 'ttheme-cut-'))

  try {
    const path = join(dir, 'cut.png')
    await removeBackground(source, path, AbortSignal.timeout(TIMEOUT))

    return decodeImage(new Uint8Array(readFileSync(path)), MAX_PIXELS)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function wasCut(dir: string, picture: Picture): boolean {
  try {
    return transparency(decodePng(new Uint8Array(readFileSync(join(dir, `${picture.stem}.png`))))) > 0
  } catch {
    return false
  }
}

function originalOf(dir: string, picture: Picture): () => Rgba {
  return () =>
    decodeImage(
      new Uint8Array(readFileSync(join(dir, need(picture.original, 'the original of the picture')))),
      MAX_PIXELS,
    )
}

function cutOf(dir: string, picture: Picture): () => Rgba | null {
  const decoded = originalOf(dir, picture)

  return () => {
    const image = decoded()
    const cut = decodePng(new Uint8Array(readFileSync(join(dir, need(picture.cut, 'the cut-out of the picture')))))

    return cutAlpha(image, cut, 0) ? image : null
  }
}

export async function redrawOne(
  dataHome: DataHome,
  name: string,
  key: string,
  paint: Paint,
  blurring: number,
  aligns: boolean,
  home: string,
  coloring?: Coloring,
  sticker = false,
  edge?: Edge | null,
): Promise<Picture | null> {
  const dir = backgroundsDir(dataHome)
  const held = rackIn(readStore(dir), name)?.pictures.find((kept) => kept.key === key)

  if (!held?.original) {
    return null
  }

  const original = held.original
  const { edge: kept, ...set } = held
  const picked = edge === undefined ? kept : (edge ?? undefined)
  const picture: Picture = picked ? { ...set, edge: picked } : set

  const again = (load: () => Rgba | null, cut: boolean) =>
    redrawn(
      dataHome,
      name,
      picture,
      load,
      paint,
      blurring,
      aligns,
      home,
      cut,
      coloring,
      stickerFor(picture, sticker),
      picture.edge,
    )

  if (picture.edge === 'whole') {
    return again(originalOf(dir, picture), false)
  }

  if (picture.cut) {
    return again(cutOf(dir, picture), false)
  }

  if (picture.edge !== undefined) {
    const image = originalOf(dir, picture)()

    if (keepable(transparency(image))) {
      return again(() => image, false)
    }

    const cut = await cutOut(join(dir, original))

    return cut && cutAlpha(image, cut, 3) ? again(() => image, true) : null
  }

  if (standingOf(picture).drawn === 'never') {
    const image = originalOf(dir, picture)()

    if (transparency(image) === 0 && wasCut(dir, picture)) {
      const cut = await cutOut(join(dir, original))

      if (!cut || !cutAlpha(image, cut, 3)) {
        return null
      }

      return again(() => image, true)
    }

    return again(() => image, false)
  }

  return again(originalOf(dir, picture), false)
}

function cutAlpha(image: Rgba, cut: Rgba, channel: number): boolean {
  if (cut.width !== image.width || cut.height !== image.height) {
    return false
  }

  for (let i = 0; i < image.width * image.height; i++) {
    image.data[i * 4 + 3] = cut.data[i * 4 + channel] ?? 0
  }

  return true
}
