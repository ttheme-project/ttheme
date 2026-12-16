import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { backdropTone } from '../core/backdrop-tone.ts'
import { SITES } from '../core/booru-sites.ts'
import {
  blockSet,
  credit,
  exposed,
  fileOf,
  lend,
  LENDER,
  rated,
  ratingSet,
  rendition,
  sourcePage,
  uncredited,
} from '../core/booru.ts'
import type { PaletteEntry } from '../core/manifest.ts'
import type { Wired } from '../core/terminals.ts'
import { inert } from '../core/text.ts'
import { MAX_STRENGTH, type SharedPicture } from '../core/theme.ts'
import {
  type BringStage,
  pictureBringing,
  pictureBrought,
  pictureFailed,
  pictureFiltered,
  pictureGone,
  pictureLabel,
  pictureNoSite,
  pictureTooLarge,
} from '../messages/pictures.ts'
import {
  DEFAULT_POSITION,
  dropImage,
  framedBy,
  imageKey,
  owedOf,
  oweImages,
  rackOf,
  showImage,
  type Tune,
  tuneOf,
  writeTune,
} from '../pictures/backdrop.ts'
import { fetchBytes, fetchCredits, fetchLent, fetchPost, fetchProfiles } from '../pictures/booru-net.ts'
import { canRemoveBackground, keepable, removeBackground } from '../pictures/cutout.ts'
import { TIMEOUT } from '../pictures/redrawing.ts'
import { Renderer } from '../pictures/render.ts'
import { backgroundsDir, colorsOf, type Picture, rackIn, readStore } from '../pictures/store.ts'
import type { DataHome, Homes } from '../store/paths.ts'
import { blurOf, coloringFor, stickerOf } from '../store/wiring.ts'
import { colorless } from '../terminals/osc.ts'
import { linkable } from '../terminals/terminal.ts'
import { linked } from '../tui/ansi.ts'
import { pending, progress } from '../tui/pending.ts'
import { FG_RESET, MARKS, slotFg } from '../tui/style.ts'
import { aligns as alignsFor, refreshPictures } from './sync.ts'

export function heldPictures(dataHome: DataHome, name: string): SharedPicture[] | undefined {
  const dir = backgroundsDir(dataHome)

  const held = rackOf(dataHome, name).flatMap((picture) => {
    const [, site, id] = /^([a-z.]+)_(\d+)$/.exec(picture.key) ?? []

    return site && id && SITES.some((s) => s.key === site)
      ? [{ site, id: Number(id), ...shareable(picture, tuneOf(dir, picture)) }]
      : []
  })

  return held.length > 0 ? held : undefined
}

function shareable(picture: Picture, { opacity, ...framing }: Tune): Omit<SharedPicture, 'site' | 'id'> {
  const strength =
    opacity === undefined || picture.opacity <= 0
      ? undefined
      : Math.min(MAX_STRENGTH, Math.round((opacity / picture.opacity) * 100) / 100)

  return { ...framing, ...(strength === undefined || strength === 1 ? {} : { strength }) }
}

const NUDGE = 0.01

function sameTune(a: Tune, b: Tune, opacity: number): boolean {
  return (
    (a.size ?? 'fill') === (b.size ?? 'fill') &&
    (a.position ?? DEFAULT_POSITION) === (b.position ?? DEFAULT_POSITION) &&
    Math.abs((a.opacity ?? opacity) - (b.opacity ?? opacity)) < NUDGE / 2
  )
}

function sameFraming(a: SharedPicture, b: SharedPicture): boolean {
  return (
    (a.size ?? 'fill') === (b.size ?? 'fill') &&
    (a.position ?? DEFAULT_POSITION) === (b.position ?? DEFAULT_POSITION) &&
    (a.strength ?? 1) === (b.strength ?? 1)
  )
}

interface Followed {
  drop: SharedPicture[]
  reframe: SharedPicture[]
}

