import { pathToFileURL } from 'node:url'
import { creditLine, linksOf, type Profile, pagesOf, safeUrl } from '../../core/artists.ts'
import { ratingOf, rendition, sourcePage } from '../../core/booru.ts'
import { TUNE } from '../../core/picture-panel.ts'
import * as say from '../../messages/tui/find.ts'
import type { Pick as Picked } from '../../pictures/fit.ts'
import type { Tone } from '../bar.ts'
import { copyText } from '../clip.ts'
import { lineStep } from '../keys.ts'
import type { Action } from '../kit/action.ts'
import { MARKS, open } from '../style.ts'
import { LOCAL } from './attach.ts'
import type { Boards } from './boards.ts'
import { B, clipParts, D, type FindLine, type Part, reference, type Seen, siteColor } from './draw.ts'
import type { Kept } from './kept.ts'
import type { Paint } from './paint.ts'
import type { Info, Mode, Owns, TrialView } from './types.ts'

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

interface Host {
  view: Owns<{ info?: Info }>
  boards: Boards
  kept: Kept
  signal: AbortSignal
  visit: (url: string) => void
  write: (text: string) => void
  notice: (text: string, tone: Tone) => void
  paint: Paint
}

export class Credits {
  private readonly view: Owns<{ info?: Info }>
  private readonly boards: Boards
  private readonly kept: Kept
  private readonly signal: AbortSignal
  private readonly visit: (url: string) => void
  private readonly write: (text: string) => void
  private readonly notice: (text: string, tone: Tone) => void
  private readonly paint: Paint

  constructor(host: Host) {
    this.view = host.view
    this.boards = host.boards
    this.kept = host.kept
    this.signal = host.signal
    this.visit = host.visit
    this.write = host.write
    this.notice = host.notice
    this.paint = host.paint
  }

  openPage(post: boolean): void {
    const pick = this.picked()

    if (!pick) {
      return
    }

    const source = sourcePage(pick.post.source)
    const page = pick.site === LOCAL ? '' : pick.site.pageUrl(pick.post.id)
    const url = !post && safeUrl(source) ? source : page

    if (url) {
      this.visit(url)
    }
  }

  copy(): void {
    const pick = this.picked()

    if (!pick) {
      return
    }

    const { site, post } = pick

    const line = creditLine({
      artist: post.named.artist,
      profiles: this.kept.links(post.named.artist),
      source: sourcePage(post.source),
      ...(site === LOCAL ? {} : { from: `${site.name} ${post.id} ${site.pageUrl(post.id)}` }),
    })

    if (!line) {
      this.notice(say.noCredit(), 'info')

      return
    }

    void copyText(line, { write: (text) => this.write(text) }).then((how) => {
      if (this.signal.aborted) {
        return
      }

      this.notice(say.copiedCredit(how), how === 'copied' ? 'ok' : 'info')
      this.paint.draw()
    })
  }

  inform(): void {
    const pick = this.picked()
    this.view.info = pick ? this.infoOf(pick) : undefined
  }

  private picked(): Picked | undefined {
    const tile = this.view.tiles[this.view.focus]

    return tile && this.boards.posts.get(tile.key)
  }

  private infoOf(pick: Picked): Info {
    const { site, post } = pick
    const named = post.named
    const rating = ratingOf(site, post)
    const listed = new Set([...named.artist, ...named.character, ...named.copyright])
    const source = sourcePage(post.source)

    const link = safeUrl(source)
      ? source
      : site === LOCAL && source.startsWith('/')
        ? pathToFileURL(source).href
        : undefined

    return {
      page: site === LOCAL ? '' : site.pageUrl(post.id),
      source,
      ...(link ? { link } : {}),
      artists: named.artist,
      profiles: Object.fromEntries(
        Object.entries(this.kept.links(named.artist)).map(([name, urls]) => [name, linksOf(urls)]),
      ),
      characters: named.character,
      series: named.copyright,
      tags: post.tags.filter((tag) => !listed.has(tag)),
      ...(rating ? { rating } : {}),
      ...(post.posted ? { posted: post.posted } : {}),
      ext: (rendition(post) ?? post).ext,
      uploader: post.owner,
    }
  }
}

interface LinkHost {
  view: Owns<TrialView>
  paint: Paint
  visit: (url: string) => void
}

export class LinkKeys {
  private readonly view: Owns<TrialView>
  private readonly paint: Paint
  private readonly visit: (url: string) => void

  constructor(host: LinkHost) {
    this.view = host.view
    this.paint = host.paint
    this.visit = host.visit
  }

  actions(): Action[] {
    const at = linkFocus(this.view)

    if (at === undefined) {
      return []
    }

    return [
      { name: 'move', keys: ['down', 'up', 'ctrl-j', 'ctrl-k'], run: (key) => this.line(at, key) },
      { name: 'across', keys: ['right', 'left', 'l', 'h'], run: (key) => this.across(at, key) },
      { name: 'visit', keys: ['enter'], run: () => this.open(at) },
      { name: 'close', keys: ['esc'], run: () => this.unlink() },
    ]
  }

  sources(otherwise: Mode, last = false): Mode {
    const view = this.view
    const tile = view.tiles[view.focus]
    const rows = creditRows(view.info)
    const at = last ? creditLinks(view.info).length - (rows.at(-1)?.length ?? 0) : 0

    return tile && rows.length > 0 ? { on: 'try', link: { at, key: tile.key } } : otherwise
  }

  private across(at: number, key: string): void {
    const view = this.view
    const tile = view.tiles[view.focus]
    const step = creditStep(view.info, at, 0, key === 'left' || key === 'h' ? -1 : 1)

    if (tile && step !== undefined) {
      view.mode = { on: 'try', link: { at: step, key: tile.key } }
    }

    this.paint.draw()
  }

  private line(at: number, key: string): void {
    const view = this.view
    const tile = view.tiles[view.focus]
    const line = lineStep(key) ?? 0
    const step = creditStep(view.info, at, line < 0 ? -1 : 1, 0)

    view.mode =
      tile && step !== undefined
        ? { on: 'try', link: { at: step, key: tile.key } }
        : line < 0
          ? { on: 'tune', field: TUNE.opacity }
          : { on: 'try' }
    this.paint.draw()
  }

  private open(at: number): void {
    const url = creditLinks(this.view.info)[at]

    if (url) {
      this.visit(url)
    }
  }

  private unlink(): boolean {
    this.view.mode = { on: 'try' }

    return false
  }
}
