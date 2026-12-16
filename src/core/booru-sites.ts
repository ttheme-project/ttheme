import {
  parseCount,
  parseCounts,
  parseDanbooru,
  parseMoebooru,
  parseZerochan,
  parseZerochanCount,
  parseZerochanPage,
} from './booru-parse.ts'
import {
  type Account,
  DANBOORU_ACCOUNT,
  MOEBOORU,
  PAGE,
  type Rating,
  RATINGS,
  setting,
  type Site,
  ZEROCHAN_ACCOUNT,
  ZEROCHAN_FILES,
  ZEROCHAN_SAMPLES,
} from './booru-terms.ts'

const HOSTS = hostMap(setting('TTHEME_FIND_HOSTS'))
const CUTOUTS = cutoutMap(setting('TTHEME_FIND_CUTOUTS'))

interface Spec {
  key: string
  name: string
  origin: string
  cutouts: string[]
  vouched: boolean
  ansi: number
  account?: Account
}

export function cutoutMap(spec: string | undefined): Map<string, string[]> {
  const cutouts = new Map<string, string[]>()

  for (const entry of (spec ?? '').split(/\s+/).filter(Boolean)) {
    const at = entry.indexOf('=')

    if (at > 0) {
      cutouts.set(
        entry.slice(0, at),
        entry
          .slice(at + 1)
          .split(',')
          .filter(Boolean),
      )
    }
  }

  return cutouts
}

export function hostMap(spec: string | undefined): Map<string, string> {
  const hosts = new Map<string, string>()

  for (const entry of (spec ?? '').split(/[\s,]+/).filter(Boolean)) {
    const at = entry.indexOf('=')
    const key = entry.slice(0, at)

    try {
      const url = new URL(entry.slice(at + 1))

      if (key && url.protocol === 'https:') {
        hosts.set(key, url.origin)
      }
    } catch {}
  }

  return hosts
}

export function chosen<T extends string>(
  value: string | undefined,
  all: readonly T[],
  fallback: readonly T[],
  none?: string,
): T[] {
  const words = (value ?? '').split(/\s+/)

  if (none !== undefined && words.includes(none)) {
    return []
  }

  const picked = all.filter((item) => words.includes(item))

  return picked.length > 0 ? picked : [...fallback]
}

function tiers(safe: string[], questionable: string[], explicit: string[]): Record<Rating, Set<string>> {
  return { safe: new Set(safe), questionable: new Set(questionable), explicit: new Set(explicit) }
}

function based(spec: Spec): Spec & { moved: boolean } {
  const origin = HOSTS.get(spec.key)
  const cutouts = CUTOUTS.get(spec.key)

  return {
    ...spec,
    origin: origin ?? spec.origin,
    moved: origin !== undefined && origin !== spec.origin,
    cutouts: cutouts ?? spec.cutouts,
    vouched: spec.vouched && cutouts === undefined,
  }
}

function anyOf(tags: string[]): string {
  return tags.length < 2 ? tags.join('') : tags.map((tag) => `~${tag}`).join(' ')
}

function sized(size: number): string[] {
  return size > 0 ? [`width:>=${size}`, `height:>=${size}`] : []
}

function moebooru(raw: Spec): Site {
  const spec = based(raw)
  const params = (rest: Record<string, string>) => new URLSearchParams({ api_version: '2', include_tags: '1', ...rest })

  return {
    ...spec,
    scored: true,
    narrow: ({ score, size }) => [...(score > 0 ? [`score:>=${score}`] : []), ...sized(size)],
    cutouts: anyOf(spec.cutouts),
    ratings: tiers([MOEBOORU.safe], [MOEBOORU.questionable], [MOEBOORU.explicit]),
    rate: (levels) => {
      const [only] = levels

      if (levels.length === 1 && only) {
        return `rating:${MOEBOORU[only]}`
      }

      const missing = RATINGS.filter((level) => !levels.includes(level))
      const [left] = missing

      return missing.length === 1 && left ? `-rating:${MOEBOORU[left]}` : ''
    },
    best: 'order:score',
    tagBudget: Number.POSITIVE_INFINITY,
    ors: true,
    postsUrl: (tags, page) =>
      `${spec.origin}/post.json?${params({ limit: String(PAGE), page: String(page + 1), tags })}`,
    countUrl: (tags) => `${spec.origin}/post.xml?${new URLSearchParams({ limit: '1', tags })}`,
    postUrl: (id) => `${spec.origin}/post.json?${params({ tags: `id:${id}` })}`,
    pageUrl: (id) => `${spec.origin}/post/show/${id}`,
    parse: parseMoebooru,
    count: parseCount,
    uploadedBy: (owner) => `user:${owner}`,
  }
}

