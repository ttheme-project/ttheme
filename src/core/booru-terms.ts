import pkg from '../../package.json' with { type: 'json' }
import { isRecord } from './record.ts'
import { REPOSITORY } from './version.ts'

export const PAGE = 100
export const MAX_PIXELS = 25_000_000

export type Rating = 'safe' | 'questionable' | 'explicit'

export type Block = 'nudity' | 'underwear'

export type Kind = 'comic' | 'monochrome' | 'sketch' | 'chibi'

export const RATINGS: Rating[] = ['safe', 'questionable', 'explicit']
export const BLOCKS: Block[] = ['nudity', 'underwear']
export const KINDS: Kind[] = ['comic', 'monochrome', 'sketch', 'chibi']
export const SCORES = ['off', '5', '10', '25', '50', '100']
export const SIZES = ['off', '720', '1080', '1440', '1800', '2560']

export const EXPOSED: Record<Block, Set<string>> = {
  nudity: new Set(['nude', 'naked', 'topless', 'bottomless', 'nipples', 'naked_towel', 'undressing']),
  underwear: new Set(['underwear', 'panties', 'pantsu', 'bra', 'lingerie', 'pantyshot']),
}

export const KIND_TAGS: Record<Kind, Set<string>> = {
  comic: new Set(['comic', '4koma']),
  monochrome: new Set(['monochrome', 'greyscale']),
  sketch: new Set(['sketch', 'lineart', 'line_art']),
  chibi: new Set(['chibi']),
}

export const FREE = /^(?:rating|score|width|height|filetype|dimension):/
export const MOEBOORU: Record<Rating, string> = { safe: 's', questionable: 'q', explicit: 'e' }

export const AGENT = `kecan0406/ttheme/${pkg.version} (+${REPOSITORY}#readme)`

export function setting(key: string): string | undefined {
  return typeof process === 'undefined' ? undefined : process.env[key]
}

export const OFF = 'off'

export type Wanted = { id: string } | { name: string }

export interface Who {
  id: string
  name: string
  joined: string
}

export interface Account {
  setting: string
  label: string
  about: string
  wants: string
  field: string
  ask: string
  unread: string
  notId: string
  profile(origin: string): string
  notice(origin: string): string
  read(raw: string | undefined): string
  want(typed: string): Wanted | undefined
  whoUrl(origin: string, wanted: Wanted): string
  who(text: string): Who | undefined
  sign(agent: string, value: string): string
}

function userId(typed: string): string | undefined {
  const id = /^\d+$/.test(typed) ? typed : /\/users\/(\d+)(?:[/?#.]|$)/.exec(typed)?.[1]

  return id && Number(id) > 0 ? String(Number(id)) : undefined
}

function whoOf(raw: unknown): Who | undefined {
  const user: unknown = Array.isArray(raw) ? raw[0] : raw

  if (!isRecord(user) || typeof user.id !== 'number' || typeof user.name !== 'string') {
    return undefined
  }

  return {
    id: String(user.id),
    name: user.name,
    joined: typeof user.created_at === 'string' ? user.created_at.slice(0, 4) : '',
  }
}

export const DANBOORU_ACCOUNT: Account = {
  setting: 'TTHEME_FIND_DANBOORU_USER',
  label: 'Danbooru ID',
  about: 'Your danbooru user number, which danbooru needs, or off to leave danbooru out',
  wants: 'your user id',
  field: 'Account',
  unread: 'Not a username, a number or a profile link',
  notId: 'Not a user number, a profile link or off',
  ask: 'danbooru asks each request to carry your user id. Type your username, number or profile.',
  profile: (origin) => `${origin}/profile`,
  notice: (origin) => `${origin}/forum_topics/37341`,
  read: (raw) => {
    const typed = (raw ?? '').trim()

    return typed === OFF ? OFF : (userId(typed) ?? '')
  },
  want: (raw) => {
    const typed = raw.trim()
    const id = userId(typed)
    const name = typed.replace(/\s+/g, '_')

    return id ? { id } : /^[^/?#&]{2,100}$/u.test(name) ? { name } : undefined
  },
  whoUrl: (origin, wanted) => {
    const only = 'id,name,created_at'

    return 'id' in wanted
      ? `${origin}/users/${wanted.id}.json?${new URLSearchParams({ only })}`
      : `${origin}/users.json?${new URLSearchParams({ 'search[name]': wanted.name, only, limit: '1' })}`
  },
  who: (text) => whoOf(JSON.parse(text)),
  sign: (agent, value) => `${agent}; user #${value}`,
}

export function accountOf(site: Site): string {
  const value = site.account ? site.account.read(setting(site.account.setting)) : ''

  return value === OFF ? '' : value
}

export function unsigned(site: Site): boolean {
  return site.account !== undefined && !accountOf(site)
}

export function undecided(site: Site): boolean {
  return site.account !== undefined && !site.account.read(setting(site.account.setting))
}

export function wantedAccount(error: unknown): string | undefined {
  const account = error instanceof Error && 'account' in error ? error.account : undefined

  return typeof account === 'string' ? account : undefined
}

export function agentFor(site: Site): string {
  const value = accountOf(site)

  return site.account && value ? site.account.sign(AGENT, value) : AGENT
}

export interface Rendition {
  file: string
  width: number
  height: number
  ext: string
}

export interface Named {
  artist: string[]
  character: string[]
  copyright: string[]
}

export const ROLES = ['artist', 'character', 'copyright'] as const

export interface Credit {
  named: Named
  source: string
  owner: string
  posted?: string
}

export interface Post extends Rendition {
  id: number
  preview: string
  owner: string
  score: number
  rating: string
  md5: string
  source: string
  tags: string[]
  named: Named
  posted?: string
  solo: boolean | undefined
  family: number
  smaller: Rendition[]
  mirror?: { file: string; preview: string }
}

export interface Narrow {
  score: number
  size: number
  png: boolean
}

export interface Site {
  key: string
  name: string
  origin: string
  moved: boolean
  cutouts: string
  best: string
  tagBudget: number
  ors: boolean
  vouched: boolean
  scored: boolean
  ansi: number
  account?: Account
  ratings: Record<Rating, Set<string>>
  rate(levels: readonly Rating[]): string
  narrow(filters: Narrow): string[]
  postsUrl(tags: string, page: number): string
  countUrl(tags: string): string
  postUrl(id: number): string
  pageUrl(id: number): string
  parse(text: string): Post[]
  count(text: string): number
  uploadedBy?(owner: string): string
}
