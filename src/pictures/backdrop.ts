import { createHash } from 'node:crypto'
import { closeSync, copyFileSync, existsSync, mkdirSync, openSync, readFileSync, readSync, rmSync } from 'node:fs'
import { basename, join } from 'node:path'
import { type Coloring, type Colors, type Hue, originalOpacity } from '../core/backdrop-tone.ts'
import type { Hex } from '../core/color.ts'
import { isLight } from '../core/contrast.ts'
import type { Mode } from '../core/mode.ts'
import { need } from '../core/need.ts'
import type { Edge } from '../core/picture-panel.ts'
import {
  alphaOf,
  decodePng,
  encodeGray,
  encodeMask,
  encodeRgba,
  isPng,
  pngHead,
  quantize,
  type Rgba,
  retone,
} from '../core/png.ts'
import { STICKERING } from '../core/sticker.ts'
import { stem as fileStem, POSITIONS, type SharedPicture } from '../core/theme.ts'
import { writeAtomic } from '../store/edits.ts'
import type { DataHome } from '../store/paths.ts'
import { MATTING } from './cutout.ts'
import { draw, FILL, fillSize, frameAt, type Paint, place, placeColors, rescaled } from './drawing.ts'
import {
  type Attempt,
  backgroundsDir,
  coloringOf,
  discard,
  forget,
  heldBy,
  lay,
  ORIGINALS,
  type Origin,
  type Original,
  type Picture,
  rackIn,
  readStore,
  readText,
  type Store,
  save,
  stemFiles,
  stickerFor,
} from './store.ts'
import { inkFiles, laid, type Made, made, stemOf, thumbFile, thumbFiles } from './thumbs.ts'

export type Standing =
  | { drawn: 'never'; source: boolean }
  | { drawn: 'tinted'; tone: Hex; light: boolean }
  | { drawn: 'original' }

export function standingOf(picture: Picture): Standing {
  if (coloringOf(picture) === 'original') {
    return { drawn: 'original' }
  }

  return picture.tone === undefined
    ? { drawn: 'never', source: picture.original !== undefined }
    : { drawn: 'tinted', tone: picture.tone, light: picture.light === true }
}

export interface Wanted {
  paint: Paint
  blur: number
  sticker: boolean
}

export type Stale = 'undrawn' | 'blur' | 'matte' | 'sticker' | 'mode' | 'tone'

export function staleBy(picture: Picture, { paint, blur, sticker }: Wanted): Stale[] {
  const standing = standingOf(picture)
  const tinted = standing.drawn === 'tinted'

  return [
    ...(standing.drawn === 'never' ? (['undrawn'] as const) : []),
    ...((picture.blur ?? 0) !== blur ? (['blur'] as const) : []),
    ...(picture.cut !== undefined && picture.matte !== MATTING ? (['matte'] as const) : []),
    ...(picture.original !== undefined && (picture.sticker ?? 0) !== (stickerFor(picture, sticker) ? STICKERING : 0)
      ? (['sticker'] as const)
      : []),
    ...(tinted && standing.light !== isLight(paint.colors) ? (['mode'] as const) : []),
    ...(tinted && standing.tone !== paint.hue.color ? (['tone'] as const) : []),
  ]
}

export type Work = { by: 'draw'; attempt: Attempt } | { by: 'swap'; attempt: Attempt }

const DRAWN_AGAIN: ReadonlySet<Stale> = new Set(['undrawn', 'blur', 'matte', 'sticker'])

function sameAttempt(a: Attempt | undefined, b: Attempt): boolean {
  return (
    a !== undefined &&
    a.blur === b.blur &&
    a.matte === b.matte &&
    a.sticker === b.sticker &&
    a.light === b.light &&
    a.coloring === b.coloring
  )
}

