import { absolute, extension, records, type Suggestion, textOf, words } from './booru-parse.ts'
import { chosen, siteNamed, SITES } from './booru-sites.ts'
import {
  type Block,
  BLOCKS,
  type Credit,
  EXPOSED,
  FREE,
  type Kind,
  KIND_TAGS,
  KINDS,
  MAX_PIXELS,
  type Named,
  type Narrow,
  PAGE,
  type Post,
  type Rating,
  RATINGS,
  type Rendition,
  ROLES,
  type Site,
} from './booru-terms.ts'
import { need } from './need.ts'
import { isRecord } from './record.ts'

export function ratingSet(value: string | undefined): Rating[] {
  return chosen(value, RATINGS, ['safe'])
}

export function blockSet(value: string | undefined): Block[] {
  return chosen(value, BLOCKS, BLOCKS, 'none')
}

export function kindSet(value: string | undefined): Kind[] {
  return chosen(value, KINDS, [], 'none')
}

export function siteSet(value: string | undefined): string[] {
  const names = SITES.map((site) => site.name)

  return chosen(value, names, names)
}

export function narrowOf(score: string | undefined, size: string | undefined, png: string | undefined): Narrow {
  return { score: Number(score) || 0, size: Number(size) || 0, png: png === 'on' }
}

export function tagList(value: string | undefined): string[] {
  return [
    ...new Set(
      (value ?? '')
        .toLowerCase()
        .split(/[\s,]+/)
        .map((tag) => tag.replace(/^-+/, ''))
        .filter(Boolean),
    ),
  ]
}

export function tagsOf(query: string): number {
  return query.split(/\s+/).filter((tag) => tag && !FREE.test(tag)).length
}

export function postRef(text: string, fallback: Site): { site: Site; id: number } | undefined {
  const query = text.trim()

  if (/^\d+$/.test(query)) {
    return { site: fallback, id: Number(query) }
  }

  const named = /^([\w.]+):(\d+)$/.exec(query)

  if (named) {
    const site = SITES.find((s) => s.key === named[1] || s.name === named[1])

    return site && { site, id: Number(named[2]) }
  }

  let url: URL

  try {
    url = new URL(query)
  } catch {
    return undefined
  }

  const site = siteNamed(url.host)
  const id = Number(url.searchParams.get('id') ?? url.pathname.split('/').findLast(Boolean))

  return site && id > 0 ? { site, id } : undefined
}

export const LENDER = need(
  SITES.find((site) => site.key === 'danbooru'),
  'the site tags are borrowed from',
)

export const KEY_SPAN = 2 ** 27

export function postKey(site: Site, id: number): number {
  const at = SITES.indexOf(site)

  return (at === -1 ? SITES.length : at) * KEY_SPAN + id
}

interface Copy {
  site: Site
  url: string
}

export function fileOf(site: Site, post: Post, version: Rendition = post): Copy {
  return post.mirror && version === post ? { site: LENDER, url: post.mirror.file } : { site, url: version.file }
}

export function previewOf(site: Site, post: Post): Copy {
  return post.mirror ? { site: LENDER, url: post.mirror.preview } : { site, url: post.preview }
}

export function exposed(post: Pick<Post, 'tags'>, blocks: readonly Block[] = BLOCKS): string[] {
  return post.tags.filter((tag) => blocks.some((block) => EXPOSED[block].has(tag)))
}

export function hidden(post: Pick<Post, 'tags'>, kinds: readonly Kind[]): string[] {
  return post.tags.filter((tag) => kinds.some((kind) => KIND_TAGS[kind].has(tag)))
}

export function rated(site: Site, post: Pick<Post, 'rating'>, levels: readonly Rating[] = ['safe']): boolean {
  return levels.some((level) => site.ratings[level].has(post.rating))
}

export function ratingOf(site: Site, post: Pick<Post, 'rating'>): Rating | undefined {
  return site.rate(['safe']) === '' ? undefined : RATINGS.find((level) => site.ratings[level].has(post.rating))
}

export function rendition(post: Post): Rendition | undefined {
  return [post, ...post.smaller].find((v) => v.width * v.height <= MAX_PIXELS)
}