export function followed(
  before: readonly SharedPicture[],
  after: readonly SharedPicture[],
  untouched: (was: SharedPicture) => boolean,
): Followed {
  const now = new Map(after.map((picture) => [imageKey(picture), picture]))

  const ours = before.filter(
    (was, at) => before.findIndex((picture) => imageKey(picture) === imageKey(was)) === at && untouched(was),
  )

  return {
    drop: ours.filter((was) => !now.has(imageKey(was))),
    reframe: ours.flatMap((was) => {
      const next = now.get(imageKey(was))

      return next && !sameFraming(next, was) ? [next] : []
    }),
  }
}

function missingPictures(dataHome: DataHome, entry: PaletteEntry): SharedPicture[] {
  const have = new Set(rackIn(readStore(backgroundsDir(dataHome)), entry.name)?.pictures.map((p) => p.key))

  return (entry.pictures ?? []).filter((p) => !have.has(imageKey(p)))
}

export function owedPictures(dataHome: DataHome, entry: PaletteEntry): PaletteEntry {
  const owed = new Set(owedOf(readStore(backgroundsDir(dataHome)), entry.name))

  return { ...entry, pictures: (entry.pictures ?? []).filter((p) => owed.has(imageKey(p))) }
}

function since(entry: PaletteEntry, before: readonly SharedPicture[] | undefined): PaletteEntry {
  const seen = new Set((before ?? []).map((p) => imageKey(p)))

  return { ...entry, pictures: (entry.pictures ?? []).filter((p) => !seen.has(imageKey(p))) }
}

