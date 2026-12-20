import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { AGENT } from '../core/booru-terms.ts'
import { messageOf } from '../core/caught.ts'
import {
  aboutIn,
  type Commons,
  mergeWorks,
  parseCommons,
  shelfIn,
  shelvesOf,
  wordsOf,
  type Work,
} from '../core/commons.ts'
import { boundOf, GATE_RULES, measure, missedRules, shownOf } from '../core/contrast.ts'
import {
  type Bundle,
  entryProblem,
  inMode,
  type Manifest,
  type PaletteEntry,
  parseBuiltin,
  remeasured,
  toTheme,
} from '../core/manifest.ts'
import type { Mode } from '../core/mode.ts'
import { need } from '../core/need.ts'
import { marketplaceLayout, readMarketplaceFiles, readWorkFiles, type Report, workLayout } from '../core/own.ts'
import { isRecord } from '../core/record.ts'
import { containsText } from '../core/text.ts'
import { type Identity, MARKETPLACE_FILE, marketplaceId, OFFICIAL, OFFICIAL_SOURCE, slugOf } from '../core/theme.ts'
import { mark } from '../core/trace.ts'
import { CHANNEL } from '../core/version.ts'
import { writeAtomic } from './edits.ts'
import { readLocal, warning } from './local.ts'
import { type CacheHome, type DataHome, type Homes, ttCache, ttData } from './paths.ts'
import {
  cachePath,
  freshnessAt,
  isLocal,
  isRemote,
  localIdentity,
  type MarketplaceInfo,
  marketplaceSources,
  readMarketplaceInfo,
  remoteOwner,
  repoOf,
  shownSource,
  WORKS_LIST,
  writeTry,
} from './sources.ts'
import { readTone, tuned } from './tone.ts'
import { modeFor } from './wiring.ts'

const TIMEOUT = 20_000

const COMMONS_URL = 'https://names.ttheme.dev/authority.json'

const COMMONS_MOST = 8 * 1024 * 1024

export function builtinPath(dataHome: DataHome): string {
  return join(ttData(dataHome), 'current', 'builtin.json')
}

export function commonsPath(cacheHome: CacheHome): string {
  return join(ttCache(cacheHome), 'commons.json')
}

export interface Bundled {
  builtin: Bundle
  commons: Commons
}

export function writeCommons(cacheHome: CacheHome, commons: Commons): void {
  if (commons.works.length > 0) {
    writeAtomic(commonsPath(cacheHome), `${JSON.stringify(commons, null, 2)}\n`)
  }
}

export function readCommons(cacheHome: CacheHome): Commons {
  try {
    return parseCommons(readFileSync(commonsPath(cacheHome), 'utf8'))
  } catch {
    return { works: [] }
  }
}

export function commonsDue(cacheHome: CacheHome): boolean {
  return process.env.TTHEME_NAME_LOOKUP !== 'off' && freshnessAt(commonsPath(cacheHome), WORKS_LIST).due
}

export async function refreshCommons(cacheHome: CacheHome, timeout?: number): Promise<boolean> {
  if (process.env.TTHEME_NAME_LOOKUP === 'off') {
    return false
  }

  const path = commonsPath(cacheHome)

  try {
    const bytes = await bodyWithin(await reach(COMMONS_URL, timeout), COMMONS_MOST, 'the list of works is over 8 MB')
    const next = `${JSON.stringify(parseCommons(new TextDecoder().decode(bytes)), null, 2)}\n`
    const changed = !existsSync(path) || readFileSync(path, 'utf8') !== next

    mkdirSync(dirname(path), { recursive: true })
    writeAtomic(path, next)
    writeTry(WORKS_LIST, undefined)

    return changed
  } catch (error) {
    writeTry(WORKS_LIST, error instanceof Error ? error.message : String(error))

    throw error
  }
}