export function mates(owners: ReadonlyMap<string, string>): Map<string, string[]> {
  const byOwner = new Map<string, string[]>()

  for (const [palette, owner] of [...owners].sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (owner === '') {
      continue
    }

    byOwner.set(owner, [...(byOwner.get(owner) ?? []), palette])
  }

  return byOwner
}

const PIXIV_FILE =
  /^https?:\/\/(?:i\.pximg\.net|i\d*\.pixiv\.net|img\d*\.pixiv\.net)\/\S*\/(\d+)(?:_p\d+)?(?:_\w+)?\.\w+(?:[?#]\S*)?$/i

const PIXIV_ILLUST = /^https?:\/\/(?:www\.)?pixiv\.net\/member_illust\.php\?\S*\billust_id=(\d+)/i

export function sourcePage(source: string): string {
  const id = PIXIV_FILE.exec(source)?.[1] ?? PIXIV_ILLUST.exec(source)?.[1]

  return id ? `https://www.pixiv.net/artworks/${id}` : source
}

export function uncredited(site: Site, post: Post): boolean {
  return site.credits !== undefined && post.named.artist.length === 0
}

export function credit(post: Post, found: Partial<Credit>): void {
  for (const role of ROLES) {
    const named = found.named?.[role] ?? []

    if (post.named[role].length === 0 && named.length > 0) {
      post.named[role] = named
    }
  }

  post.source ||= found.source ?? ''
  post.owner ||= found.owner ?? ''

  if (!post.posted && found.posted) {
    post.posted = found.posted
  }
}

export interface Lent {
  tags: string[]
  named: Named
  source: string
  file: string
}

export function lentUrl(md5s: readonly string[]): string {
  const params = new URLSearchParams({
    limit: String(2 * PAGE),
    only: 'md5,tag_string,tag_string_artist,tag_string_character,tag_string_copyright,source,file_url',
    tags: `md5:${md5s.join(',')}`,
  })

  return `${LENDER.origin}/posts.json?${params}`
}

export function parseLent(text: string): Map<string, Lent> {
  return new Map(
    records(text).flatMap((p): [string, Lent][] => {
      const md5 = textOf(p.md5)

      return md5
        ? [
            [
              md5,
              {
                tags: words(p.tag_string),
                named: {
                  artist: words(p.tag_string_artist),
                  character: words(p.tag_string_character),
                  copyright: words(p.tag_string_copyright),
                },
                source: textOf(p.source),
                file: absolute(textOf(p.file_url)),
              },
            ],
          ]
        : []
    }),
  )
}

export function lend(posts: readonly Post[], lent: ReadonlyMap<string, Lent>): void {
  for (const post of posts) {
    const found = lent.get(post.md5)

    if (!found) {
      continue
    }

    post.tags = [...new Set([...post.tags, ...found.tags])]
    credit(post, found)
    post.solo = found.tags.includes('solo')

    if (found.file.includes('/original/')) {
      post.mirror = {
        file: found.file,
        preview: found.file.replace('/original/', '/360x360/').replace(/\.[a-z0-9]+$/i, '.jpg'),
      }

      if (!post.file) {
        post.file = found.file
        post.ext = extension(found.file)
      }
    }
  }
}

export function parseArtistUrls(text: string): Map<string, string[]> {
  return new Map(
    records(text).flatMap((artist): [string, string[]][] => {
      const name = textOf(artist.name)

      if (!name || artist.is_deleted === true) {
        return []
      }

      const urls = Array.isArray(artist.urls) ? artist.urls.filter(isRecord) : []

      return [[name, urls.flatMap((url) => (url.is_active === false || !url.url ? [] : [textOf(url.url)]))]]
    }),
  )
}

export function parseRelated(text: string): Suggestion[] {
  try {
    const body: unknown = JSON.parse(text)
    const related: unknown[] = isRecord(body) && Array.isArray(body.related_tags) ? body.related_tags : []

    return related.flatMap((entry): Suggestion[] => {
      const tag = isRecord(entry) ? entry.tag : undefined

      return isRecord(tag) && typeof tag.name === 'string' && tag.name
        ? [{ value: tag.name, count: Number(tag.post_count) || 0 }]
        : []
    })
  } catch {
    return []
  }
}

export function pickedNames(site: Pick<Site, 'ors' | 'tagBudget'>, chosen: readonly string[]): string[] {
  return chosen.slice(0, site.ors ? site.tagBudget : 1)
}
