import { existsSync, readdirSync, readFileSync, renameSync, statSync } from 'node:fs'
import { join } from 'node:path'
import type { PaletteEntry } from '../core/manifest.ts'
import { OFFICIAL_SOURCE, slugOf, stem } from '../core/theme.ts'
import { writeAtomic } from './edits.ts'
import type { Installed } from './installed.ts'
import { type Homes, ttData } from './paths.ts'
import { tonePath } from './tone.ts'

const FORMER = 'ttheme'
const TEXTS = /\.(?:conf|json)$/

export type Renames = ReadonlyMap<string, string>

export function officialRenames(official: readonly PaletteEntry[]): Renames {
  return new Map(official.map((entry) => [`${FORMER}/${slugOf(entry.name)}`, entry.name]))
}

function alternation(slugs: Iterable<string>): string {
  return [...slugs]
    .sort((a, b) => b.length - a.length)
    .map((slug) => slug.replaceAll('-', '\\-'))
    .join('|')
}

function rewriter(renames: Renames): (text: string) => string {
  const bySlug = new Map([...renames].map(([was, now]) => [slugOf(was), now]))

  if (bySlug.size === 0) {
    return (text) => text
  }

  const slugs = alternation(bySlug.keys())
  const names = new RegExp(`(?<![\\w@./-])${FORMER}/(${slugs})(?![\\w-])`, 'g')
  const stems = new RegExp(`(?<![\\w@.-])${FORMER}--(${slugs})(?![a-z0-9])`, 'g')
  const now = (slug: string) => bySlug.get(slug) ?? slug

  return (text) =>
    text.replace(names, (_, slug: string) => now(slug)).replace(stems, (_, slug: string) => stem(now(slug)))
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

export function renameOfficial(homes: Homes, renames: Renames): void {
  const change = rewriter(renames)
  rewrite(join(homes.configHome, 'ttheme', 'pins'), change)
  rewrite(tonePath(homes.configHome), change)
  rewrite(join(ttData(homes.dataHome), 'kept.json'), change)
  renameIn(join(ttData(homes.dataHome), 'backgrounds'), change)
}
