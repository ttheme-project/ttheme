import { type Credit, EXPOSED, type Named, type Post, type Rendition, ZEROCHAN_SAMPLES } from './booru-terms.ts'
import { need } from './need.ts'
import { isRecord } from './record.ts'

export function absolute(url: string): string {
  return url.startsWith('//') ? `https:${url}` : url
}

export function textOf(value: unknown): string {
  if (typeof value === 'string') {
    return value
  }

  return typeof value === 'number' || typeof value === 'boolean' ? String(value) : ''
}

export function extension(url: string): string {
  return (/\.([a-z0-9]+)(?:\?.*)?$/i.exec(url)?.[1] ?? '').toLowerCase()
}

function extOf(raw: unknown, file: string): string {
  const said = textOf(raw).toLowerCase()

  return /^[a-z0-9]{1,8}$/.test(said) ? said : extension(file)
}

export function records(text: string): Record<string, unknown>[] {
  const body = text.trim()

  if (!body) {
    return []
  }

  const raw: unknown = JSON.parse(body)

  if (Array.isArray(raw)) {
    return raw.filter(isRecord)
  }

  const posts = isRecord(raw) ? raw.posts : undefined

  return Array.isArray(posts) ? posts.filter(isRecord) : []
}

function tagTypes(text: string): Map<string, string> {
  const body = text.trim()
  const raw: unknown = body ? JSON.parse(body) : {}
  const tags = isRecord(raw) && isRecord(raw.tags) ? raw.tags : {}

  return new Map(Object.entries(tags).map(([name, type]) => [name, textOf(type)]))
}

function version(url: unknown, width: unknown, height: unknown): Rendition {
  const file = absolute(textOf(url))

  return { file, width: Number(width) || 0, height: Number(height) || 0, ext: extension(file) }
}

export function words(text: unknown): string[] {
  return textOf(text).split(/\s+/).filter(Boolean)
}

function day(at: unknown): string | undefined {
  const when = typeof at === 'number' ? new Date(at * 1000) : typeof at === 'string' ? new Date(at) : undefined

  return when && !Number.isNaN(when.getTime()) ? when.toISOString().slice(0, 10) : undefined
}

interface Raw {
  preview: unknown
  file: string
  ext: string
  owner: unknown
  md5: unknown
  tags: string
  named: Named
  solo: boolean | undefined
  versions: Rendition[]
}

function post(p: Record<string, unknown>, raw: Raw): Post[] {
  const preview = absolute(textOf(raw.preview))

  if (!raw.file || !preview || !Number(p.id)) {
    return []
  }

  const width = Number(p.width ?? p.image_width) || 0
  const height = Number(p.height ?? p.image_height) || 0

  return [
    {
      id: Number(p.id),
      width,
      height,
      file: raw.file,
      preview,
      ext: raw.ext,
      owner: textOf(raw.owner),
      score: Number(p.score) || 0,
      rating: textOf(p.rating),
      md5: textOf(raw.md5),
      source: textOf(p.source),
      tags: words(raw.tags),
      named: raw.named,
      ...(day(p.created_at) ? { posted: day(p.created_at) } : {}),
      solo: raw.solo,
      family: Number(p.parent_id) || (p.has_children === true ? Number(p.id) : 0),
      smaller: raw.versions.filter((v) => v.file && v.width > 0 && v.height > 0 && v.width * v.height < width * height),
    },
  ]
}

export function parseMoebooru(text: string): Post[] {
  const types = tagTypes(text)

  return records(text).flatMap((p) => {
    const file = absolute(textOf(p.file_url))
    const tags = textOf(p.tags)
    const typed = (type: string) => words(tags).filter((tag) => types.get(tag) === type)

    return post(p, {
      preview: p.preview_url,
      file,
      ext: extOf(p.file_ext, file),
      owner: p.author,
      md5: p.md5,
      tags,
      named: { artist: typed('artist'), character: typed('character'), copyright: typed('copyright') },
      solo: undefined,
      versions: [
        version(p.jpeg_url, p.jpeg_width, p.jpeg_height),
        version(p.sample_url, p.sample_width, p.sample_height),
      ],
    })
  })
}

export function parseDanbooru(text: string): Post[] {
  return records(text).flatMap((p) => {
    const file = absolute(textOf(p.file_url))
    const tags = textOf(p.tag_string)
    const asset = (p.media_asset ?? {}) as { variants?: { type: string; width: number; height: number; url: string }[] }

    return post(p, {
      preview: asset.variants?.find((v) => v.type === '360x360')?.url ?? p.preview_file_url,
      file,
      ext: extOf(p.file_ext, file),
      owner: '',
      md5: p.md5,
      tags,
      named: {
        artist: words(p.tag_string_artist),
        character: words(p.tag_string_character),
        copyright: words(p.tag_string_copyright),
      },
      solo: tags.split(/\s+/).includes('solo'),
      versions: (asset.variants ?? [])
        .map((v) => version(v.url, v.width, v.height))
        .filter((v) => v.ext === 'jpg' || v.ext === 'png')
        .sort((a, b) => b.width * b.height - a.width * a.height),
    })
  })
}

