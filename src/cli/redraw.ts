import { availableParallelism, homedir } from 'node:os'
import type { Coloring } from '../core/backdrop-tone.ts'
import type { Edge } from '../core/picture-panel.ts'
import {
  redrawing,
  redrawLeft,
  redrawNoCut,
  redrawNoOriginal,
  redrawNoPalette,
  redrawNoPicture,
  redrawNoSubject,
  redrawVisionFailed,
} from '../messages/redraw.ts'
import { applyRedraw, swapped, triedAs, workFor } from '../pictures/backdrop.ts'
import { CutError } from '../pictures/cutout.ts'
import type { Paint } from '../pictures/drawing.ts'
import { redrawOne } from '../pictures/redrawing.ts'
import { Pool } from '../pictures/render.ts'
import {
  type Attempt,
  backgroundsDir,
  coloringOf,
  edgeOf,
  type Picture,
  paintFor,
  pinEdge,
  rackIn,
  readStore,
  thumbless,
  writeThumb,
} from '../pictures/store.ts'
import { type View, viewOf } from '../store/available.ts'
import { readInstalled } from '../store/installed.ts'
import { type DataHome, type Homes, homesOf } from '../store/paths.ts'
import { blurOf, stickerOf } from '../store/wiring.ts'
import { aligns as alignsFor, refreshPictures } from './sync.ts'

const WORKERS = 4

interface Job {
  name: string
  paint: Paint
  picture: Picture
  attempt: Attempt
}

interface Redrawing {
  emit?: boolean
  view?: View
  step?: (done: number, of: number) => void
  ownColors?: boolean
}

export async function redrawPictures(
  homes: Homes,
  say: (line: string) => void,
  user = homedir(),
  { emit = true, view, step, ownColors = false }: Redrawing = {},
): Promise<number> {
  const store = readStore(backgroundsDir(homes.dataHome))

  if (Object.keys(store.palettes).length === 0) {
    return 0
  }

  const blurring = blurOf(homes.configHome)
  const sticker = stickerOf(homes.configHome)
  const shown = (view ?? viewOf(homes, undefined, true, Object.keys(store.palettes))).available
  const entries = new Map(shown.palettes.map((entry) => [entry.name, entry]))
  const swaps: Job[] = []
  const draws: Job[] = []

  for (const [name, rack] of Object.entries(store.palettes)) {
    const entry = entries.get(name)

    if (!entry) {
      continue
    }

    const paint = paintFor(entry)

    for (const picture of rack.pictures) {
      const work = workFor(picture, { paint, blur: blurring, sticker }, ownColors)

      if (work) {
        ;(work.by === 'draw' ? draws : swaps).push({ name, paint, picture, attempt: work.attempt })
      }
    }
  }

  const total = swaps.length + draws.length

  if (total === 0) {
    await shrinkBare(homes.dataHome)

    return 0
  }

  const aligns = alignsFor(readInstalled(homes).terminals)
  const drawn: { name: string; picture: Picture }[] = []
  const tried: { name: string; picture: Picture }[] = []
  let done = 0

  for (const job of swaps) {
    const next = swapped(homes.dataHome, job.name, job.picture, job.paint, aligns, user)

    if (next) {
      drawn.push({ name: job.name, picture: next })
      step?.(++done, total)
    } else {
      draws.push(job)
    }
  }

  if (draws.length > 0) {
    say(redrawing(draws.length, ownColors, blurring))

    const pool = new Pool(Math.min(WORKERS, availableParallelism() - 1, draws.length))

    const results = await pool.map(
      draws.map(({ name, paint, picture, attempt }) => ({
        job: 'redraw' as const,
        dataHome: homes.dataHome,
        user,
        name,
        key: picture.key,
        paint,
        blur: blurring,
        sticker,
        aligns,
        ...(attempt.coloring === coloringOf(picture) ? {} : { coloring: attempt.coloring }),
      })),
      () => step?.(++done, total),
    )

    pool.close()

    draws.forEach(({ name, picture, attempt }, at) => {
      const result = results[at]

      if (result instanceof Error || !result) {
        say(redrawLeft(name, picture.key, result instanceof Error ? result.message : undefined))
        tried.push({ name, picture: triedAs(picture, attempt) })

        return
      }

      drawn.push({ name, picture: result })
    })
  }

  applyRedraw(homes.dataHome, [...drawn, ...tried])
  await shrinkBare(homes.dataHome)

  if (emit && drawn.length > 0) {
    refreshPictures(homes, user, undefined, view)
  }

  return drawn.length
}

