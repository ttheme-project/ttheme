import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { isRecord } from '../core/record.ts'
import { untar } from '../core/tarball.ts'
import { bodyWithin, reach } from './available.ts'
import { writeAtomic } from './edits.ts'
import { type CacheHome, ttCache } from './paths.ts'

// The upstream's weekly release packs its ghostty/ folder into one archive, so
// every scheme comes in one request.
const ARCHIVE_URL = 'https://github.com/mbadolato/iTerm2-Color-Schemes/releases/latest/download/ghostty-themes.tgz'
const ARCHIVE_MOST = 8 * 1024 * 1024
const FILE_NAME = /^[^./\\\p{Cc}\p{Bidi_Control}][^/\\\p{Cc}\p{Bidi_Control}]*$/u

export function schemesPath(cacheHome: CacheHome): string {
  return join(ttCache(cacheHome), 'schemes.json')
}

export function hasCorpus(cacheHome: CacheHome): boolean {
  return existsSync(schemesPath(cacheHome))
}

export function readCorpus(cacheHome: CacheHome): unknown {
  try {
    return JSON.parse(readFileSync(schemesPath(cacheHome), 'utf8'))
  } catch {
    return undefined
  }
}

export function corpusOf(doc: unknown): [string, string][] | undefined {
  const held = isRecord(doc) ? doc.schemes : undefined

  if (typeof held !== 'object' || held === null) {
    return undefined
  }

  return Object.entries(held)
    .flatMap(([name, text]): [string, string][] =>
      FILE_NAME.test(name) && typeof text === 'string' ? [[name, text]] : [],
    )
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
}

export async function fetchCorpus(cacheHome: CacheHome): Promise<[string, string][]> {
  const response = await reach(ARCHIVE_URL)
  const bytes = await bodyWithin(response, ARCHIVE_MOST, 'the base schemes are more than 8 MB')
  const text = new TextDecoder()

  const schemes = [...untar(bytes)]
    .flatMap(([name, data]): [string, string][] => (FILE_NAME.test(name) ? [[name, text.decode(data)]] : []))
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))

  if (schemes.length > 0) {
    writeAtomic(schemesPath(cacheHome), `${JSON.stringify({ schemes: Object.fromEntries(schemes) })}\n`)
  }

  return schemes
}
