import { existsSync, mkdirSync, utimesSync } from 'node:fs'
import { messageOf } from '../core/caught.ts'
import { WORKS_DIR, type Work } from '../core/commons.ts'
import { freshnessOf, REFRESH_AFTER, RETRY_AFTER } from '../core/freshness.ts'
import type { PaletteEntry } from '../core/manifest.ts'
import { SETS_DIR } from '../core/sets.ts'
import { untar } from '../core/tarball.ts'
import { BUILTIN, MARKETPLACE_FILE, marketplaceId } from '../core/theme.ts'
import {
  type Archive,
  bodyWithin,
  builtinPath,
  commonsDue,
  Missing,
  type ReadMarketplace,
  reach,
  readArchive,
  readBundled,
  readCachedArchive,
  readMarketplaces,
  refreshCommons,
  updatesOf,
} from '../store/available.ts'
import { writeAtomic } from '../store/edits.ts'
import { type Installed, readInstalled } from '../store/installed.ts'
import { readMarketplaceDir, warning } from '../store/local.ts'
import { type CacheHome, type Homes, homesOf } from '../store/paths.ts'
import {
  archiveUrl,
  autoUpdates,
  cachePath,
  freshness,
  installedPath,
  isLocal,
  isRemote,
  localIdentity,
  type MarketplaceInfo,
  marketplacesDir,
  marketplacesOf,
  readTries,
  refOf,
  shownSource,
  writeTry,
} from '../store/sources.ts'
import { cap } from '../tui/keycaps.ts'
import { pending } from '../tui/pending.ts'
import { MARKS } from '../tui/style.ts'
import { autoWanted, initCommand } from './release.ts'
import { behindOf, conflictLine, updatable } from './upstreams.ts'

export { REFRESH_AFTER, RETRY_AFTER }

export const AUTO_TIMEOUT = 5_000
const ARCHIVE_MOST = 16 * 1024 * 1024
const TEXT_MOST = 4 * 1024 * 1024
const MARKETPLACE_PATH = new RegExp(`^(?:${SETS_DIR}|${WORKS_DIR})/[^/]+\\.toml$`)

export interface FetchedMarketplace {
  source: string
  id: string
  entries: PaletteEntry[]
  works: Work[]
  archive: Archive
  info: MarketplaceInfo
}

export type Fetched = FetchedMarketplace | { source: string; id: string; entries: PaletteEntry[]; works: Work[] }

export function isDue(auto: boolean, fetched: number | undefined, failed: number | undefined, now: number): boolean {
  return auto && freshnessOf(fetched, failed, now).due
}

export function dueSources(homes: Homes, state: Installed, now = Date.now()): string[] {
  const tries = readTries()

  return marketplacesOf(state.marketplaces).filter(
    (source) => autoUpdates(source, state.updates) && freshness(homes.cacheHome, source, tries, now).due,
  )
}

function archiveOf(tarball: Uint8Array, etag: string | null): Archive {
  const text = new TextDecoder()
  const kept = [...untar(tarball)].filter(([path]) => path === MARKETPLACE_FILE || MARKETPLACE_PATH.test(path))

  if (kept.reduce((size, [, data]) => size + data.length, 0) > TEXT_MOST) {
    throw new Error(`its palette and work files are more than ${TEXT_MOST / 1024 / 1024} MB`)
  }

  const files = Object.fromEntries(kept.map(([path, data]) => [path, text.decode(data)]))

  return { ...(etag ? { etag } : {}), files }
}

export async function fetchArchive(
  source: string,
  timeout?: number,
  signal?: AbortSignal,
  etag?: string,
): Promise<Archive | undefined> {
  let response: Response

  try {
    response = await reach(archiveUrl(source), timeout, signal, etag ? { 'if-none-match': etag } : {})
  } catch (error) {
    if (error instanceof Missing) {
      const ref = refOf(source)
      throw new Error(`${shownSource(source)}${ref ? ` has no ${ref}` : ' is not there'} — is the repository public?`, {
        cause: error,
      })
    }

    throw error
  }

  if (response.status === 304) {
    return undefined
  }

  const bytes = await bodyWithin(response, ARCHIVE_MOST, `the archive is more than ${ARCHIVE_MOST / 1024 / 1024} MB`)

  return archiveOf(bytes, response.headers.get('etag'))
}

export function fromArchive(source: string, archive: Archive): FetchedMarketplace {
  const { id, info, entries, works } = readArchive(source, archive, warning(false))

  return { source, id, entries, works, archive, info }
}

