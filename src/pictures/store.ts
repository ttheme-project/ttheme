import { existsSync, readFileSync, renameSync, rmSync } from 'node:fs'
import { basename, join } from 'node:path'
import type { Coloring, Colors, Hue } from '../core/backdrop-tone.ts'
import type { Hex } from '../core/color.ts'
import type { Edge, EdgeBlocks } from '../core/picture-panel.ts'
import { toneOf } from '../core/png.ts'
import { isRecord } from '../core/record.ts'
import { echo, stem as fileStem } from '../core/theme.ts'
import { listing, writeAtomic } from '../store/edits.ts'
import { lookParts } from '../store/looks.ts'
import { type DataHome, ttData } from '../store/paths.ts'
import { CONF_HIDDEN, CONF_IMAGE } from './conf.ts'
import { headAlpha } from './cutout.ts'
import type { Paint } from './drawing.ts'
import { inkFiles, thumbFile, thumbFiles, thumbOf, thumbTextFile } from './thumbs.ts'
import { confText, keepLooks, LOOK_CONF, lookFile, strays, writeLook } from './views.ts'

export const SHELF = 'shelf'
export const ORIGINALS = 'originals'
const STORE = 'images.json'
export const VERSION = 1

export interface Original {
  site: string
  id: number
  ext: string
  bytes: Uint8Array
  from?: string
  artist?: string[]
  profiles?: Record<string, string[]>
  source?: string
  cut?: boolean
}

export interface Origin {
  site: string
  id: number
}

export function backgroundsDir(dataHome: DataHome): string {
  return join(ttData(dataHome), 'backgrounds')
}

export interface Picture {
  key: string
  stem: string
  fill: string
  opacity: number
  coloring?: Coloring
  tone?: Hex
  peak?: Hex
  blur?: number
  window?: { width: number; height: number }
  from?: string
  artist?: string[]
  profiles?: Record<string, string[]>
  source?: string
  original?: string
  cut?: string
  matte?: number
  sticker?: number
  edge?: Edge
  outline?: Edge
  fills?: true
  light?: true
  tried?: Attempt
}

export interface Attempt {
  blur: number
  matte: number
  sticker: number
  light: boolean
  coloring: Coloring
}

export interface Rack {
  active: string
  pictures: Picture[]
}

export interface Store {
  version: number
  palettes: Record<string, Rack>
  owed?: Record<string, string[]>
}

export function storePath(dir: string): string {
  return join(dir, STORE)
}

export function readText(path: string): string | undefined {
  try {
    return readFileSync(path, 'utf8')
  } catch {
    return undefined
  }
}

function isStore(doc: unknown): doc is Store {
  return (
    isRecord(doc) &&
    doc.version === VERSION &&
    isRecord(doc.palettes) &&
    Object.values(doc.palettes).every(
      (rack) =>
        isRecord(rack) &&
        Array.isArray(rack.pictures) &&
        rack.pictures.every((picture) => isRecord(picture) && Boolean(picture.key && picture.stem && picture.fill)),
    )
  )
}

export function parsedStore(text: string): Store | { older: unknown } | undefined {
  try {
    const doc: unknown = JSON.parse(text)

    if (isStore(doc)) {
      return doc
    }

    return isRecord(doc) && doc.version !== VERSION ? { older: doc.version } : undefined
  } catch {
    return undefined
  }
}

export function rackIn(store: Store, name: string): Rack | undefined {
  return Object.hasOwn(store.palettes, name) ? store.palettes[name] : undefined
}

export function coloringOf(picture: Picture): Coloring {
  return picture.coloring ?? 'tone'
}

export function stickerFor(picture: Picture, sticker: boolean): boolean {
  return picture.edge === undefined ? sticker : picture.edge === 'sticker'
}

function cameCut(dir: string, picture: Picture): boolean {
  if (picture.cut !== undefined) {
    return false
  }

  if (picture.outline !== undefined) {
    return picture.outline !== 'whole'
  }

  return picture.original !== undefined && headAlpha(join(dir, picture.original)) === true
}

