import { type Profile, pagesOf } from '../../core/artists.ts'
import { MARKS, open } from '../style.ts'
import { B, clipParts, D, type FindLine, type Part, reference, type Seen, siteColor } from './draw.ts'
import type { Info } from './types.ts'

function bare(url: string): string {
  return url.replace(/^https?:\/\/(?:www\.)?/, '')
}

function artistParts(artists: readonly string[], profiles: Record<string, Profile[]>, accent: string): Part[] {
  return artists.flatMap((name, i): Part[] => [
    ...(i > 0 ? ([['  ', '']] as Part[]) : []),
    [name, ''],
    ...(pagesOf(profiles, name) ?? []).flatMap((link): Part[] => [
      [' ', ''],
      ...reference(link.kind, '', link.url, accent),
    ]),
  ])
}

export function creditRows(info: Info | undefined): string[][] {
  return [
    info?.page ? [info.page] : [],
    info?.source && info.link ? [info.link] : [],
    (info?.artists ?? []).flatMap((name) => (pagesOf(info?.profiles ?? {}, name) ?? []).map((link) => link.url)),
  ].filter((row) => row.length > 0)
}

export function creditLinks(info: Info | undefined): string[] {
  return creditRows(info).flat()
}

export function creditStep(info: Info | undefined, at: number, down: number, across: number): number | undefined {
  const rows = creditRows(info)
  const starts = rows.map((_, r) => rows.slice(0, r).reduce((n, row) => n + row.length, 0))

  const row = Math.max(
    0,
    starts.findLastIndex((start) => start <= at),
  )

  const length = rows[row]?.length ?? 0

  if (down !== 0) {
    return starts[row + down]
  }

  return (starts[row] ?? 0) + Math.max(0, Math.min(length - 1, at - (starts[row] ?? 0) + across))
}

export function linkFocus(view: Pick<Seen, 'mode' | 'info' | 'tiles' | 'focus'>): number | undefined {
  const link = view.mode.on === 'try' ? view.mode.link : undefined
  const count = creditLinks(view.info).length

  if (!link || count === 0 || link.key !== view.tiles[view.focus]?.key) {
    return undefined
  }

  return Math.min(link.at, count - 1)
}

export function credits(
  lines: FindLine[],
  row: number,
  mark: number,
  at: number,
  end: number,
  view: Seen,
  accent: string,
): void {
  const info = view.info
  const artists = info?.artists ?? []
  const site = siteColor(view.tiles[view.focus]?.siteAnsi ?? view.siteAnsi)
  const focused = linkFocus(view)
  let links = 0

  const said: [string, Part[]][] = [
    ['Post', info?.page ? reference(bare(info.page), '', info.page, site) : [['—', D]]],
    ['Source', info?.source ? reference(bare(info.source), '', info.link, accent) : [['—', D]]],
    ['Artist', artists.length > 0 ? artistParts(artists, info?.profiles ?? {}, accent) : [['—', D]]],
  ]

  said.forEach(([label, value], i) => {
    const before = links

    const parts = value.map((part): Part => {
      if (part[3]?.kind !== 'link') {
        return part
      }

      return links++ === focused ? [part[0], open('pill'), part[2], part[3]] : part
    })

    const here = focused !== undefined && focused >= before && focused < links

    if (here) {
      lines[row + i]?.put(mark, MARKS.focus, accent)
    }

    lines[row + i]?.put(mark + 2, label, here ? B : D)
    lines[row + i]?.run(at, clipParts(parts, end - at + 1))
  })
}