async function install(
  homes: Homes,
  entry: PaletteEntry,
  shared: SharedPicture,
  aligns: boolean,
  renders: Renderer,
  signal: AbortSignal,
  step: (stage: BringStage, detail?: string, share?: number) => void,
): Promise<void> {
  const site = SITES.find((s) => s.key === shared.site)

  if (!site) {
    throw new Error(pictureNoSite(shared.site))
  }

  step('fetching')
  const post = await fetchPost(site, shared.id, signal)

  if (!post) {
    throw new Error(pictureGone())
  }

  if (site !== LENDER && post.md5) {
    try {
      lend([post], await fetchLent([post.md5], signal))
    } catch {}
  }

  let profiles: Record<string, string[]> = {}

  const credited = (
    uncredited(site, post)
      ? fetchCredits(site, post.id, signal).then(
          (found) => {
            if (found) {
              credit(post, found)
            }
          },
          () => {},
        )
      : Promise.resolve()
  )
    .then(() => (post.named.artist.length > 0 ? fetchProfiles(post.named.artist, signal) : new Map<string, string[]>()))
    .then(
      (found) => {
        profiles = Object.fromEntries(found.entries().filter(([, urls]) => urls.length > 0))
      },
      () => {},
    )

  if (
    !rated(site, post, ratingSet(process.env.TTHEME_FIND_RATING)) ||
    exposed(post, blockSet(process.env.TTHEME_FIND_BLOCK)).length > 0
  ) {
    throw new Error(pictureFiltered())
  }

  const version = rendition(post)

  if (!version) {
    throw new Error(pictureTooLarge())
  }

  step('downloading')
  const from = fileOf(site, post, version)

  const bytes = await fetchBytes(from.site, from.url, signal, (got, size) =>
    step('downloading', progress(got, size), size > 0 ? got / size : undefined),
  )

  const scratch = mkdtempSync(join(tmpdir(), 'ttheme-picture-'))

  try {
    const orig = join(scratch, `orig.${version.ext}`)
    writeFileSync(orig, bytes)
    let picked = orig

    if (
      canRemoveBackground() &&
      process.env.TTHEME_FIND_REMOVE_BG !== 'off' &&
      (await renders.run({ job: 'clear', from: orig })) === 0
    ) {
      try {
        const cut = join(scratch, 'cut.png')
        step('cutting')
        await removeBackground(orig, cut, signal)

        if (keepable(await renders.run({ job: 'clear', from: cut }))) {
          picked = cut
        }
      } catch {}
    }

    await credited
    const colors = colorsOf(entry)
    step('drawing')
    await renders.run({
      job: 'backdrop',
      from: picked,
      source: orig,
      dataHome: homes.dataHome,
      colors,
      tone: backdropTone(colors),
      origin: {
        site: site.key,
        id: shared.id,
        ext: version.ext,
        from: `${site.name} ${shared.id} ${site.pageUrl(shared.id)}`,
        artist: post.named.artist,
        profiles,
        source: sourcePage(post.source),
      },
      width: 0,
      height: 0,
      blur: blurOf(homes.configHome),
      sticker: stickerOf(homes.configHome),
      coloring: coloringFor(homes.configHome),
      shared,
      aligns,
      user: homedir(),
    })
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}

function postRef(shared: SharedPicture, links: boolean): string {
  const site = SITES.find((s) => s.key === shared.site)
  const ref = `${site?.name ?? shared.site} ${shared.id}`

  if (!site || !links) {
    return ref
  }

  const mark = colorless() ? MARKS.link : `${slotFg(site.ansi)}${MARKS.link}${FG_RESET}`

  return `${mark} ${linked(ref, site.pageUrl(shared.id))}`
}

export async function bringPictures(homes: Homes, entries: PaletteEntry[], terminals: readonly Wired[]): Promise<void> {
  const due = entries.flatMap((entry) => missingPictures(homes.dataHome, entry).map((shared) => ({ entry, shared })))

  if (due.length === 0) {
    return
  }

  const aligns = alignsFor(terminals)
  const links = process.stdout.isTTY && linkable(process.env)
  const got = new Set<PaletteEntry>()
  const failed = new Map<string, string[]>()
  const line = pending()
  const renders = new Renderer()

  for (const [at, { entry, shared }] of due.entries()) {
    const label = pictureLabel(entry.name, postRef(shared, links))
    const place = due.length > 1 ? { at: at + 1, of: due.length } : undefined

    let inside = 0

    const step = (stage: BringStage, detail?: string, share?: number): void => {
      inside = Math.max(inside, share ?? 0)
      line.set(
        pictureBringing(stage, label, detail, place),
        due.length > 1 ? (at + inside) / due.length : inside || undefined,
      )
    }

    try {
      await install(homes, entry, shared, aligns, renders, AbortSignal.timeout(TIMEOUT), step)
      line.say(pictureBrought(label))
      got.add(entry)
    } catch (error) {
      line.say(pictureFailed(label, inert(error instanceof Error ? error.message : String(error))))
      failed.set(entry.name, [...(failed.get(entry.name) ?? []), imageKey(shared)])
    }
  }

  renders.close()
  line.done()

  for (const [name, keys] of failed) {
    oweImages(homes.dataHome, name, keys)
  }

  for (const entry of got) {
    const held = new Set(rackOf(homes.dataHome, entry.name).map((picture) => picture.key))
    const first = (entry.pictures ?? []).find((shared) => held.has(imageKey(shared)))

    if (first) {
      showImage(homes.dataHome, entry.name, imageKey(first))
    }
  }

  if (got.size > 0) {
    refreshPictures(homes)
  }
}

export async function followPictures(
  homes: Homes,
  entries: PaletteEntry[],
  before: ReadonlyMap<string, readonly SharedPicture[] | undefined>,
  terminals: readonly Wired[],
): Promise<void> {
  const dir = backgroundsDir(homes.dataHome)
  const aligns = alignsFor(terminals)
  let moved = false

  for (const entry of entries) {
    const held = new Map(rackOf(homes.dataHome, entry.name).map((picture) => [picture.key, picture]))

    const untouched = (was: SharedPicture): boolean => {
      const picture = held.get(imageKey(was))

      return picture !== undefined && sameTune(tuneOf(dir, picture), framedBy(picture, was), picture.opacity)
    }

    const { drop, reframe } = followed(before.get(entry.name) ?? [], entry.pictures ?? [], untouched)

    for (const was of drop) {
      dropImage(homes.dataHome, entry.name, imageKey(was))
    }

    for (const next of reframe) {
      const picture = held.get(imageKey(next))

      try {
        if (picture) {
          writeTune(dir, picture, framedBy(picture, next), aligns, homedir())
        }
      } catch {}
    }

    moved ||= drop.length > 0 || reframe.length > 0
  }

  if (moved) {
    refreshPictures(homes)
  }

  await bringPictures(
    homes,
    entries.map((entry) => since(entry, before.get(entry.name))),
    terminals,
  )
}
