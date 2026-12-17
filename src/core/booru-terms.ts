import pkg from '../../package.json' with { type: 'json' }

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

export const ZEROCHAN_FILES = 'https://static.zerochan.net'
export const ZEROCHAN_SAMPLES = 'https://s1.zerochan.net'
export const AGENT = `kecan0406/ttheme/${pkg.version} (+${pkg.homepage})`

export function setting(key: string): string | undefined {
  return typeof process === 'undefined' ? undefined : process.env[key]
}

export interface Account {
  setting: string
  label: string
  about: string
  needed: boolean
  wants: string
  field: string
  ask: string
  unread: string
  profile(origin: string): string
  read(raw: string | undefined): string
  sign(agent: string, value: string): string
}

export const DANBOORU_ACCOUNT: Account = {
  setting: 'TTHEME_FIND_DANBOORU_USER',
  label: 'Danbooru id',
  about: 'Your danbooru user number or profile link (danbooru needs it)',
  needed: true,
  wants: 'your user id',
  field: 'User id',
  unread: 'Not a user number or a profile link',
  ask: 'Paste your user number or your profile’s address.',
  profile: (origin) => `${origin}/profile`,
  read: (raw) => {
    const typed = (raw ?? '').trim()
    const id = /^\d+$/.test(typed) ? typed : /\/users\/(\d+)(?:[/?#.]|$)/.exec(typed)?.[1]

    return id && Number(id) > 0 ? String(Number(id)) : ''
  },
  sign: (agent, value) => `${agent}; user #${value}`,
}

export const ZEROCHAN_ACCOUNT: Account = {
  setting: 'TTHEME_FIND_ZEROCHAN_USER',
  label: 'Zerochan name',
  about: 'Your zerochan username, which zerochan asks every request to carry',
  needed: false,
  wants: 'your username',
  field: 'Username',
  unread: 'Not a username zerochan takes',
  ask: 'zerochan asks every request to carry your username. Log in and type the name you log in with.',
  profile: (origin) => `${origin}/login`,
  read: (raw) => {
    const typed = (raw ?? '').trim()

    return /^[\x21-\x7e](?:[\x20-\x7e]{0,62}[\x21-\x7e])?$/.test(typed) ? typed : ''
  },
  sign: (agent, value) => `${agent} - ${value}`,
}

export function accountOf(site: Site): string {
  return site.account ? site.account.read(setting(site.account.setting)) : ''
}

export function unsigned(site: Site): boolean {
  return site.account?.needed === true && !accountOf(site)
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
  missing?: number
  ratings: Record<Rating, Set<string>>
  rate(levels: readonly Rating[]): string
  narrow(filters: Narrow): string[]
  postsUrl(tags: string, page: number): string
  countUrl(tags: string): string
  postUrl(id: number): string
  pageUrl(id: number): string
  parse(text: string): Post[]
  count(text: string): number
  guesses?(post: Post): string[]
  counts?(tags: string): boolean
  uploadedBy?(owner: string): string
  credits?(page: string): Credit
}
