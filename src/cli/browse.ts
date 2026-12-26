import { isHex } from '../core/color.ts'
import type { Sort } from '../core/commons.ts'
import { inMode, type Manifest, type PaletteEntry, remeasured } from '../core/manifest.ts'
import { type Mode, modeOf } from '../core/mode.ts'
import type { Wired } from '../core/terminals.ts'
import { marketplaceId, publisherOf } from '../core/theme.ts'
import * as msg from '../messages/browse.ts'
import * as shared from '../messages/marketplaces.ts'
import {
  available,
  idOf,
  type Read,
  readAll,
  readKept,
  readMarketplaces,
  untuned,
  updatesOf,
} from '../store/available.ts'
import { type Installed, readInstalled, rebased, worn, writeInstalled } from '../store/installed.ts'
import { readMarketplaceDir, warning } from '../store/local.ts'
import { readIndex } from '../store/marketplace-index.ts'
import { nameSearch } from '../store/names.ts'
import { type Homes, homesOf } from '../store/paths.ts'
import {
  autoUpdates,
  isLocal,
  isRemote,
  localIdentity,
  marketplacesOf,
  readTries,
  repoOf,
  shownSource,
  type Tried,
} from '../store/sources.ts'
import { readTone, tunedIn } from '../store/tone.ts'
import { modeFor } from '../store/wiring.ts'
import { liveOf } from '../terminals/live.ts'
import { colorless } from '../terminals/osc.ts'
import { sendColors } from '../terminals/terminal.ts'
import { BrowsePanel } from '../tui/browse/browse.ts'
import type { BrowseIo, BrowseResult, Marketplace } from '../tui/browse/types.ts'
import { HUB_CLOSED, HUB_UPDATE, hubFrom, hubOf } from '../tui/hub.ts'
import { promptFx } from '../tui/palette-rows.ts'
import { into, say } from '../tui/pending.ts'
import { interactive } from '../tui/terminal.ts'
import { EXIT } from './answer.ts'
import { reload, takeUpdates } from './installs.ts'
import { dropCache, lastUpdate, withMarketplaces } from './marketplaces.ts'
import { bringPictures } from './pictures.ts'
import {
  AUTO_TIMEOUT,
  cachedMarketplace,
  dueSources,
  type Fetched,
  fetchMarketplace,
  refreshMarketplace,
  storeMarketplace,
} from './refresh.ts'
import { autoWanted, releaseLine } from './release.ts'
import { commit, forget } from './sync.ts'
import { updatable } from './upstreams.ts'
import { visit } from './visit.ts'

function inWear(mode: Mode, entries: readonly PaletteEntry[]): PaletteEntry[] {
  return entries.map((entry) => (modeOf(entry) === mode ? entry : inMode(entry, mode)))
}

function sortOf(value: string | undefined): Sort {
  return value === 'cast' ? 'cast' : 'abc'
}

function marketplaceState(
  homes: Homes,
  state: Installed,
  source: string,
  tries: Record<string, Tried>,
  read: Read,
  mode: Mode,
): Marketplace {
  const held = read.sourced.find((sourced) => sourced.source === source)?.read
  const marketplace = held ?? cachedMarketplace(homes, source)
  let id: string

  try {
    id = marketplace?.id ?? idOf(homes, source)
  } catch {
    id = isRemote(source) ? repoOf(source) : shownSource(source)
  }

  return {
    source,
    id,
    ...(marketplace?.info.description ? { description: marketplace.info.description } : {}),
    shown: shownSource(source),
    entries: inWear(mode, marketplace?.entries ?? []),
    works: marketplace?.works ?? [],
    auto: autoUpdates(source, state.updates),
    status: lastUpdate(homes, source, tries),
  }
}

function updateNames(homes: Homes, manifest: Manifest): string[] {
  return [...updatesOf(homes.dataHome, manifest).map((e) => e.name), ...updatable(homes, manifest)]
}

