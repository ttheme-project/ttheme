import { existsSync, readFileSync, rmSync, utimesSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { Work } from '../core/commons.ts'
import { type Manifest, type PaletteEntry, toTheme } from '../core/manifest.ts'
import { type Mode, SETTINGS } from '../core/mode.ts'
import { terminalName, type Wired } from '../core/terminals.ts'
import { owned, publisherOf, stem, type Theme } from '../core/theme.ts'
import { restartFor, writeFile } from '../messages/terminals.ts'
import { retint } from '../pictures/backdrop.ts'
import { type ProfileBackground, readBackdrop } from '../pictures/conf.ts'
import { backgroundsDir, freshenConfs, freshenLooks, hidePictures, paintFor } from '../pictures/store.ts'
import { forgetAppearance, knowAppearance } from '../store/appearance.ts'
import { available, nameOf, nearest, type View, viewOf, writeKept } from '../store/available.ts'
import { compileZsh, editUserFile, listing, relink, restoreUserFile, symlinked, writeAtomic } from '../store/edits.ts'
import { type Host, systemHost } from '../store/host.ts'
import { type Installed, readInstalled, worn, writeInstalled } from '../store/installed.ts'
import { lookParts, pinnedLooks } from '../store/looks.ts'
import { type DataHome, type Homes, ttShell } from '../store/paths.ts'
import { activePreset } from '../store/presets.ts'
import { marketplacesOf } from '../store/sources.ts'
import { readTone, tunedNames } from '../store/tone.ts'
import { modeFor, modeSetting, settingValue } from '../store/wiring.ts'
import { ownedIn, readText, themeFiles, tilde } from '../terminals/common.ts'
import { wirings } from '../terminals/index.ts'
import { settingsFor } from '../terminals/terminal.ts'
import type { Ctx, Moment, Now, Out, Pointed, Unwired } from '../terminals/types.ts'
import { shellTables } from './emit-shell.ts'

export function resolve(manifest: Manifest, names: string[]): PaletteEntry[] {
  const known = new Map(manifest.palettes.map((p) => [p.name, p]))
  const missing = names.filter((n) => !known.has(n))

  if (missing.length > 0) {
    const present = new Set(manifest.palettes.map((p) => publisherOf(p.name)))
    const marketplaces = [...new Set(missing.flatMap((n) => publisherOf(n) || [])).difference(present)]

    const hint =
      marketplaces.length > 0
        ? `add ${marketplaces.join(', ')} first (the Browse tab of \`ttheme\` finds a marketplace's repository)`
        : nearest(manifest.palettes, missing)

    throw new Error(`not in any marketplace: ${missing.join(', ')}\n${hint}`)
  }

  const wanted = new Set(names)

  return manifest.palettes.filter((p) => wanted.has(p.name))
}

function now(homes: Homes, state: Installed, home: string, mode = modeFor(homes)): Now {
  return { ...homes, home, state, startup: worn(state), mode }
}

function backdropsOf(dataHome: DataHome, themes: readonly Theme[], home: string): Map<string, ProfileBackground> {
  const dir = backgroundsDir(dataHome)
  const files = new Set(listing(dir))
  const found = new Map<string, ProfileBackground>()

  for (const theme of themes) {
    const picture = files.has(`${stem(theme.name)}.conf`) ? readBackdrop(dir, theme.name, home) : undefined

    if (picture) {
      found.set(theme.name, picture)
    }
  }

  return found
}

function looksOf(configHome: string, themes: readonly Theme[]): Theme[] {
  const by = new Map(themes.map((theme) => [theme.name, theme]))

  return pinnedLooks(configHome).flatMap((name) => {
    const theme = by.get(lookParts(name)?.palette ?? '')

    return theme ? [{ ...theme, name }] : []
  })
}

function context(homes: Homes, entries: PaletteEntry[], state: Installed, home: string, host: Host, mode: Mode): Ctx {
  const themes = entries.map(toTheme)
  const pinned = looksOf(homes.configHome, themes)
  const backdrops = backdropsOf(homes.dataHome, [...themes, ...pinned], home)
  const hidden = settingValue(homes, 'TTHEME_BG') === 'off'
  const confs = new Set(hidden ? listing(backgroundsDir(homes.dataHome)) : [])
  const looks = pinned.filter((look) => backdrops.has(look.name) || confs.has(`${stem(look.name)}.conf`))

  return { ...now(homes, state, home, mode), entries, themes, looks, backdrops, host }
}

function readOr(path: string): string | undefined {
  try {
    return readFileSync(path, 'utf8')
  } catch {
    return undefined
  }
}

function writer(ctx: Ctx): Out & { written: string[]; repainted: boolean; changed: boolean } {
  const written: string[] = []

  const out = {
    written,
    repainted: false,
    changed: false,
    write(path: string, content: string, aside?: string): boolean {
      written.push(path)

      if (readOr(path) === content) {
        return false
      }

      out.changed = true
      writeAtomic(path, content, aside)

      return true
    },
    place(path: string, content: string): void {
      written.push(path)

      if (!existsSync(path)) {
        out.changed = true
        writeAtomic(path, content)
      }
    },
    wire(path: string, content: string): void {
      written.push(path)
      out.changed = editUserFile(path, content) || out.changed
    },
    note(path: string): void {
      written.push(path)
    },
    remove(path: string): void {
      rmSync(path, { force: true })
    },
    themes(wiring: Parameters<Out['themes']>[0]): void {
      const dir = wiring.shelf?.dir(ctx)

      if (!dir || wiring.shelf?.when?.(ctx) === false) {
        return
      }

      const there = new Set(listing(dir))
      const addressed = wiring.shelf?.addressed === true

      for (const theme of ctx.themes) {
        for (const { file, content } of themeFiles(wiring, theme)) {
          const path = join(dir, file)

          if (!there.has(file)) {
            out.changed = true
            written.push(path)
            writeAtomic(path, content)
          } else if (addressed) {
            written.push(path)
          } else {
            out.write(path, content)
          }
        }
      }
    },
    repaint(): void {
      out.repainted = true
    },
  }

  return out
}

function layer(ctx: Ctx, host: Host): Record<string, string> {
  return Object.fromEntries(
    wirings(ctx.state.terminals).flatMap((wiring) => Object.entries(wiring.layer?.(ctx, host) ?? {})),
  )
}

export function settle(homes: Homes, state: Installed, host: Host): void {
  if (modeSetting(homes) === 'system') {
    knowAppearance(host, !settingsFor(state.terminals, host).includes('system'))
  } else {
    forgetAppearance()
  }
}

export function sync(
  homes: Homes,
  manifest: Manifest,
  state: Installed,
  home = homedir(),
  host: Host = systemHost(),
  settled?: View,
  changed = new Set<Wired>(),
): string[] {
  settle(homes, state, host)
  const view = settled ?? viewOf(homes, manifest)
  const kept = resolve(view.untuned, state.palettes)
  const entries = resolve(view.available, state.palettes)

  retint(homes.dataHome, new Map(entries.map((entry) => [entry.name, paintFor(entry)])))
  freshenConfs(homes.dataHome)
  freshenLooks(homes.dataHome, pinnedLooks(homes.configHome))
  hidePictures(homes.dataHome, settingValue(homes, 'TTHEME_BG') === 'off')
  writeKept(homes.dataHome, kept)
  const ctx = context(homes, entries, state, home, host, view.mode)
  const out = writer(ctx)

  for (const wiring of wirings(state.terminals)) {
    out.changed = false
    wiring.sync(ctx, out)

    if (out.changed && wiring.running?.(host) !== false) {
      changed.add(wiring.id)
    }
  }

  out.written.push(...writeTables(ctx, view.untuned.works, kept, host, out.repainted))

  return out.written
}

function undated(text: string): string {
  return text.slice(text.indexOf('\n'))
}

function writeTables(
  ctx: Ctx,
  works: readonly Work[],
  untuned: readonly PaletteEntry[],
  host: Host,
  repainted: boolean,
): string[] {
  const dir = ttShell(ctx.dataHome)

  const system = modeSetting(ctx) === 'system'
  const offered = settingsFor(ctx.state.terminals, host)

  const tables = shellTables(ctx.entries, works, {
    looks: ctx.looks.map((look) => look.name),
    asked: pinnedLooks(ctx.configHome),
    untuned,
    startup: ctx.startup,
    preset: activePreset(ctx),
    terminals: ctx.state.terminals,
    layer: layer(ctx, host),
    tuned: tunedNames(readTone(ctx.configHome), ctx.entries),
    marketplaces: marketplacesOf(ctx.state.marketplaces).map((source) => nameOf(ctx, source) ?? source),
    mode: {
      worn: ctx.mode,
      system,
      settings: system && !offered.includes('system') ? SETTINGS : offered,
    },
  })

  const files = [
    { file: join(dir, 'palettes.zsh'), content: tables.palettes },
    { file: join(dir, 'start.zsh'), content: tables.start },
  ]

  if (repainted || files.some(({ file, content }) => undated(readText(file)) !== undated(content))) {
    for (const { file } of files) {
      rmSync(`${file}.zwc`, { force: true })
    }

    const written = Date.now()

    for (const { file, content } of files) {
      writeAtomic(
        file,
        content.replace('\n', () => ` ${written}\n`),
      )
    }

    compileZsh(
      files.map(({ file }) => file),
      host,
    )
  }

  return files.map(({ file }) => file)
}

export function refreshPictures(homes: Homes, home = homedir(), host: Host = systemHost(), settled?: View): void {
  const state = readInstalled(homes)
  const pictured = wirings(state.terminals).filter((wiring) => wiring.pictures)

  const looks = pinnedLooks(homes.configHome)

  if (pictured.length === 0 && looks.length === 0) {
    return
  }

  freshenLooks(homes.dataHome, looks)
  const shown = settled ?? viewOf(homes)
  const view = shown.available
  const ctx = context(homes, resolve(view, state.palettes), state, home, host, shown.mode)
  const out = writer(ctx)

  for (const wiring of pictured) {
    wiring.pictures?.(ctx, out)
  }

  writeTables(ctx, view.works, resolve(shown.untuned, state.palettes), host, false)
}

export function refreshesPictures(homes: Homes): boolean {
  return (
    wirings(readInstalled(homes).terminals).some((wiring) => wiring.pictures) ||
    pinnedLooks(homes.configHome).length > 0
  )
}

export function aligns(terminals: readonly Wired[]): boolean {
  return !wirings(terminals).some((wiring) => wiring.bakes)
}

export function wiringPlan(homes: Homes, state: Installed, home = homedir(), host: Host = systemHost()): string[] {
  const moment = { ...now(homes, state, home), host }

  return wirings(state.terminals).flatMap((wiring) => [
    ...(wiring.shelf && wiring.shelf.when?.(moment) !== false
      ? [writeFile(`${tilde(wiring.shelf.dir(moment), home)}/${owned('*')}`, "the palettes' theme files")]
      : []),
    ...wiring.plan(moment),
  ])
}

export function wiringNotes(homes: Homes, state: Installed, home = homedir(), host: Host = systemHost()): string[] {
  const moment = { ...now(homes, state, home), host }

  return wirings(state.terminals).flatMap((wiring) => wiring.notes(moment))
}

export function wiringNext(
  homes: Homes,
  state: Installed,
  pointed: ReadonlyMap<Wired, Pointed>,
  home = homedir(),
  every = false,
): string[] {
  const at = now(homes, state, home)

  return wirings(state.terminals).flatMap((wiring) => {
    const moved = pointed.get(wiring.id) ?? (every ? { restart: false } : undefined)

    if (!moved) {
      return []
    }

    return [
      ...(wiring.reload && moved.changed && !moved.restart ? [restartFor(terminalName(wiring.id), wiring.reload)] : []),
      ...(wiring.next?.(at, moved) ?? []),
    ]
  })
}

export function forget(
  homes: Homes,
  manifest: Manifest,
  terminals: Wired[],
  names: string[],
  home = homedir(),
): string[] {
  const removed: string[] = []
  const gone = available(homes, manifest, false).palettes.filter((p) => names.includes(p.name))

  for (const wiring of wirings(terminals)) {
    const dir = wiring.shelf?.dir({ ...homes, home })

    if (!dir) {
      continue
    }

    for (const entry of gone) {
      for (const { file } of themeFiles(wiring, toTheme(entry))) {
        const path = join(dir, file)

        if (existsSync(path)) {
          rmSync(path, { force: true })
          removed.push(path)
        }
      }
    }
  }

  return removed
}

function moment(homes: Homes, state: Installed, host: Host, home: string): Moment {
  return { ...now(homes, state, home), host }
}

export function withBases(homes: Homes, state: Installed, host: Host, home = homedir()): Installed {
  return wirings(state.terminals).reduce(
    (next, wiring) => wiring.defaults?.base(moment(homes, next, host, home)) ?? next,
    state,
  )
}

export function pointDefaults(
  homes: Homes,
  state: Installed,
  take: boolean,
  host: Host,
  home = homedir(),
): Map<Wired, Pointed> {
  const pointed = new Map<Wired, Pointed>()

  for (const wiring of wirings(state.terminals)) {
    const moved = wiring.defaults?.point(moment(homes, state, host, home), take)

    if (moved) {
      pointed.set(wiring.id, moved)
    }
  }

  return pointed
}

export function planUnwire(
  homes: Homes,
  terminals: readonly Wired[],
  state: Installed | undefined,
  home = homedir(),
): Unwired {
  const at = { ...homes, home }
  const parts = wirings(terminals).map((wiring) => wiring.unwire(at, state))

  return {
    edits: parts.flatMap((part) => part.edits),
    removals: [
      ...wirings(terminals).flatMap((wiring) => (wiring.shelf ? ownedIn(wiring.shelf.dir(at)) : [])),
      ...parts.flatMap((part) => part.removals),
    ],
    touches: parts.flatMap((part) => part.touches),
  }
}

function applyUnwire(plan: Unwired): void {
  for (const { file, content } of plan.edits) {
    restoreUserFile(file, content)
  }

  for (const path of plan.removals) {
    rmSync(path, { recursive: true, force: true })
  }

  const now = new Date()

  for (const file of plan.touches) {
    if (symlinked(file)) {
      relink(file)
    } else if (existsSync(file)) {
      utimesSync(file, now, now)
    }
  }
}

function giveBack(
  homes: Homes,
  state: Installed,
  terminals: readonly Wired[],
  host: Host,
  home = homedir(),
): Map<Wired, Pointed> {
  return pointDefaults(homes, { ...state, terminals: [...terminals], off: true, palettes: [] }, false, host, home)
}

export function release(
  homes: Homes,
  state: Installed,
  terminals: readonly Wired[],
  host: Host,
  home = homedir(),
): string[] {
  const at = moment(homes, state, host, home)

  return wirings(terminals).flatMap((wiring) => wiring.release?.(at) ?? [])
}

function only(state: Installed, terminals: readonly Wired[] | undefined): Installed {
  return terminals ? { ...state, terminals: state.terminals.filter((id) => terminals.includes(id)) } : state
}

export function commit(
  homes: Homes,
  manifest: Manifest,
  before: Installed | undefined,
  after: Installed,
  take: boolean | readonly Wired[] = false,
  host: Host = systemHost(),
  home = homedir(),
): Map<Wired, Pointed> {
  const was = before ? worn(before) : undefined
  const taking = take !== false || (!was && worn(after) !== undefined)
  const taken = Array.isArray(take) ? take : undefined
  const next = taking ? { ...withBases(homes, only(after, taken), host, home), terminals: after.terminals } : after
  const dropped = before ? before.terminals.filter((id) => !next.terminals.includes(id)) : []
  const changed = new Set<Wired>()
  sync(homes, manifest, next, home, host, undefined, changed)
  writeInstalled(homes, next)

  if (before && dropped.length > 0) {
    giveBack(homes, before, dropped, host, home)
    release(homes, before, dropped, host, home)
    applyUnwire(planUnwire(homes, dropped, before, home))
  }

  const pointed =
    taking || was !== worn(next)
      ? pointDefaults(homes, only(next, taken), taking, host, home)
      : new Map<Wired, Pointed>()

  for (const id of changed) {
    pointed.set(id, { restart: false, ...pointed.get(id), changed: true })
  }

  return pointed
}