export function workFor(picture: Picture, wanted: Wanted, ownColors = false): Work | undefined {
  const moved = ownColors && coloringOf(picture) === 'tone'

  const attempt: Attempt = {
    blur: wanted.blur,
    matte: MATTING,
    sticker: stickerFor(picture, wanted.sticker) ? STICKERING : 0,
    light: isLight(wanted.paint.colors),
    coloring: moved ? 'original' : coloringOf(picture),
  }

  if (sameAttempt(picture.tried, attempt)) {
    return undefined
  }

  const stale = staleBy(picture, wanted)

  if (moved || stale.some((why) => DRAWN_AGAIN.has(why))) {
    return { by: 'draw', attempt }
  }

  return stale.includes('mode') ? { by: 'swap', attempt } : undefined
}

export function triedAs(picture: Picture, attempt: Attempt): Picture {
  return { ...picture, tried: attempt }
}

export function owedOf(store: Store, name: string): string[] {
  const owed = store.owed && Object.hasOwn(store.owed, name) ? store.owed[name] : undefined

  return Array.isArray(owed) ? owed.map(String) : []
}

function owing(store: Store, name: string, keys: readonly string[]): Store {
  const { [name]: _, ...others } = store.owed ?? {}
  const owed = keys.length > 0 ? { ...others, [name]: [...keys] } : others
  const { owed: _owed, ...rest } = store

  return Object.keys(owed).length > 0 ? { ...rest, owed } : rest
}

export function oweImages(dataHome: DataHome, name: string, failed: readonly string[]): void {
  const dir = backgroundsDir(dataHome)
  const store = readStore(dir)
  const was = owedOf(store, name)
  const now = [...new Set([...was, ...failed])]

  if (now.length > was.length) {
    save(dir, owing(store, name, now), [])
  }
}

export function imageKey(origin: Origin): string {
  return `${origin.site}_${origin.id}`
}

export function dropImage(dataHome: DataHome, name: string, key?: string) {
  const dir = backgroundsDir(dataHome)
  const store = readStore(dir)
  const rack = rackIn(store, name)

  if (!rack) {
    throw new Error(`${name} has no picture`)
  }

  const at = rack.pictures.findIndex((picture) => picture.key === (key ?? rack.active))

  if (at === -1) {
    throw new Error(`${name} has no picture ${key}`)
  }

  const gone = need(rack.pictures.splice(at, 1)[0], 'the picture to drop')
  discard(dir, name, gone)
  const next = rack.pictures[at % Math.max(rack.pictures.length, 1)]

  if (!next) {
    delete store.palettes[name]
  } else if (gone.key === rack.active) {
    rack.active = next.key
  }

  save(dir, store, [name])

  return { key: gone.key, left: rack.pictures.length }
}

function paintOf(
  colors: Colors,
  hue: Hue,
  coloring: Coloring,
  peak: Hex | undefined,
): Pick<Picture, 'coloring' | 'opacity' | 'tone' | 'peak' | 'light'> {
  return coloring === 'original' && peak
    ? { coloring: 'original', opacity: originalOpacity(colors, peak), peak }
    : { coloring: 'tone', opacity: hue.opacity, tone: hue.color, ...(isLight(colors) ? { light: true } : {}) }
}

function kept(name: string, key: string): string {
  return join(ORIGINALS, `${fileStem(name)}-${key}`)
}