export function edgeOf(dir: string, picture: Picture): Edge {
  if (picture.outline) {
    return picture.outline
  }

  return picture.cut !== undefined || cameCut(dir, picture) ? (picture.sticker ? 'sticker' : 'cut') : 'whole'
}

export function edgeBlocks(dir: string, picture: Picture, cuts: boolean): EdgeBlocks {
  const bare = cameCut(dir, picture)
  const uncut = picture.cut === undefined && !bare && !cuts

  return {
    ...(bare ? { whole: 'bare' } : {}),
    ...(uncut ? { cut: 'uncut', sticker: 'uncut' } : picture.fills ? { sticker: 'fills' } : {}),
  }
}

export function edgeLine(dir: string, picture: Picture, cuts: boolean): string {
  const blocked = Object.entries(edgeBlocks(dir, picture, cuts)).map(([edge, why]) => `${edge}:${why}`)

  return `# edge ${picture.key} ${edgeOf(dir, picture)} ${picture.edge ? 'picked' : 'set'} ${blocked.join(',') || '-'}`
}

export function colorsOf(entry: Colors): Colors {
  return {
    name: entry.name,
    background: entry.background,
    foreground: entry.foreground,
    cursor: entry.cursor,
    ...(entry.selection ? { selection: entry.selection } : {}),
    ansi: entry.ansi,
  }
}

export function paintFor(entry: Colors & { backdrop: Hue }): Paint {
  return { hue: { color: entry.backdrop.color, opacity: entry.backdrop.opacity }, colors: colorsOf(entry) }
}

export function lay(dir: string, files: [string, Uint8Array][]): string[] {
  return files.map(([file, bytes]) => {
    const path = join(dir, file)
    writeAtomic(path, bytes)

    return path
  })
}

export function readStore(dir: string): Store {
  const text = readText(storePath(dir))

  if (text === undefined) {
    return migrate(dir)
  }

  const store = parsedStore(text)

  if (!store) {
    throw new Error(`${storePath(dir)} is damaged: move it away and ttheme starts another from the pictures it finds`)
  }

  if ('older' in store) {
    throw new Error(`${storePath(dir)} is version ${echo(store.older)}: this ttheme reads version ${VERSION}`)
  }

  return store
}

export function pinEdge(dataHome: DataHome, name: string, key: string, edge: Edge): void {
  const dir = backgroundsDir(dataHome)
  const store = readStore(dir)
  const picture = rackIn(store, name)?.pictures.find((held) => held.key === key)

  if (!picture) {
    throw new Error(`${name} has no picture ${key}`)
  }

  picture.edge = edge

  if (edge !== 'sticker') {
    delete picture.sticker
  }

  save(dir, store, [name])
}

export function freshenLooks(dataHome: DataHome, looks: readonly string[]): void {
  const dir = backgroundsDir(dataHome)
  const store = readStore(dir)
  const kept = new Set<string>()

  for (const look of looks) {
    const parts = lookParts(look)
    const picture = parts && rackIn(store, parts.palette)?.pictures.find((held) => held.key === parts.key)

    if (parts && picture) {
      writeLook(dir, parts.palette, picture)
      kept.add(lookFile(parts.palette, parts.key))
    }
  }

  for (const file of listing(dir)) {
    if (LOOK_CONF.test(file) && !kept.has(file)) {
      rmSync(join(dir, file), { force: true })
    }
  }
}

export function hidePictures(dataHome: DataHome, hidden: boolean): void {
  const path = join(backgroundsDir(dataHome), CONF_HIDDEN)
  const text = `${CONF_IMAGE} =\n`

  if (!hidden) {
    rmSync(path, { force: true })
  } else if (readText(path) !== text) {
    writeAtomic(path, text)
  }
}

export function freshenConfs(dataHome: DataHome): void {
  const dir = backgroundsDir(dataHome)

  for (const [name, rack] of Object.entries(readStore(dir).palettes)) {
    const conf = join(dir, `${fileStem(name)}.conf`)
    const text = confText(dir, rack)

    if (readText(conf) !== text) {
      writeAtomic(conf, text)
    }
  }
}