export function readPackaged(root: string, cacheHome?: CacheHome): Bundled {
  return {
    builtin: parseBuiltin(readFileSync(join(root, 'dist', 'builtin.json'), 'utf8')),
    commons: cacheHome === undefined ? { works: [] } : readCommons(cacheHome),
  }
}

export function readBundled(homes: Homes): Bundled {
  const path = builtinPath(homes.dataHome)

  if (!existsSync(path)) {
    throw new Error(`no built-in palettes at ${path}, run \`npx ttheme@${CHANNEL} init\` first`)
  }

  return {
    builtin: parseBuiltin(readFileSync(path, 'utf8')),
    commons: readCommons(homes.cacheHome),
  }
}

export interface Archive {
  etag?: string
  source?: string
  files: Record<string, string>
}

export interface Sourced {
  source: string
  read?: ReadMarketplace
}

export interface Read {
  bundled: Bundled
  sourced: Sourced[]
  manifest: Manifest
}

export function isOfficial(source: string): boolean {
  return repoOf(source) === OFFICIAL_SOURCE
}

export function bundledOfficial(builtin: Bundle): ReadMarketplace {
  return {
    id: OFFICIAL,
    info: { owner: remoteOwner(OFFICIAL_SOURCE), name: slugOf(OFFICIAL) },
    entries: builtin.palettes,
    works: [],
  }
}

export function readAll(
  homes: Homes,
  warn = true,
  bundled = readBundled(homes),
  sources = marketplaceSources(homes.configHome),
): Read {
  const sourced = sources.map((source) => {
    const read = isRemote(source)
      ? (readCached(homes, source, warn) ?? (isOfficial(source) ? bundledOfficial(bundled.builtin) : undefined))
      : undefined

    return read ? { source, read } : { source }
  })

  const remote = sourced.flatMap(({ read }) => read ?? [])
  const { builtin, commons } = bundled

  const manifest = {
    version: builtin.version,
    gate: builtin.gate,
    palettes: remote.flatMap((m) => m.entries),
    works: mergeWorks(
      commons.works,
      remote.flatMap((m) => m.works),
    ),
  }

  return { bundled, sourced, manifest }
}

export function readMarketplaces(homes: Homes, warn = true, bundled?: Bundled, sources?: string[]): Manifest {
  return readAll(homes, warn, bundled, sources).manifest
}

function parseArchive(source: string): Archive {
  let doc: unknown

  try {
    doc = JSON.parse(source)
  } catch {
    throw new Error('is not valid JSON')
  }

  const files = isRecord(doc) && isRecord(doc.files) ? textsOf(doc.files) : undefined

  if (!isRecord(doc) || !files) {
    throw new Error('is not a copy of a marketplace this ttheme fetched, `ttheme marketplace update` fetches it again')
  }

  return {
    ...(typeof doc.etag === 'string' ? { etag: doc.etag } : {}),
    ...(typeof doc.source === 'string' ? { source: doc.source } : {}),
    files,
  }
}

function textsOf(record: Record<string, unknown>): Record<string, string> | undefined {
  const pairs = Object.entries(record)
  const texts = pairs.filter((pair): pair is [string, string] => typeof pair[1] === 'string')

  return texts.length === pairs.length ? Object.fromEntries(texts) : undefined
}

export function readCachedArchive(cacheHome: CacheHome, source: string): Archive {
  return parseArchive(readFileSync(cachePath(cacheHome, source), 'utf8'))
}

function remoteId(source: string, identity: Identity): string {
  return marketplaceId({ owner: remoteOwner(source), name: identity.name })
}

export function archiveInfo(source: string, archive: Archive): MarketplaceInfo {
  const text = archive.files[MARKETPLACE_FILE]

  if (text === undefined) {
    throw new Error(`${shownSource(source)} has no ${MARKETPLACE_FILE}, \`ttheme marketplace init\` makes one`)
  }

  return readMarketplaceInfo(text, MARKETPLACE_FILE)
}

