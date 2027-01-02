import { createHash } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { Keys } from '@kecan0406/aninames/pictures'
import { type Contributor, contributorsIn } from '../src/cli/github.ts'
import { repoFacts, showcase } from '../src/cli/showcase.ts'
import { messageOf } from '../src/core/caught.ts'
import { listAt } from '../src/core/record.ts'
import { Missing, reach } from '../src/store/available.ts'
import type { Shown } from '../src/store/marketplace-index.ts'
import { type Collected, DATA_URL, dataOf, parseData, type Part, type SiteData } from './data'
import type { Art } from './lib/art'
import {
  BangumiPictures,
  castWorks,
  fetchArt,
  fetchCasts,
  fetchLineages,
  fetchPeople,
  fetchPlaces,
  type FoundArt,
  keepIndexIn,
  type Recorded,
  worksShown,
} from './lib/art-source'
import { entries } from './lib/builtin'
import { REPO } from './lib/gallery'
import { releasedSkill } from './skill-source'

const AUTHORITY_URL = 'https://names.ttheme.dev/authority.json'

const CACHE = join(import.meta.dirname, '..', 'node_modules', '.cache')

const KEPT_INDEX = join(CACHE, 'aninames')

const KEPT_PICTURES = join(CACHE, 'bangumi-pictures.json')

const SILENT_DAYS = 7

const DAY_MS = 24 * 60 * 60 * 1000

const MONDAY = 1

const UNLISTED = new Set(['kecan0406', 'claude', 'ampagent'])

type Found<P extends Part> = () => Promise<Collected[P]>

export interface Sources {
  marketplaces: (last: readonly Shown[]) => Promise<Shown[]>
  works: Found<'works'>
  repo: Found<'repo'>
  contributors: Found<'contributors'>
  skill: Found<'skill'>
  art: (works: readonly Recorded[], last: Art) => Promise<FoundArt>
  casts: (works: readonly Recorded[]) => Promise<Collected['casts']>
  people: (works: readonly Recorded[]) => Promise<Collected['people']>
  places: (works: readonly Recorded[]) => Promise<Collected['places']>
  lineages: (works: readonly Recorded[]) => Promise<Collected['lineages']>
}

export async function collected(
  sources: Sources,
  subjects: readonly string[],
  last: SiteData | undefined,
  today: string,
  say: (message: string) => void,
): Promise<SiteData> {
  const silent: SiteData['silent'] = {}

  const missed = (part: Part, why: string) => {
    silent[part] = last?.silent[part] ?? today
    say(`${part}: ${why}`)
  }

  const held = async <P extends Part>(part: P, load: Found<P>): Promise<Collected[P]> => {
    try {
      return await load()
    } catch (error) {
      if (!last) throw new Error(`the ${part} did not load — ${messageOf(error)}`, { cause: error })
      missed(part, `kept as they were, ${messageOf(error)}`)

      return last[part]
    }
  }

  const marketplaces = await held('marketplaces', () => sources.marketplaces(last?.marketplaces ?? []))
  const recorded = await held('works', sources.works)

  const works = worksShown(recorded, marketplaces, subjects)

  const [repo, contributors, skill, art, casts, people, places, lineages] = await Promise.all([
    held('repo', sources.repo),
    held('contributors', sources.contributors),
    held('skill', sources.skill),
    sources.art(works, last?.art ?? {}),
    held('casts', () => sources.casts(works)),
    held('people', () => sources.people(works)),
    held('places', () => sources.places(works)),
    held('lineages', () => sources.lineages(works)),
  ])

  if (art.unsettled.length > 0) missed('art', `no full answer for ${art.unsettled.join(', ')}`)

  return dataOf(
    { marketplaces, works: recorded, repo, contributors, skill, art: art.art, casts, people, places, lineages },
    silent,
  )
}

export function differs(data: SiteData, last: SiteData | undefined): boolean {
  return JSON.stringify({ ...data, silent: {} }) !== JSON.stringify({ ...last, silent: {} })
}

export function longSilent({ silent }: SiteData, now: number): string[] {
  return Object.entries(silent).flatMap(([part, since]) =>
    now - Date.parse(since) >= SILENT_DAYS * DAY_MS ? [`${part} since ${since}`] : [],
  )
}

async function published(): Promise<{ text: string; data: SiteData } | undefined> {
  try {
    const text = await (await reach(DATA_URL, 15_000)).text()
    const data = parseData(text)

    return data && { text, data }
  } catch (error) {
    if (error instanceof Missing) return undefined
    throw error
  }
}

function keysIn(env: NodeJS.ProcessEnv): Required<Keys> {
  const key = (name: string) => {
    const value = env[name]

    if (!value) throw new Error(`${name} is not set`)

    return value
  }

  return {
    tmdb: key('TMDB_TOKEN'),
    twitch: { id: key('TWITCH_CLIENT_ID'), secret: key('TWITCH_CLIENT_SECRET') },
    bangumi: key('BANGUMI_TOKEN'),
  }
}