export async function fetchMarketplace(
  homes: Homes,
  source: string,
  timeout?: number,
  signal?: AbortSignal,
): Promise<Fetched> {
  if (source === BUILTIN) {
    if (!existsSync(builtinPath(homes.dataHome))) {
      throw new Error(`the built-in palettes are not on this machine — \`${initCommand()}\` puts them back`)
    }

    return { source, id: BUILTIN, entries: cachedEntries(homes, BUILTIN), works: [] }
  }

  const archive = await fetchArchive(source, timeout, signal)

  if (!archive) {
    throw new Error(`${shownSource(source)} answered as if nothing had changed`)
  }

  return fromArchive(source, archive)
}

export function storeMarketplace(cacheHome: CacheHome, fetched: Fetched): void {
  if (!('archive' in fetched)) {
    return
  }

  mkdirSync(marketplacesDir(cacheHome), { recursive: true })
  writeAtomic(
    cachePath(cacheHome, fetched.source),
    `${JSON.stringify({ ...fetched.archive, source: fetched.source })}\n`,
  )
}

function cachedArchive(homes: Homes, source: string): Archive | undefined {
  try {
    return readCachedArchive(homes.cacheHome, source)
  } catch {
    return undefined
  }
}

export function cachedEntries(homes: Homes, source: string): PaletteEntry[] {
  try {
    if (source === BUILTIN) {
      return readBundled(homes).builtin.palettes
    }

    return readArchive(source, readCachedArchive(homes.cacheHome, source), warning(false)).entries
  } catch {
    return []
  }
}

async function fetchNewer(homes: Homes, source: string, timeout?: number): Promise<Fetched | undefined> {
  if (!isRemote(source)) {
    return fetchMarketplace(homes, source, timeout)
  }

  const cached = cachedArchive(homes, source)
  const etag = cached && (cached.source ?? source) === source ? cached.etag : undefined
  const archive = await fetchArchive(source, timeout, undefined, etag)

  return archive && fromArchive(source, archive)
}

export async function refreshMarketplace(homes: Homes, source: string, timeout?: number): Promise<void> {
  let fetched: Fetched | undefined

  try {
    fetched = await fetchNewer(homes, source, timeout)
  } catch (error) {
    writeTry(source, messageOf(error))
    throw error
  }

  if (fetched) {
    storeMarketplace(homes.cacheHome, fetched)
  } else {
    const now = new Date()
    utimesSync(cachePath(homes.cacheHome, source), now, now)
  }

  writeTry(source, undefined)
}

export async function attempt(homes: Homes, source: string, timeout?: number): Promise<Error | undefined> {
  try {
    await refreshMarketplace(homes, source, timeout)

    return undefined
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error))
  }
}

export function failureLine(source: string, failure: Error): string {
  return `${shownSource(source)}: ${failure.message}`
}

export function cachedMarketplace(homes: Homes, source: string): ReadMarketplace | undefined {
  try {
    if (isLocal(source)) {
      const info = localIdentity(source)
      const id = marketplaceId(info)

      return { id, info, ...readMarketplaceDir(source, id, warning(false)) }
    }

    return isRemote(source)
      ? readArchive(source, readCachedArchive(homes.cacheHome, source), warning(false))
      : undefined
  } catch {
    return undefined
  }
}

export function updatesLine(homes: Homes): string | undefined {
  const manifest = readMarketplaces(homes, false)
  const names = [...updatesOf(homes.dataHome, manifest).map((e) => e.name), ...updatable(homes, manifest)]

  const lines = [
    ...(names.length > 0
      ? [
          `${names.join(', ')} ${names.length === 1 ? 'has an update' : 'have updates'} — ${cap('ctrl+r')} on a palette marked ${MARKS.update} in Browse (\`ttheme\`) takes it`,
        ]
      : []),
    ...behindOf(homes.configHome, manifest).flatMap((behind) => conflictLine(behind) ?? []),
  ]

  return lines.length > 0 ? lines.join('\n') : undefined
}

export async function autoRefresh(homes = homesOf()): Promise<void> {
  try {
    if (!autoWanted() || !existsSync(installedPath(homes.configHome))) {
      return
    }

    const due = dueSources(homes, readInstalled(homes))
    const works = commonsDue(homes.cacheHome)

    if (due.length === 0 && !works) {
      return
    }

    const named = [...due.map(shownSource), ...(works ? ['the list of works'] : [])]
    const line = pending(`Checking ${named.join(', ')} for updates`)

    await Promise.all([
      ...due.map((source) => attempt(homes, source, AUTO_TIMEOUT)),
      ...(works ? [refreshCommons(homes.cacheHome, AUTO_TIMEOUT).catch(() => false)] : []),
    ])
    line.done()
  } catch {
    return
  }
}