export function archiveId(source: string, archive: Archive): string {
  return remoteId(source, archiveInfo(source, archive))
}

export function idOf(homes: Homes, source: string): string {
  if (isOfficial(source)) {
    return OFFICIAL
  }

  return isLocal(source)
    ? marketplaceId(localIdentity(source))
    : archiveId(source, readCachedArchive(homes.cacheHome, source))
}

export function nameOf(homes: Homes, source: string): string | undefined {
  try {
    return idOf(homes, source)
  } catch {
    return undefined
  }
}

export interface ReadMarketplace {
  id: string
  info: MarketplaceInfo
  entries: PaletteEntry[]
  works: Work[]
}

export function readArchive(source: string, archive: Archive, report: Report): ReadMarketplace {
  const info = archiveInfo(source, archive)
  const id = remoteId(source, info)
  const shown = shownSource(source)
  const texts = new Map(Object.entries(archive.files).map(([path, text]) => [`${shown}/${path}`, text]))
  const paths = Object.keys(archive.files)
  const at = (path: string) => `${shown}/${path}`
  const read = (file: { path: string }) => texts.get(file.path) ?? ''

  return {
    id,
    info,
    entries: readMarketplaceFiles(marketplaceLayout(paths, at), read, id, report, true),
    works: readWorkFiles(workLayout(paths, at), read, report, true),
  }
}

function readCached(homes: Homes, source: string, warn: boolean): ReadMarketplace | undefined {
  const path = cachePath(homes.cacheHome, source)

  if (!existsSync(path)) {
    return undefined
  }

  try {
    return readArchive(source, readCachedArchive(homes.cacheHome, source), warning(false))
  } catch (error) {
    if (warn) {
      process.stderr.write(`ttheme: skipping ${path}: ${messageOf(error)}\n`)
    }

    return undefined
  }
}

function keptPath(dataHome: DataHome): string {
  return join(ttData(dataHome), 'kept.json')
}

export function writeKept(dataHome: DataHome, entries: PaletteEntry[]): void {
  writeAtomic(keptPath(dataHome), `${JSON.stringify({ palettes: entries }, null, 2)}\n`)
}

export function readKept(dataHome: DataHome): PaletteEntry[] {
  try {
    const doc: unknown = JSON.parse(readFileSync(keptPath(dataHome), 'utf8'))
    const palettes = isRecord(doc) ? doc.palettes : undefined

    return Array.isArray(palettes)
      ? palettes.filter((p: PaletteEntry): p is PaletteEntry => entryProblem(p) === undefined)
      : []
  } catch {
    return []
  }
}

function looks(p: PaletteEntry): string {
  return JSON.stringify([p.background, p.foreground, p.cursor, p.selection, p.ansi, p.other ?? null, p.pictures ?? []])
}

export function updatesOf(dataHome: DataHome, manifest: Manifest): PaletteEntry[] {
  const kept = new Map(readKept(dataHome).map((p) => [p.name, p]))

  return manifest.palettes.filter((p) => {
    const was = kept.get(p.name)

    return was !== undefined && looks(was) !== looks(p)
  })
}

function withSubject(entry: PaletteEntry, subject: string | undefined): PaletteEntry {
  if (entry.subject === subject) {
    return entry
  }

  const { subject: _, ...rest } = entry

  return subject === undefined ? rest : { ...rest, subject }
}

export function untuned(homes: Homes, manifest: Manifest, warn = true, change?: (text: string) => string): Manifest {
  const kept = readKept(homes.dataHome)
  const pinned = new Map(kept.map((p) => [p.name, p]))
  const local = readLocal(homes.configHome, warn, change)

  const palettes = [
    ...manifest.palettes.map((p) => {
      const was = pinned.get(p.name)

      return was ? withSubject(remeasured(was), p.subject) : p
    }),
    ...local.entries,
  ]

  const known = new Set(palettes.map((p) => p.name))

  return {
    ...manifest,
    palettes: [...palettes, ...kept.filter((p) => !known.has(p.name)).map(remeasured)],
    works: mergeWorks(manifest.works, local.works),
  }
}

