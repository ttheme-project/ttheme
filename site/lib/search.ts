import type { KeyArt } from '@/lib/art'
import { paint, type Shade, type Theme } from '@/lib/themes'
import { marksOf } from '../../src/core/mark.ts'
import { searchKey } from '../../src/core/text.ts'

export const SEARCH_PATH = '/search.json'

export const LOOK_SLOTS = [
  '--bg',
  '--fg',
  '--cu',
  '--se',
  '--a1',
  '--a2',
  '--a3',
  '--a4',
  '--a5',
  '--a6',
  '--a8',
  '--mark0',
  '--mark1',
  '--mark2',
] as const

const LOOK_PICKS: ((shade: Shade) => string)[] = [
  (shade) => shade.background,
  (shade) => shade.foreground,
  (shade) => shade.cursor,
  (shade) => shade.selectionBackground,
  ...[1, 2, 3, 4, 5, 6, 8].map((at) => (shade: Shade) => shade.ansi[at] ?? shade.foreground),
  ...[0, 1, 2].map(
    (at) => (shade: Shade) =>
      marksOf(shade.background, shade.foreground, shade.cursor, shade.selectionBackground)[at] ?? shade.foreground,
  ),
]

const MARK_LOOK = ['--bg', '--mark0', '--mark1', '--mark2'] as const

export interface SearchPalette {
  name: string
  slug: string
  native: string[]
  face: string | null
  look: string[]
}

export interface SearchWork {
  id: string
  name: string
  native: string | null
  lang: string | null
  path: string
  art: KeyArt | null
  frame: string | null
  facets: string
  search: string
  palettes: SearchPalette[]
}

export interface SearchMarket {
  id: string
  about: string
  text: string
}

export interface SearchIndex {
  works: SearchWork[]
  markets: SearchMarket[]
}

export interface Hit {
  work: SearchWork
  palettes: SearchPalette[]
}

const EXACT = 0

const WORD = 1

const START = 2

const WITHIN = 3

const NAMED = 4

const NONE = 5

const BREAK = /[\s\p{P}\p{S}]+/u

const FULL_NAME = /^\S+@\S+\//

export function lookOf(theme: Theme): string[] {
  return LOOK_PICKS.map((pick) => paint(theme, pick))
}

export function lookStyle(look: readonly string[]): string {
  return LOOK_SLOTS.flatMap((slot, at) => (look[at] ? [`${slot}:${look[at]}`] : [])).join(';')
}

export function lookMark(look: readonly string[]): string[] {
  return MARK_LOOK.map((slot) => look[LOOK_SLOTS.indexOf(slot)] ?? '')
}

export function said(search: string, names: readonly string[], query: string): boolean {
  return search.includes(query) || names.includes(query)
}

function rankIn(text: string, asked: string, key: string): number {
  const words = text.split(BREAK).map(searchKey).filter(Boolean)
  const tails = words.map((_, at) => words.slice(at))

  if (words.join('') === key) return EXACT

  if (tails.some((tail) => tail.some((_, to) => tail.slice(0, to + 1).join('') === key))) return WORD

  if (tails.some((tail) => tail.join('').startsWith(key))) return START

  return words.some((word) => word.includes(key)) || text.toLowerCase().includes(asked) ? WITHIN : NONE
}

export function searchWorks(works: readonly SearchWork[], query: string, named: readonly string[] = []): Hit[] {
  const asked = query.trim().toLowerCase().replace(FULL_NAME, '')
  const key = searchKey(asked)

  if (!key) return []
  const bestIn = (texts: readonly string[]) => Math.min(NONE, ...texts.map((text) => rankIn(text, asked, key)))

  return works
    .flatMap((work, at) => {
      const title = bestIn(work.search.split('\n'))

      const ranked = work.palettes
        .map((palette) => ({ palette, rank: bestIn([palette.slug, ...palette.native]) }))
        .toSorted((a, b) => a.rank - b.rank)

      const cast = ranked[0]?.rank ?? NONE
      const best = Math.min(title, cast, named.includes(work.id) ? NAMED : NONE)

      if (best === NONE) return []
      const kept = title <= cast ? ranked : ranked.filter(({ rank }) => rank < NONE)
      const hit: Hit = { work, palettes: kept.map(({ palette }) => palette) }

      return [{ hit, best, title, at }]
    })
    .sort((a, b) => a.best - b.best || a.title - b.title || a.at - b.at)
    .map(({ hit }) => hit)
}

export function spotOf(text: string, query: string): [from: number, to: number] | null {
  const letters = [...query.trim().replace(FULL_NAME, '').normalize('NFKC')].filter((letter) => !BREAK.test(letter))

  if (letters.length === 0) return null
  const inside = letters.join('[\\s\\p{P}\\p{S}]*')

  const found = new RegExp(`(?<![\\p{L}\\p{N}])${inside}`, 'iu').exec(text) ?? new RegExp(inside, 'iu').exec(text)

  return found ? [found.index, found.index + found[0].length] : null
}

export function marketsFor(markets: readonly SearchMarket[], query: string): SearchMarket[] {
  const asked = query.trim().toLowerCase()

  return asked.length > 1 ? markets.filter((market) => market.text.includes(asked)) : []
}