export function save(dir: string, store: Store, names: string[]): void {
  writeAtomic(storePath(dir), `${JSON.stringify(store, null, 2)}\n`)
  const now = Date.now()

  for (const name of names) {
    const rack = rackIn(store, name)
    const conf = join(dir, `${fileStem(name)}.conf`)

    if (rack) {
      writeAtomic(conf, confText(dir, rack))
    } else {
      rmSync(conf, { force: true })
    }

    keepLooks(dir, name, rack)

    for (const file of strays(dir, name, rack, now)) {
      rmSync(join(dir, file), { force: true })
    }
  }
}

export function stemFiles(dir: string, stem: string): string[] {
  return listing(dir).filter((file) => file.startsWith(`${stem}.`) || file.startsWith(`${stem}@`))
}

export function forget(dir: string, stem: string): void {
  for (const file of stemFiles(dir, stem)) {
    rmSync(join(dir, file), { force: true })
  }
}

export function heldBy(dir: string, name: string, picture: Picture): string[] {
  return [
    ...stemFiles(dir, picture.stem),
    ...inkFiles(name, picture.key, 'dark'),
    ...inkFiles(name, picture.key, 'light'),
    ...[picture.original, picture.cut].flatMap((kept) => (kept ? [kept] : [])),
  ].map((file) => join(dir, file))
}

export function discard(dir: string, name: string, picture: Picture): void {
  for (const path of heldBy(dir, name, picture)) {
    rmSync(path, { force: true })
  }
}

function legacyPicture(name: string, text: string | undefined, originals: string[], key?: string): Picture | undefined {
  const fill = basename(/^background-image\s*=\s*(.*?)\s*$/m.exec(text ?? '')?.[1] ?? '')

  if (!fill.startsWith(`${name}.`) || !/^\.[0-9a-f]{8}@fill-\d+\.png$/.test(fill.slice(name.length))) {
    return undefined
  }

  const stem = fill.slice(0, fill.indexOf('@'))
  const known = key ?? /^# image (\S+)$/m.exec(text ?? '')?.[1] ?? `picture_${stem.slice(name.length + 1)}`
  const from = /^# from (.+)$/m.exec(text ?? '')?.[1]
  const opacity = Number(/^background-image-opacity\s*=\s*(\S+)/m.exec(text ?? '')?.[1] ?? 1)
  const original = originals.find((file) => file.startsWith(`${name}-${known}.`))

  return {
    key: known,
    stem,
    fill,
    opacity: Number.isFinite(opacity) ? opacity : 1,
    ...(from ? { from } : {}),
    ...(original ? { original: join(ORIGINALS, original) } : {}),
  }
}

function namedBy(stem: string): string {
  const [owner, marketplace, ...rest] = stem.split('--')

  return owner && marketplace && (rest.length === 1 || rest.length === 2)
    ? `${owner}@${marketplace}/${rest.join('/')}`
    : stem
}

