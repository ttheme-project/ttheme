import { existsSync, readdirSync, readFileSync, renameSync, statSync } from 'node:fs'
import { join } from 'node:path'
import type { PaletteEntry } from '../core/manifest.ts'
import { isRecord, textAt } from '../core/record.ts'
import { isBuiltin, OFFICIAL_SOURCE, publisherOf, slugOf, stem, tailOf } from '../core/theme.ts'
import { writeAtomic } from './edits.ts'
import type { Installed } from './installed.ts'
import { readLocal, setsDir } from './local.ts'
import { type Homes, ttData } from './paths.ts'
import { DEFAULT_PRESET, pinsPath, presetNames, startupPath } from './presets.ts'
import { installedPath } from './sources.ts'
import { tonePath } from './tone.ts'

const FORMER = 'ttheme'
const TEXTS = /\.(?:conf|json|toml)$/

export type Renames = ReadonlyMap<string, string>

function formerName(name: string): string | undefined {
  if (isBuiltin(name)) {
    return `${FORMER}/${slugOf(name)}`
  }

  return tailOf(name).includes('/') ? `${publisherOf(name)}/${slugOf(name)}` : undefined
}

export function renamesOf(palettes: readonly PaletteEntry[]): Renames {
  const current = new Set(palettes.map((entry) => entry.name))

  const by = Map.groupBy(
    palettes.flatMap((entry) => {
      const was = formerName(entry.name)

      return was && !current.has(was) ? [{ was, now: entry.name }] : []
    }),
    (pair) => pair.was,
  )

  return new Map([...by].flatMap(([was, pairs]) => (pairs.length === 1 && pairs[0] ? [[was, pairs[0].now]] : [])))
}

export function renamesWith(remote: readonly PaletteEntry[], configHome: string): Renames {
  const local = readLocal(configHome, false, rewriter(renamesOf(remote))).entries

  return renamesOf([...remote, ...local])
}

export function renamedState(state: Installed, renames: Renames): Installed {
  const named = (name: string) => renames.get(name) ?? name
  const { updates, marketplaces, startup, ...rest } = state
  const { [FORMER]: _, ...kept } = updates ?? {}

  return {
    ...rest,
    palettes: state.palettes.map(named),
    ...(startup ? { startup: named(startup) } : {}),
    ...(marketplaces
      ? { marketplaces: marketplaces.map((source) => (source === FORMER ? OFFICIAL_SOURCE : source)) }
      : {}),
    ...(updates ? { updates: kept } : {}),
  }
}

export function namesMoved(state: Installed, renames: Renames): boolean {
  return (
    state.palettes.some((name) => renames.has(name)) ||
    (state.startup !== undefined && renames.has(state.startup)) ||
    (state.marketplaces ?? []).includes(FORMER)
  )
}

function escaped(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\/-]/g, '\\$&')
}

function alternation(words: Iterable<string>): string {
  return [...words]
    .sort((a, b) => b.length - a.length)
    .map(escaped)
    .join('|')
}

export function rewriter(renames: Renames): (text: string) => string {
  if (renames.size === 0) {
    return (text) => text
  }

  const stems = new Map([...renames].map(([was, now]) => [stem(was), stem(now)]))
  const names = new RegExp(`(?<![\\w@./-])(${alternation(renames.keys())})(?![\\w/-])`, 'g')
  const files = new RegExp(`(?<![\\w@.-])(${alternation(stems.keys())})(?=[.@]|-[a-z]+_|$)`, 'gm')

  return (text) =>
    text.replace(names, (was: string) => renames.get(was) ?? was).replace(files, (was: string) => stems.get(was) ?? was)
}

function rewrite(path: string, change: (text: string) => string): void {
  if (!existsSync(path)) {
    return
  }

  const text = readFileSync(path, 'utf8')
  const next = change(text)

  if (next !== text) {
    writeAtomic(path, next)
  }
}

function renameIn(dir: string, change: (text: string) => string): void {
  let names: string[]

  try {
    names = readdirSync(dir)
  } catch {
    return
  }

  for (const name of names) {
    const from = join(dir, name)
    const to = join(dir, change(name))
    const at = to !== from && !existsSync(to) ? to : from

    if (at !== from) {
      renameSync(from, at)
    }

    if (statSync(at).isDirectory()) {
      renameIn(at, change)
    } else if (TEXTS.test(at)) {
      rewrite(at, change)
    }
  }
}

function renameStartup(path: string, renames: Renames): void {
  let doc: unknown

  try {
    doc = JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    return
  }

  const startup = textAt(doc, 'startup')
  const to = startup === undefined ? undefined : renames.get(startup)

  if (isRecord(doc) && to !== undefined) {
    writeAtomic(path, `${JSON.stringify({ ...doc, startup: to }, null, 2)}\n`)
  }
}

export function moveNames(homes: Homes, renames: Renames, locals: readonly string[]): void {
  const change = rewriter(renames)

  for (const preset of presetNames(homes.configHome)) {
    rewrite(pinsPath(homes, preset), change)
    renameStartup(
      preset === DEFAULT_PRESET ? installedPath(homes.configHome) : startupPath(homes.configHome, preset),
      renames,
    )
  }

  rewrite(tonePath(homes.configHome), change)
  rewrite(join(ttData(homes.dataHome), 'kept.json'), change)
  renameIn(join(ttData(homes.dataHome), 'backgrounds'), change)

  for (const dir of locals) {
    for (const file of existsSync(setsDir(dir)) ? readdirSync(setsDir(dir)) : []) {
      if (file.endsWith('.toml')) {
        rewrite(join(setsDir(dir), file), change)
      }
    }
  }
}