export interface View {
  manifest: Manifest
  untuned: Manifest
  available: Manifest
  mode: Mode
}

export function viewOf(
  homes: Homes,
  manifest = readMarketplaces(homes),
  warn = true,
  names?: readonly string[],
  change?: (text: string) => string,
): View {
  const plain = untuned(homes, manifest, warn, change)
  const mode = modeFor(homes)
  const wanted = names && new Set(names)

  const worn = (wanted ? plain.palettes.filter((entry) => wanted.has(entry.name)) : plain.palettes).map((entry) =>
    inMode(entry, mode),
  )

  return {
    manifest,
    untuned: plain,
    available: { ...plain, palettes: tuned(worn, readTone(homes.configHome)) },
    mode,
  }
}

export function shown(homes: Homes, manifest: Manifest, warn = true): Manifest {
  const view = untuned(homes, manifest, warn)
  const mode = modeFor(homes)

  return { ...view, palettes: view.palettes.map((entry) => inMode(entry, mode)) }
}

export function available(homes: Homes, manifest: Manifest, warn = true, change?: (text: string) => string): Manifest {
  return viewOf(homes, manifest, warn, undefined, change).available
}

export function readAvailable(homes: Homes): Manifest {
  return viewOf(homes).available
}

export class Missing extends Error {}

export class Unreachable extends Error {}

class Limited extends Unreachable {}

export function whyNot(error: unknown, timeout: number): string {
  if (!(error instanceof Error)) {
    return String(error)
  }

  if (error.name === 'TimeoutError') {
    return `no answer within ${timeout / 1000} s`
  }

  return error.cause instanceof Error ? error.cause.message : error.message
}

export async function reach(
  url: string,
  timeout = TIMEOUT,
  signal?: AbortSignal,
  headers: Record<string, string> = {},
): Promise<Response> {
  let response: Response
  const sent = new Headers(headers)

  if (!sent.has('user-agent')) {
    sent.set('user-agent', AGENT)
  }

  mark('net.start', url)

  try {
    const limit = AbortSignal.timeout(timeout)
    response = await fetch(url, { headers: sent, signal: signal ? AbortSignal.any([limit, signal]) : limit })
  } catch (error) {
    mark('net.fail', url)
    throw new Unreachable(`cannot reach ${url}: ${whyNot(error, timeout)}`)
  }

  mark('net.head', `${response.status} ${url}`)

  if (response.status === 404) {
    throw new Missing(`nothing at ${url}`)
  }

  if (response.headers.get('cf-mitigated') === 'challenge') {
    throw new Limited(`${new URL(url).host} is behind a Cloudflare challenge (${response.status})`)
  }

  if (response.status === 403 || response.status === 429) {
    throw new Limited(
      `${new URL(url).host} is turning requests away for now (${response.status}), try again in a minute`,
    )
  }

  if (!response.ok && response.status !== 304) {
    throw new Error(`${url} answered ${response.status}`)
  }

  return response
}

export async function bodyWithin(
  response: Response,
  most: number,
  tooLarge: string,
  progress?: (got: number, size: number) => void,
  quiet = 0,
): Promise<Uint8Array> {
  const size = Number(response.headers.get('content-length')) || 0

  if (size > most) {
    await response.body?.cancel()
    throw new Error(tooLarge)
  }

  const reader = response.body?.getReader()
  const chunks: Uint8Array[] = []
  let got = 0

  if (!reader) {
    return Buffer.concat(chunks)
  }

  const next = () => {
    if (!quiet) {
      return reader.read()
    }

    let clock: NodeJS.Timeout | undefined

    const silent = new Promise<never>((_, fail) => {
      clock = setTimeout(() => fail(new DOMException('no answer in time', 'TimeoutError')), quiet)
    })

    return Promise.race([reader.read(), silent]).finally(() => clearTimeout(clock))
  }

  try {
    for (let read = await next(); !read.done; read = await next()) {
      const chunk = bytesOf(read.value)
      got += chunk.length

      if (got > most) {
        throw new Error(tooLarge)
      }

      chunks.push(chunk)
      progress?.(got, size)
    }
  } catch (error) {
    reader.cancel().catch(() => {})
    throw error
  }

  return Buffer.concat(chunks)
}