function listedPictures(dir: string, stem: string, text: string, originals: string[]): Rack | undefined {
  const own = new Set([...text.matchAll(/^# colors (\S+) original$/gm)].map((match) => match[1]))
  const pages = new Map([...text.matchAll(/^# source (\S+) .* (\S+)$/gm)].map((match) => [match[1], match[2]]))

  const pictures = [...text.matchAll(/^# picture (\S+) (\S+) (\S+) (\S+) (\S+)(?: (.+))?$/gm)].flatMap(
    ([, key = '', held = '', fill = '', strength, by = '-', from]): Picture[] => {
      const opacity = Number(strength)

      if (!held.startsWith(`${stem}.`) || !fill.startsWith(held) || !Number.isFinite(opacity)) {
        return []
      }

      const kept = `${stem}-${key}.`
      const original = originals.find((file) => file.startsWith(kept) && file !== `${kept}cut.png`)
      const tone = own.has(key) ? undefined : toneIn(join(dir, fill))
      const page = pages.get(key)

      return [
        {
          key,
          stem: held,
          fill,
          opacity,
          ...(own.has(key) ? { coloring: 'original' as const } : {}),
          ...(tone ? { tone } : {}),
          ...(from ? { from } : {}),
          ...(by === '-' ? {} : { artist: by.split(',') }),
          ...(page ? { source: page } : {}),
          ...(original ? { original: join(ORIGINALS, original) } : {}),
          ...(originals.includes(`${kept}cut.png`) ? { cut: join(ORIGINALS, `${kept}cut.png`) } : {}),
        },
      ]
    },
  )

  const active = /^# image (\S+) \d+\/\d+$/m.exec(text)?.[1]
  const shown = pictures.find((picture) => picture.key === active) ?? pictures[0]

  return shown ? { active: shown.key, pictures } : undefined
}

function toneIn(path: string): Hex | undefined {
  try {
    return toneOf(new Uint8Array(readFileSync(path)))
  } catch {
    return undefined
  }
}

function adopt(from: string, to: string): void {
  if (existsSync(from)) {
    renameSync(from, to)
  }
}

function migrate(dir: string): Store {
  const store: Store = { version: VERSION, palettes: {} }

  if (!existsSync(dir)) {
    return store
  }

  const originals = listing(join(dir, ORIGINALS))

  const confs = listing(dir)
    .filter(
      (file) =>
        file.endsWith('.conf') && file !== 'shown.conf' && !/\.(tune|off)\.conf$/.test(file) && !LOOK_CONF.test(file),
    )
    .map((file) => file.slice(0, -'.conf'.length))

  const shelf = join(dir, SHELF)
  const moved: string[] = []

  for (const name of new Set([...confs, ...listing(shelf)])) {
    const listed = listedPictures(dir, name, readText(join(dir, `${name}.conf`)) ?? '', originals)

    if (listed) {
      store.palettes[namedBy(name)] = listed
      continue
    }

    const pictures: Picture[] = []
    const shown = legacyPicture(name, readText(join(dir, `${name}.conf`)), originals)

    if (shown) {
      adopt(join(dir, `${name}.tune.conf`), join(dir, `${shown.stem}.tune.conf`))
      adopt(join(dir, `${name}.off.conf`), join(dir, `${shown.stem}.off.conf`))
      pictures.push(shown)
    }

    for (const key of listing(join(shelf, name))) {
      const from = join(shelf, name, key)
      const picture = legacyPicture(name, readText(join(from, '.conf')), originals, key)

      if (!picture) {
        continue
      }

      for (const file of listing(from)) {
        const to = file === '.tune.conf' || file === '.off.conf' ? `${picture.stem}${file}` : `${name}${file}`

        if (file !== '.conf') {
          renameSync(join(from, file), join(dir, to))
        }
      }

      moved.push(from)
      pictures.push(picture)
    }

    if (pictures.length > 0) {
      pictures.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
      const active = shown ?? pictures[0]

      if (active) {
        store.palettes[namedBy(name)] = { active: active.key, pictures }
      }
    }
  }

  save(dir, store, Object.keys(store.palettes))

  for (const from of moved) {
    rmSync(from, { recursive: true, force: true })
  }

  for (const name of listing(shelf)) {
    if (listing(join(shelf, name)).length === 0) {
      rmSync(join(shelf, name), { recursive: true, force: true })
    }
  }

  if (listing(shelf).length === 0) {
    rmSync(shelf, { recursive: true, force: true })
  }

  return store
}

export function thumbless(dataHome: DataHome): { name: string; key: string }[] {
  const dir = backgroundsDir(dataHome)
  const files = new Set(listing(dir))

  return Object.entries(readStore(dir).palettes).flatMap(([name, rack]) =>
    rack.pictures.flatMap((picture) =>
      files.has(picture.fill) && !(files.has(thumbFile(picture.stem)) && files.has(thumbTextFile(picture.stem)))
        ? [{ name, key: picture.key }]
        : [],
    ),
  )
}

export function writeThumb(dataHome: DataHome, name: string, key: string): boolean {
  const dir = backgroundsDir(dataHome)
  const picture = rackIn(readStore(dir), name)?.pictures.find((held) => held.key === key)

  if (!picture) {
    return false
  }

  try {
    lay(dir, thumbFiles(picture.stem, thumbOf(new Uint8Array(readFileSync(join(dir, picture.fill))))))

    return true
  } catch {
    return false
  }
}