function browseIo(
  homes: Homes,
  state: Installed,
  fetched: Map<string, Fetched>,
  lookups: AbortSignal,
  apply: BrowseIo['apply'],
): BrowseIo {
  const names = nameSearch(process.env.TTHEME_NAME_LOOKUP, { cache: homes.cacheHome })

  return {
    refresh: async (source) => {
      if (!isLocal(source)) {
        await refreshMarketplace(homes, source, AUTO_TIMEOUT)
      }

      const read = readAll(homes, false)

      return {
        marketplace: marketplaceState(homes, state, source, readTries(), read, modeFor(homes)),
        updates: updateNames(homes, read.manifest),
      }
    },
    fetch: async (source) => {
      if (isLocal(source)) {
        const info = localIdentity(source)
        const id = marketplaceId(info)
        const { entries, works } = readMarketplaceDir(source, id, warning(false))

        return {
          source,
          id,
          ...(info.description ? { description: info.description } : {}),
          shown: shownSource(source),
          entries: inWear(modeFor(homes), entries),
          works,
          auto: false,
          status: shared.alwaysUpToDate(),
        }
      }

      const got = await fetchMarketplace(source, undefined, lookups)
      fetched.set(source, got)

      return {
        source,
        id: got.id,
        ...('info' in got && got.info.description ? { description: got.info.description } : {}),
        shown: shownSource(source),
        entries: inWear(modeFor(homes), got.entries),
        works: got.works,
        auto: autoUpdates(source, {}),
        status: msg.notAddedYet(),
      }
    },
    index: () => readIndex(lookups),
    ...(names ? { names: (query, signal) => names(query, AbortSignal.any([signal, lookups])) } : {}),
    visit,
    apply,
  }
}

function marketplaceChanges(result: BrowseResult, marketplaces: Marketplace[], wanted: string[]): string[] {
  const lines: string[] = []

  for (const m of result.adds) {
    const auto = result.auto[m.source] ?? m.auto
    lines.push(shared.added(m.id, m.shown, m.entries.length, auto))
  }

  for (const source of result.removes) {
    const id = marketplaces.find((m) => m.source === source)?.id ?? source
    lines.push(shared.removed(id, shownSource(source)))
    const kept = wanted.filter((name) => publisherOf(name) === id)

    if (kept.length > 0) {
      lines.push(shared.keptNote(kept))
    }
  }

  for (const [source, on] of Object.entries(result.auto)) {
    const marketplace = marketplaces.find((m) => m.source === source)

    if (marketplace && !result.removes.includes(source)) {
      lines.push(msg.autoChanged(marketplace.id, on))
    }
  }

  return lines
}

async function applyBrowse(
  homes: Homes,
  marketplaces: Marketplace[],
  result: BrowseResult,
  fetched: Map<string, Fetched>,
  opened: readonly string[],
): Promise<void> {
  const current = readInstalled(homes)
  const moved = result.adds.length + result.removes.length + Object.keys(result.auto).length > 0

  for (const m of result.adds) {
    const got = fetched.get(m.source)

    if (got) {
      storeMarketplace(homes.cacheHome, got)
    }
  }

  const sources = [
    ...marketplacesOf(current.marketplaces).filter((s) => !result.removes.includes(s)),
    ...result.adds.map((m) => m.source),
  ]

  const placed = withMarketplaces(current, sources, { ...current.updates, ...result.auto })

  if (moved) {
    writeInstalled(homes, placed)
  }

  const manifest = readMarketplaces(homes, false)

  const kept = rebased(opened, result.picked, current.palettes)

  const wanted = available(homes, manifest, false)
    .palettes.filter((e) => kept.has(e.name))
    .map((e) => e.name)

  const dropped = current.palettes.filter((n) => !wanted.includes(n))
  const added = wanted.filter((n) => !current.palettes.includes(n))
  const renew = result.renew.filter((n) => wanted.includes(n))

  if (!moved && added.length === 0 && dropped.length === 0 && renew.length === 0) {
    say(msg.nothingChanged())

    return
  }

  const next = { ...placed, palettes: wanted }
  const pointed = commit(homes, manifest, current, next)
  const changed = new Set<Wired>()
  forget(homes, manifest, current.terminals, dropped)

  for (const source of result.removes) {
    dropCache(homes.cacheHome, source)
  }

  for (const line of marketplaceChanges(result, marketplaces, wanted)) {
    say(line)
  }

  for (const name of added) {
    say(msg.addedPalette(name))
  }

  for (const name of dropped) {
    say(msg.droppedPalette(name))
  }

  await bringPictures(
    homes,
    available(homes, manifest, false).palettes.filter((e) => added.includes(e.name)),
    next.terminals,
  )

  if (renew.length > 0) {
    const notes = await takeUpdates(homes, renew, changed)

    for (const name of renew) {
      say(msg.updatedPalette(name))
    }

    for (const note of notes) {
      say(note)
    }
  }

  reload(pointed.get('konsole')?.changed || changed.has('konsole'))
}