export function installBackdrop(
  dataHome: DataHome,
  colors: Colors,
  tone: Hue,
  image: Rgba,
  source: Original,
  window: { width: number; height: number },
  blurring: number,
  coloring: Coloring = 'tone',
  sticker = false,
  edge?: Edge,
): string[] {
  const dir = backgroundsDir(dataHome)
  const name = colors.name
  const key = imageKey(source)
  const store = readStore(dir)
  const rack = rackIn(store, name) ?? { active: key, pictures: [] }
  const size = fillSize(window.width, window.height)

  const drawing = draw(
    image,
    size.width,
    size.height,
    blurring,
    coloring,
    source.cut === true,
    isLight(colors),
    sticker,
  )

  const drawn = made(name, key, drawing, tone.color)
  const original = kept(name, key)
  const originalName = `${original}.${source.ext}`

  const picture: Picture = {
    key,
    stem: drawn.stem,
    fill: drawn.fill,
    ...paintOf(colors, tone, drawing.coloring, drawing.coloring === 'original' ? drawing.peak : undefined),
    blur: blurring,
    window: size,
    ...(source.from ? { from: source.from } : {}),
    ...(source.artist?.length ? { artist: source.artist } : {}),
    ...(source.profiles && Object.keys(source.profiles).length > 0 ? { profiles: source.profiles } : {}),
    ...(source.source ? { source: source.source } : {}),
    original: originalName,
    ...(source.cut ? { cut: `${original}.cut.png`, matte: MATTING } : {}),
    ...(sticker ? { sticker: STICKERING } : {}),
    ...(edge ? { edge } : {}),
    outline: drawing.outline,
    ...(drawing.outline !== 'whole' && !drawing.stands ? { fills: true as const } : {}),
  }

  const old = rack.pictures.find((held) => held.key === key)
  const stale = old ? heldBy(dir, name, old) : []

  mkdirSync(join(dir, ORIGINALS), { recursive: true })

  const written = lay(dir, [
    ...drawn.files,
    ...drawn.inks,
    [originalName, source.bytes],
    ...(picture.cut ? [[picture.cut, encodeGray(alphaOf(image))] as [string, Uint8Array]] : []),
  ])

  rack.pictures = old ? rack.pictures.map((held) => (held === old ? picture : held)) : [...rack.pictures, picture]
  rack.active = key
  store.palettes[name] = rack

  save(
    dir,
    owing(
      store,
      name,
      owedOf(store, name).filter((owed) => owed !== key),
    ),
    [name],
  )

  for (const path of stale) {
    if (!written.includes(path)) {
      rmSync(path, { force: true })
    }
  }

  return [...written, join(dir, `${fileStem(name)}.conf`)]
}

export function showImage(dataHome: DataHome, name: string, key: string) {
  const dir = backgroundsDir(dataHome)
  const store = readStore(dir)
  const rack = rackIn(store, name)
  const at = rack ? rack.pictures.findIndex((picture) => picture.key === key) : -1

  if (!rack || at === -1) {
    throw new Error(`${name} has no picture ${key}`)
  }

  if (rack.active !== key) {
    rack.active = key
    save(dir, store, [name])
  }

  return { at: at + 1, of: rack.pictures.length }
}

export function rackOf(dataHome: DataHome, name: string): Picture[] {
  const rack = rackIn(readStore(backgroundsDir(dataHome)), name)

  if (!rack) {
    return []
  }

  const active = rack.pictures.filter((picture) => picture.key === rack.active)

  return [...active, ...rack.pictures.filter((picture) => picture.key !== rack.active)]
}

export type Tune = Pick<SharedPicture, 'size' | 'position'> & { opacity?: number }

export const DEFAULT_POSITION = 'top-right'

export function framedBy(picture: Picture, { size, position, strength }: SharedPicture): Tune {
  return {
    ...(size === undefined ? {} : { size }),
    ...(position === undefined ? {} : { position }),
    ...(strength === undefined ? {} : { opacity: rescaled(strength, 1, picture.opacity) }),
  }
}

export function tuneOf(dir: string, picture: Picture): Tune {
  const text = readText(join(dir, `${picture.stem}.tune.conf`))

  if (text === undefined) {
    return {}
  }

  const value = (key: string) => new RegExp(`^${key}\\s*=\\s*(.*?)\\s*$`, 'm').exec(text)?.[1] ?? ''
  const image = basename(value('background-image'))
  const scaled = /@(\d+)-/.exec(image)?.[1]

  const size = /@fill-\d+\.png$/.test(image)
    ? 'fill'
    : scaled
      ? Number(scaled)
      : value('background-image-fit') === 'cover'
        ? 'fill'
        : 100

  const position = value('background-image-position').replace('center-center', 'center') || 'center'
  const opacity = Number(value('background-image-opacity') || 1)

  return {
    ...(size !== 'fill' ? { size } : {}),
    ...(position !== DEFAULT_POSITION ? { position } : {}),
    ...(Number.isFinite(opacity) && opacity !== picture.opacity ? { opacity } : {}),
  }
}