async function authority(): Promise<unknown[]> {
  const works = listAt(await (await reach(AUTHORITY_URL, 15_000)).json(), 'works')

  if (works.length === 0) throw new Error(`${AUTHORITY_URL} lists no work`)

  return works
}

async function contributorsOf(token: string | undefined): Promise<Collected['contributors']> {
  const listed: Contributor[] = []

  const headers = {
    accept: 'application/vnd.github+json',
    ...(token ? { authorization: `Bearer ${token}` } : undefined),
  }

  for (let page = 1; page <= 10; page++) {
    const url = `https://api.github.com/repos/${REPO}/contributors?per_page=100&page=${page}`
    const response = await reach(url, undefined, undefined, headers)

    if (response.status === 204) break
    const batch = contributorsIn(await response.json())
    listed.push(...batch)

    if (batch.length < 100) break
  }

  return listed.flatMap(({ login, id, type }) =>
    type === 'User' && !UNLISTED.has(login.toLowerCase()) ? [{ login, id }] : [],
  )
}

async function artOf(works: readonly Recorded[], keys: Keys, last: Art): Promise<FoundArt> {
  const pictures = new BangumiPictures(
    existsSync(KEPT_PICTURES) ? JSON.parse(readFileSync(KEPT_PICTURES, 'utf8')) : undefined,
  )

  const found = await fetchArt(works, keys, last, pictures)
  mkdirSync(dirname(KEPT_PICTURES), { recursive: true })
  writeFileSync(KEPT_PICTURES, JSON.stringify(pictures.kept()))

  return found
}

function sourcesOf(env: NodeJS.ProcessEnv): Sources {
  const keys = keysIn(env)
  const token = env.GITHUB_TOKEN

  return {
    marketplaces: (last) => showcase(token, last),
    works: authority,
    repo: () => repoFacts(REPO, token),
    contributors: () => contributorsOf(token),
    skill: releasedSkill,
    art: (works, last) => artOf(works, keys, last),
    casts: (works) => fetchCasts(castWorks(works)),
    people: fetchPeople,
    places: fetchPlaces,
    lineages: fetchLineages,
  }
}

interface Asked {
  all: number
  refused: number
}

function refuses(status: number): boolean {
  return status >= 400 && status !== 404
}

function hostsAsked(): ReadonlyMap<string, Asked> {
  const hosts = new Map<string, Asked>()
  const ask = globalThis.fetch

  const counted = async (...request: Parameters<typeof fetch>) => {
    const [input] = request
    const { host } = new URL(input instanceof Request ? input.url : input)
    const asked = hosts.get(host) ?? { all: 0, refused: 0 }
    hosts.set(host, asked)
    asked.all += 1

    try {
      const response = await ask(...request)
      asked.refused += Number(refuses(response.status))

      return response
    } catch (error) {
      asked.refused += 1
      throw error
    }
  }

  globalThis.fetch = Object.assign(counted, { preconnect: ask.preconnect })

  return hosts
}

if (import.meta.main) {
  const out = process.argv[2] ?? 'pages'
  const say = (message: string) => process.stderr.write(`site data: ${message}\n`)
  const last = await published()
  const now = new Date()
  const troubles: string[] = []
  let text = last?.text
  let collecting = process.env.SITE_DATA === 'collect' || !last
  let due = false

  if (collecting) {
    const hosts = hostsAsked()

    try {
      keepIndexIn(KEPT_INDEX)
      const subjects = entries.flatMap(({ subject }) => subject ?? [])
      const data = await collected(sourcesOf(process.env), subjects, last?.data, now.toISOString().slice(0, 10), say)
      text = `${JSON.stringify(data)}\n`
      due = differs(data, last?.data) || now.getUTCDay() === MONDAY
      troubles.push(...longSilent(data, now.getTime()))
    } catch (error) {
      collecting = false
      troubles.push(messageOf(error))
      say(`${last ? 'the published copy stays' : 'there is none to publish'}, ${messageOf(error)}`)
    }

    for (const [host, { all, refused }] of hosts) {
      if (refused > 0) say(`${host} did not answer ${refused} of ${all} requests`)
    }
  }

  if (text !== undefined) {
    mkdirSync(out, { recursive: true })
    writeFileSync(join(out, 'site.json'), text)
  }

  if (process.env.GITHUB_OUTPUT) {
    const outputs = {
      collected: collecting,
      due,
      digest: createHash('sha256')
        .update(text ?? '')
        .digest('hex'),
      trouble: troubles.join(', ').replace(/\s+/g, ' '),
    }

    for (const [name, value] of Object.entries(outputs)) appendFileSync(process.env.GITHUB_OUTPUT, `${name}=${value}\n`)
  }

  process.exit(0)
}