export async function runBrowse(): Promise<number> {
  if (!interactive()) {
    throw new Error('needs a terminal')
  }

  const hub = hubOf(process.env)
  const from = hubFrom(process.env)
  const homes = homesOf()
  const state = readInstalled(homes)
  const was = readKept(homes.dataHome)
  const tries = readTries()
  const auto = autoWanted()
  const read = readAll(homes)
  const { manifest } = read
  const mode = modeFor(homes)
  const view = untuned(homes, manifest, false)

  const marketplaces = marketplacesOf(state.marketplaces).map((source) =>
    marketplaceState(homes, state, source, tries, read, mode),
  )

  const names = new Set(marketplaces.flatMap((m) => m.entries.map((e) => e.name)))

  const kept = inWear(mode, was.filter((e) => state.palettes.includes(e.name) && !names.has(e.name)).map(remeasured))

  const fetched = new Map<string, Fetched>()
  const lookups = new AbortController()
  const tty = process.stdout.isTTY === true
  const live = liveOf(process.env, tty, homes)
  const look = hub ? (process.env.TTHEME_HUB_LOOK ?? '') : undefined
  const mark = hub ? (process.env.TTHEME_HUB_MARK ?? '').split(' ').filter(isHex) : []
  const saved = live ? await live.saved(look) : new Map<string, string>()
  const startup = worn(state)

  if (hub) {
    process.stdout.write('\x1b[?2026h')
  }

  const panel = new BrowsePanel({
    marketplaces,
    kept,
    installed: state.palettes,
    updates: updateNames(homes, manifest),
    tuned: tunedIn(readTone(homes.configHome), view.palettes, mode),
    works: view.works,
    sort: sortOf(process.env.TTHEME_SORT),
    ...(startup ? { startup } : {}),
    ...(hub
      ? {
          hub,
          ...(from ? { from } : {}),
          release: () => releaseLine(),
          ...(mark.length === 3 ? { mark } : {}),
        }
      : {}),
    due: auto ? dueSources(homes, state) : [],
    io: browseIo(homes, state, fetched, lookups.signal, (result, report) =>
      into({ say: report.say, set: report.status }, () =>
        applyBrowse(homes, marketplaces, result, fetched, state.palettes),
      ),
    ),
    color: !colorless(),
    lookups: process.env.TTHEME_MARKETPLACE_LOOKUP !== 'off',
    ...(hub && process.env.TTHEME_HUB_SEARCH ? { search: process.env.TTHEME_HUB_SEARCH } : {}),
    fx: promptFx(process.env.TTHEME_FX),
    help: process.env.TTHEME_HELP_BOX !== 'off',
    owns: tty && !hub,
    ...(live ? { onFocus: (entry: PaletteEntry) => sendColors(live.paint(entry)) } : {}),
  })

  try {
    await panel.run()
  } finally {
    live?.stop?.()

    if (live && (!hub || panel.next() === undefined || panel.next() === HUB_UPDATE)) {
      sendColors(live.restore(saved))
    }

    lookups.abort()
  }

  await panel.idle()
  const go = panel.next()

  if (hub && go !== undefined && go !== HUB_UPDATE) {
    return go
  }

  if (tty && hub) {
    process.stdout.write('\x1b[?1049l\x1b[?25h')
  }

  if (go === HUB_UPDATE) {
    return HUB_UPDATE
  }

  if (panel.applied()) {
    for (const line of panel.lines()) {
      console.log(line)
    }

    const failure = panel.failure()

    if (failure) {
      throw failure
    }

    return hub ? HUB_CLOSED : EXIT.done
  }

  console.log(msg.nothingChanged())

  return hub ? HUB_CLOSED : EXIT.unchanged
}