function danbooru(raw: Spec): Site {
  const spec = based(raw)
  const ratings = tiers(['g'], ['s', 'q'], ['e'])

  return {
    ...spec,
    scored: true,
    narrow: ({ score, size, png }) => [
      ...(score > 0 ? [`score:>=${score}`] : []),
      ...sized(size),
      ...(png ? ['filetype:png'] : []),
    ],
    cutouts: anyOf(spec.cutouts),
    ratings,
    rate: (levels) =>
      levels.length === RATINGS.length ? '' : `rating:${levels.flatMap((level) => [...ratings[level]]).join(',')}`,
    best: 'order:score',
    tagBudget: 2,
    ors: true,
    postsUrl: (tags, page) =>
      `${spec.origin}/posts.json?${new URLSearchParams({ limit: String(PAGE), page: String(page + 1), tags })}`,
    countUrl: (tags) => `${spec.origin}/counts/posts.json?${new URLSearchParams({ tags })}`,
    postUrl: (id) => `${spec.origin}/posts.json?${new URLSearchParams({ limit: '1', tags: `id:${id}` })}`,
    pageUrl: (id) => `${spec.origin}/posts/${id}`,
    parse: parseDanbooru,
    count: parseCounts,
    uploadedBy: (owner) => `user:${owner}`,
  }
}

function zerochanPath(tags: string): string {
  return tags
    .split(/\s+/)
    .filter((tag) => tag && !/^(?:order|dimension):/.test(tag))
    .map((tag) => tag.split('_').map(encodeURIComponent).join('+'))
    .join(',')
}

function zerochanParams(tags: string) {
  const words = tags.split(/\s+/)
  const dimension = words.find((tag) => tag.startsWith('dimension:'))?.slice('dimension:'.length)

  return { s: words.includes('order:fav') ? 'fav' : 'id', ...(dimension ? { d: dimension } : {}) }
}

function zerochan(raw: Spec): Site {
  const spec = based(raw)

  return {
    ...spec,
    scored: false,
    narrow: ({ size }) => (size >= 1800 ? ['dimension:huge'] : size > 0 ? ['dimension:large'] : []),
    cutouts: spec.cutouts[0] ?? '',
    ratings: tiers(['g'], ['q'], ['e']),
    rate: () => '',
    best: 'order:fav',
    tagBudget: 3,
    ors: false,
    missing: 404,
    postsUrl: (tags, page) =>
      `${spec.origin}/${zerochanPath(tags)}?${new URLSearchParams({
        json: '',
        l: String(PAGE),
        p: String(page + 1),
        ...zerochanParams(tags),
      })}`,
    countUrl: (tags) => `${spec.origin}/${zerochanPath(tags)}?${new URLSearchParams({ xml: '', l: '1' })}`,
    postUrl: (id) => `${spec.origin}/${id}?json=`,
    pageUrl: (id) => `${spec.origin}/${id}`,
    parse: parseZerochan,
    count: parseZerochanCount,
    credits: parseZerochanPage,
    counts: (tags) => zerochanPath(tags).split(',').length === 1 && !('d' in zerochanParams(tags)),
    guesses: (post) =>
      (post.tags.includes('transparent_background') ? ['png', 'jpg'] : ['jpg', 'png']).map((ext) =>
        post.preview.replace(ZEROCHAN_SAMPLES, ZEROCHAN_FILES).replace(/\.600\.(\d+)\.jpg$/, `.full.$1.${ext}`),
      ),
  }
}

export function siteNamed(host: string): Site | undefined {
  const domain = originHost(`https://${host}`)

  return SITES.find((site) => originHost(site.origin) === domain)
}

export const SITES: Site[] = [
  danbooru({
    key: 'danbooru',
    name: 'danbooru',
    origin: 'https://shima.donmai.us',
    cutouts: ['transparent_background'],
    vouched: false,
    ansi: 2,
    account: DANBOORU_ACCOUNT,
  }),
  moebooru({
    key: 'konachan',
    name: 'konachan',
    origin: 'https://konachan.net',
    cutouts: ['transparent', 'vector'],
    vouched: false,
    ansi: 6,
  }),
  moebooru({
    key: 'yande',
    name: 'yande.re',
    origin: 'https://yande.re',
    cutouts: ['transparent_png'],
    vouched: true,
    ansi: 5,
  }),
  zerochan({
    key: 'zerochan',
    name: 'zerochan',
    origin: 'https://www.zerochan.net',
    cutouts: ['transparent_background'],
    vouched: false,
    ansi: 3,
    account: ZEROCHAN_ACCOUNT,
  }),
]

export function originHost(source: string): string {
  let host: string

  try {
    host = new URL(source).hostname
  } catch {
    return ''
  }

  return host.split('.').slice(-2).join('.')
}