function zerochanTag(name: string): string {
  return name.toLowerCase().replace(/\s+/g, '_')
}

function zerochanTags(raw: unknown): string[] {
  return (Array.isArray(raw) ? raw : []).map((tag) => zerochanTag(textOf(tag)))
}

function sampleName(tag: unknown): string {
  return (
    textOf(tag)
      .replace(/[^0-9a-z]+/gi, '.')
      .replace(/^\.+|\.+$/g, '') || 'zerochan'
  )
}

export function parseZerochan(text: string): Post[] {
  const body = text.trim()
  const parsed: unknown = body ? JSON.parse(body) : {}
  const raw: Record<string, unknown> = isRecord(parsed) ? parsed : {}
  const items = Array.isArray(raw.items) ? raw.items.filter(isRecord) : raw.id ? [raw] : []

  return items.flatMap((item): Post[] => {
    const id = Number(item.id)

    if (!id) {
      return []
    }

    const tags = zerochanTags(item.tags)
    const file = absolute(textOf(item.full))

    return [
      {
        id,
        width: Number(item.width) || 0,
        height: Number(item.height) || 0,
        file,
        ext: extension(file),
        preview: `${ZEROCHAN_SAMPLES}/${sampleName(item.tag ?? item.primary)}.600.${id}.jpg`,
        owner: '',
        score: 0,
        rating: tags.some((tag) => EXPOSED.nudity.has(tag)) ? 'q' : 'g',
        md5: textOf(item.md5 ?? item.hash),
        source: textOf(item.source),
        tags,
        named: { artist: [], character: [], copyright: [] },
        solo: tags.includes('solo'),
        family: 0,
        smaller: [],
      },
    ]
  })
}

const ZEROCHAN_ROLES = new Map<string, keyof Named>([
  ['mangaka', 'artist'],
  ['studio', 'artist'],
  ['character', 'character'],
  ['series', 'copyright'],
  ['game', 'copyright'],
])

function unescaped(text: string): string {
  return text.replace(/&(?:#(\d+)|amp|quot|apos|lt|gt);/g, (entity, code: string | undefined) =>
    code
      ? Number(code) <= 0x10ffff
        ? String.fromCodePoint(Number(code))
        : entity
      : ({ '&amp;': '&', '&quot;': '"', '&apos;': "'", '&lt;': '<', '&gt;': '>' }[entity] ?? entity),
  )
}

export function parseZerochanPage(html: string): Credit {
  const named: Named = { artist: [], character: [], copyright: [] }

  for (const [, kind, tag] of html.matchAll(/<li class="([a-z]+)[^">]{0,64}"[^>]{0,256}\bdata-tag="([^"]*)"/g)) {
    const role = ZEROCHAN_ROLES.get(need(kind, 'the kind of a tag'))
    const name = zerochanTag(unescaped(need(tag, 'the name of a tag')))

    if (role && !named[role].includes(name)) {
      named[role].push(name)
    }
  }

  const posted = day(/"datePublished":\s*"([^"]+)"/.exec(html)?.[1])

  return {
    named,
    source: '',
    owner: unescaped(/\buploader = \{\s*name: '([^']*)'/.exec(html)?.[1] ?? ''),
    ...(posted ? { posted } : {}),
  }
}

export function parseZerochanCount(text: string): number {
  return Number(/Zerochan has ([\d,]+) /.exec(text)?.[1]?.replace(/,/g, '') ?? 0)
}

export interface Suggestion {
  value: string
  count: number
}

export function parseSuggestions(text: string): Suggestion[] {
  return records(text).flatMap((item) => {
    const value = textOf(item.value)

    return value ? [{ value, count: Number(item.post_count) || 0 }] : []
  })
}

export function parseTagList(text: string): Suggestion[] {
  return records(text).flatMap((item) => {
    const value = textOf(item.name)

    return value ? [{ value, count: Number(item.count) || 0 }] : []
  })
}

export function parseCount(xml: string): number {
  return Number(/count="(\d+)"/.exec(xml)?.[1] ?? 0)
}

export function parseCounts(text: string): number {
  const raw: unknown = text.trim() ? JSON.parse(text) : {}
  const counts = isRecord(raw) ? raw.counts : undefined
  const posts = isRecord(counts) ? counts.posts : undefined

  return posts === null ? Number.NaN : Number(posts) || 0
}