export function writeTune(
  dir: string,
  picture: Picture,
  tune: Tune,
  aligns: boolean,
  home: string,
): string | undefined {
  const size = tune.size ?? 'fill'
  const position = tune.position ?? DEFAULT_POSITION
  const opacity = tune.opacity ?? picture.opacity

  const conf = join(dir, `${picture.stem}.tune.conf`)

  if (size === 'fill' && position === DEFAULT_POSITION && opacity === picture.opacity) {
    rmSync(conf, { force: true })

    return undefined
  }

  const at = (POSITIONS as readonly string[]).indexOf(position) + 1
  const figurePath = join(dir, `${picture.stem}.png`)
  let image = join(dir, picture.fill)
  let cover = true
  const window = size !== 'fill' && (size > 100 || (!aligns && position !== 'center'))

  if (size === 100 && !window) {
    image = figurePath
    cover = false
  } else if (size !== 'fill') {
    if (standingOf(picture).drawn === 'never') {
      throw new Error(`${picture.stem} was drawn before pictures kept their tint: init draws it again`)
    }

    const source = decodePng(new Uint8Array(readFileSync(figurePath)))
    const { width, height } = window ? FILL : source
    const focus = window ? Number(/@fill-(\d+)\.png$/.exec(picture.fill)?.[1] ?? 50) : -1
    const box = frameAt(source.width, source.height, width, height, size, at, false, focus)
    image = join(dir, `${picture.stem}@${size}-${position}${window ? `-${width}x${height}` : ''}.png`)
    const crop = { x: 0, y: 0, w: source.width, h: source.height }
    const frame = { crop, at: box, focus }
    writeAtomic(
      image,
      picture.tone
        ? encodeMask(quantize(place(alphaOf(source), frame, width, height)), picture.tone)
        : encodeRgba(placeColors(source, frame, width, height)),
    )
    cover = window
  }

  writeAtomic(
    conf,
    [
      `background-image = ${image.startsWith(`${home}/`) ? `~${image.slice(home.length)}` : image}`,
      `background-image-fit = ${cover ? 'cover' : 'contain'}`,
      `background-image-position = ${position}`,
      `background-image-opacity = ${opacity}`,
      '',
    ].join('\n'),
  )

  return conf
}

export function origins(dataHome: DataHome): Map<string, Origin> {
  return new Map(
    Object.entries(readStore(backgroundsDir(dataHome)).palettes).flatMap(([name, rack]): [string, Origin][] => {
      const [, site, id] = /^([a-z.]+)_(\d+)$/.exec(rack.active) ?? []

      return site && id ? [[name, { site, id: Number(id) }]] : []
    }),
  )
}

function sizeOf(path: string): { width: number; height: number } | undefined {
  try {
    const head = pngHead(new Uint8Array(readFileSync(path)))

    return head ? { width: head.width, height: head.height } : undefined
  } catch {
    return undefined
  }
}

export function decodable(dataHome: DataHome, picture: Picture): boolean {
  if (!picture.original) {
    return false
  }

  const head = new Uint8Array(8)
  let fd: number | undefined

  try {
    fd = openSync(join(backgroundsDir(dataHome), picture.original), 'r')
    readSync(fd, head, 0, head.length, 0)

    return isPng(head) || (head[0] === 0xff && head[1] === 0xd8)
  } catch {
    return false
  } finally {
    if (fd !== undefined) {
      closeSync(fd)
    }
  }
}

function flipped(dir: string, name: string, picture: Picture, paint: Paint): Made | undefined {
  const mode: Mode = isLight(paint.colors) ? 'light' : 'dark'

  const [figure, fill, thumb] = inkFiles(name, picture.key, mode).map((file) => {
    try {
      return retone(new Uint8Array(readFileSync(join(dir, file))), paint.hue.color)
    } catch {
      return undefined
    }
  })

  if (!figure || !fill || !thumb) {
    return undefined
  }

  return laid(
    stemOf(name, picture.key, figure, fill),
    Number(/@fill-(\d+)\.png$/.exec(picture.fill)?.[1] ?? 50),
    figure,
    fill,
    thumb,
  )
}