async function shrinkBare(dataHome: DataHome): Promise<void> {
  const bare = thumbless(dataHome)

  if (bare.length <= 2) {
    for (const { name, key } of bare) {
      writeThumb(dataHome, name, key)
    }

    return
  }

  const pool = new Pool(Math.min(WORKERS, availableParallelism() - 1, bare.length))
  await pool.map(bare.map(({ name, key }) => ({ job: 'shrink' as const, dataHome: dataHome, name, key })))
  pool.close()
}

export function redrawColoring(
  homes: Homes,
  name: string,
  coloring: Coloring,
  key?: string,
  user = homedir(),
): Promise<{ key: string; changed: boolean }> {
  return redrawAs(homes, name, { coloring }, key, user)
}

export function redrawEdge(
  homes: Homes,
  name: string,
  edge: Edge | null,
  key?: string,
  user = homedir(),
): Promise<{ key: string; changed: boolean }> {
  return redrawAs(homes, name, { edge }, key, user)
}

async function redrawAs(
  homes: Homes,
  name: string,
  change: { coloring: Coloring } | { edge: Edge | null },
  key: string | undefined,
  user: string,
): Promise<{ key: string; changed: boolean }> {
  const dir = backgroundsDir(homes.dataHome)
  const rack = rackIn(readStore(dir), name)
  const picture = rack?.pictures.find((held) => held.key === (key ?? rack.active))

  if (!rack || !picture) {
    throw new Error(redrawNoPicture(name, key))
  }

  const same =
    'coloring' in change
      ? coloringOf(picture) === change.coloring
      : change.edge === null
        ? picture.edge === undefined
        : picture.edge === change.edge

  if (same) {
    return { key: picture.key, changed: false }
  }

  if ('edge' in change && change.edge !== null && edgeOf(dir, picture) === change.edge) {
    pinEdge(homes.dataHome, name, picture.key, change.edge)

    return { key: picture.key, changed: true }
  }

  const view = viewOf(homes)
  const entry = view.available.palettes.find((held) => held.name === name)

  if (!entry) {
    throw new Error(redrawNoPalette(name))
  }

  const aligns = alignsFor(readInstalled(homes).terminals)

  let drawn: Picture | null

  try {
    drawn = await redrawOne(
      homes.dataHome,
      name,
      picture.key,
      paintFor(entry),
      blurOf(homes.configHome),
      aligns,
      user,
      'coloring' in change ? change.coloring : undefined,
      stickerOf(homes.configHome),
      'edge' in change ? change.edge : undefined,
    )
  } catch (error) {
    if (error instanceof CutError) {
      throw new Error(
        error.why === 'empty'
          ? redrawNoSubject(name, picture.key)
          : error.why === 'unreadable'
            ? redrawNoOriginal(name, picture.key)
            : redrawVisionFailed(name, picture.key, error.message),
        { cause: error },
      )
    }

    throw error
  }

  if (!drawn) {
    throw new Error(
      'edge' in change && change.edge !== null && change.edge !== 'whole' && picture.original && !picture.cut
        ? redrawNoCut(name, picture.key)
        : redrawNoOriginal(name, picture.key),
    )
  }

  applyRedraw(homes.dataHome, [{ name, picture: drawn }])
  refreshPictures(homes, user, undefined, view)

  return { key: picture.key, changed: true }
}

export async function runRedraw(): Promise<number> {
  await redrawPictures(homesOf(), (line) => process.stderr.write(`${line}\n`))

  return 0
}