function bytesOf(chunk: unknown): Uint8Array {
  if (!(chunk instanceof Uint8Array)) {
    throw new Error('the answer is not bytes')
  }

  return chunk
}

export async function firstBytes(response: Response, count: number): Promise<Uint8Array> {
  const reader = response.body?.getReader()
  const chunks: Uint8Array[] = []
  let got = 0

  for (let read = await reader?.read(); read && !read.done; read = await reader?.read()) {
    const chunk = bytesOf(read.value)
    chunks.push(chunk)
    got += chunk.length

    if (got >= count) {
      await reader?.cancel()
      break
    }
  }

  return Buffer.concat(chunks).subarray(0, count)
}

export function gateFailures(palette: PaletteEntry): string[] {
  const theme = toTheme(palette)
  const values = measure(theme)

  return missedRules(theme).map(
    (rule) =>
      `${rule.label} ${shownOf(need(values[GATE_RULES.indexOf(rule)], 'a measured contrast'))} ${boundOf(rule)}`,
  )
}

export function find(palettes: PaletteEntry[], name: string, installed: readonly string[] = []): PaletteEntry {
  const exact = palettes.find((p) => p.name === name)

  if (exact) {
    return exact
  }

  const same = palettes.filter((p) => slugOf(p.name) === name)
  const mine = same.filter((p) => installed.includes(p.name))
  const hit = mine.length === 1 ? mine[0] : same.length === 1 ? same[0] : undefined

  if (hit) {
    return hit
  }

  if (same.length > 1) {
    throw new Error(`${name} is ${same.map((p) => p.name).join(', ')} (name the one you mean)`)
  }

  throw new Error(`no palette named ${name} in your marketplaces, ${nearest(palettes, [name])}`)
}

export function nearest(palettes: PaletteEntry[], names: string[]): string {
  const needles = names.map((n) => n.toLowerCase())
  const named = palettes.filter((p) => needles.some((n) => p.name.includes(n)))

  const shelved = palettes.filter(
    (p) => !named.includes(p) && needles.some((n) => (p.subject ?? '').toLowerCase().includes(n)),
  )

  const near = [...named, ...shelved].map((p) => p.name).slice(0, 3)

  return near.length > 0 ? `did you mean: ${near.join(', ')}?` : 'the Browse tab of `ttheme` shows what is there'
}

export function search(palettes: PaletteEntry[], works: readonly Work[], query: string): PaletteEntry[] {
  const shelves = shelvesOf(works)

  return palettes.filter((p) => {
    const about = aboutIn(shelves, p.subject)

    return containsText([p.name, shelfIn(p, shelves), ...wordsOf(about)], query)
  })
}

export function booruTags(
  palettes: PaletteEntry[],
  works: readonly Work[],
  near: PaletteEntry,
  token: string,
): PaletteEntry[] {
  const needle = token.toLowerCase()
  const shelves = shelvesOf(works)
  const home = aboutIn(shelves, near.subject)?.work.id
  const rank = (p: PaletteEntry) => (p.name === near.name ? 0 : aboutIn(shelves, p.subject)?.work.id === home ? 1 : 2)

  return palettes
    .filter((p) => aboutIn(shelves, p.subject)?.character?.danbooru?.toLowerCase().includes(needle))
    .sort((a, b) => rank(a) - rank(b))
}