function dropInks(dir: string, name: string, key: string): void {
  for (const mode of ['dark', 'light'] as const) {
    for (const file of inkFiles(name, key, mode)) {
      rmSync(join(dir, file), { force: true })
    }
  }
}

function adopted(
  dir: string,
  name: string,
  picture: Picture,
  drawn: Made,
  paint: Paint,
  coloring: Coloring,
  peak: Hex | undefined,
  size: { width: number; height: number },
  blurring: number,
  cut: boolean,
  aligns: boolean,
  home: string,
  sticker: number | undefined,
  outline: Edge | undefined,
  edge: Edge | undefined,
  fills: boolean | undefined,
): Picture {
  const next: Picture = {
    ...picture,
    stem: drawn.stem,
    fill: drawn.fill,
    ...paintOf(paint.colors, paint.hue, coloring, peak),
    blur: blurring,
    window: size,
    ...(cut ? { cut: `${kept(name, picture.key)}.cut.png` } : {}),
    ...(cut || picture.cut ? { matte: MATTING } : {}),
  }

  delete next.tried

  if (sticker) {
    next.sticker = sticker
  } else {
    delete next.sticker
  }

  if (outline) {
    next.outline = outline
  } else {
    delete next.outline
  }

  if (fills === true) {
    next.fills = true
  } else if (fills === false) {
    delete next.fills
  }

  if (edge) {
    next.edge = edge
  } else {
    delete next.edge
  }

  if (coloring === 'original') {
    delete next.tone
    delete next.light
  } else {
    delete next.peak
  }

  if (!isLight(paint.colors)) {
    delete next.light
  }

  if (coloring === 'original') {
    dropInks(dir, name, picture.key)
  }

  if (drawn.stem === picture.stem) {
    lay(
      dir,
      drawn.inks.filter(([file]) => !existsSync(join(dir, file))),
    )

    return next
  }

  const same = coloringOf(picture) === coloring && picture.light === next.light
  lay(dir, [...drawn.files, ...drawn.inks])
  const tune = tuneOf(dir, picture)

  const moved =
    same || tune.opacity === undefined || picture.opacity <= 0
      ? tune
      : { ...tune, opacity: rescaled(tune.opacity, picture.opacity, next.opacity) }

  writeTune(dir, next, moved, aligns, home)
  const off = join(dir, `${picture.stem}.off.conf`)

  if (existsSync(off)) {
    copyFileSync(off, join(dir, `${next.stem}.off.conf`))
  }

  return next
}

function windowOfPicture(dir: string, picture: Picture): { width: number; height: number } {
  return picture.window ?? sizeOf(join(dir, picture.fill)) ?? FILL
}

export function redrawn(
  dataHome: DataHome,
  name: string,
  picture: Picture,
  load: () => Rgba | null,
  paint: Paint,
  blurring: number,
  aligns: boolean,
  home: string,
  cut: boolean,
  coloring: Coloring = coloringOf(picture),
  sticker = false,
  edge: Edge | undefined = picture.edge,
): Picture | null {
  const dir = backgroundsDir(dataHome)
  const size = windowOfPicture(dir, picture)
  const image = load()

  if (!image) {
    return null
  }

  const drawing = draw(
    image,
    size.width,
    size.height,
    blurring,
    coloring,
    cut || (picture.cut !== undefined && edge !== 'whole'),
    isLight(paint.colors),
    sticker,
  )

  if (cut) {
    writeAtomic(join(dir, `${kept(name, picture.key)}.cut.png`), encodeGray(alphaOf(image)))
  }

  const peak = drawing.coloring === 'original' ? drawing.peak : undefined
  const result = made(name, picture.key, drawing, paint.hue.color)

  return adopted(
    dir,
    name,
    picture,
    result,
    paint,
    coloring,
    peak,
    size,
    blurring,
    cut,
    aligns,
    home,
    sticker ? STICKERING : undefined,
    drawing.outline,
    edge,
    drawing.outline === 'whole' ? undefined : !drawing.stands,
  )
}

export function swapped(
  dataHome: DataHome,
  name: string,
  picture: Picture,
  paint: Paint,
  aligns: boolean,
  home: string,
): Picture | null {
  const dir = backgroundsDir(dataHome)
  const drawn = flipped(dir, name, picture, paint)

  return drawn
    ? adopted(
        dir,
        name,
        picture,
        drawn,
        paint,
        'tone',
        undefined,
        windowOfPicture(dir, picture),
        picture.blur ?? 0,
        false,
        aligns,
        home,
        picture.sticker,
        picture.outline,
        picture.edge,
        undefined,
      )
    : null
}

export function applyRedraw(dataHome: DataHome, drawn: { name: string; picture: Picture }[]): void {
  const dir = backgroundsDir(dataHome)
  const store = readStore(dir)
  const names = new Set<string>()
  const stale: string[] = []

  for (const { name, picture } of drawn) {
    const rack = rackIn(store, name)
    const at = rack?.pictures.findIndex((held) => held.key === picture.key) ?? -1
    const old = rack?.pictures[at]

    if (!rack || !old) {
      continue
    }

    rack.pictures[at] = picture
    names.add(name)

    if (old.stem !== picture.stem) {
      stale.push(old.stem)
    }
  }

  if (names.size === 0) {
    return
  }

  save(dir, store, [...names])

  for (const stem of stale) {
    forget(dir, stem)
  }
}

function recolor(dir: string, name: string, picture: Picture, hue: Hue): Picture {
  const painted = stemFiles(dir, picture.stem)
    .filter((file) => file.endsWith('.png'))
    .map((file): [string, Uint8Array] => {
      const bytes = new Uint8Array(readFileSync(join(dir, file)))

      return [file, retone(bytes, hue.color) ?? encodeMask(alphaOf(decodePng(bytes)), hue.color)]
    })

  const bytesOf = (file: string) => painted.find(([held]) => held === file)?.[1] ?? new Uint8Array()

  const stem = `${fileStem(name)}.${createHash('sha1')
    .update(picture.key)
    .update(bytesOf(`${picture.stem}.png`))
    .update(bytesOf(picture.fill))
    .digest('hex')
    .slice(0, 8)}`

  const thumb = bytesOf(thumbFile(picture.stem))

  lay(dir, [
    ...painted
      .filter(([file]) => file !== thumbFile(picture.stem))
      .map(([file, bytes]): [string, Uint8Array] => [stem + file.slice(picture.stem.length), bytes]),
    ...(thumb.length > 0 ? thumbFiles(stem, thumb) : []),
  ])

  for (const kind of ['tune', 'off']) {
    const text = readText(join(dir, `${picture.stem}.${kind}.conf`))

    if (text !== undefined) {
      writeAtomic(join(dir, `${stem}.${kind}.conf`), text.split(picture.stem).join(stem))
    }
  }

  return {
    ...picture,
    stem,
    fill: stem + picture.fill.slice(picture.stem.length),
    tone: hue.color,
  }
}

function due(picture: Picture, paint: Paint): boolean {
  const standing = standingOf(picture)

  return standing.drawn === 'tinted' && standing.tone !== paint.hue.color
}

export function retint(dataHome: DataHome, paints: ReadonlyMap<string, Paint>): string[] {
  const dir = backgroundsDir(dataHome)
  const store = readStore(dir)
  const names: string[] = []
  const stale: string[] = []

  for (const [name, rack] of Object.entries(store.palettes)) {
    const paint = paints.get(name)

    if (!paint || !rack.pictures.some((picture) => due(picture, paint))) {
      continue
    }

    rack.pictures = rack.pictures.map((picture) => {
      if (!due(picture, paint)) {
        return picture
      }

      const next = recolor(dir, name, picture, paint.hue)

      if (next.stem !== picture.stem) {
        stale.push(picture.stem)
      }

      return next
    })
    names.push(name)
  }

  if (names.length > 0) {
    save(dir, store, names)

    for (const stem of stale) {
      forget(dir, stem)
    }
  }

  return names
}
