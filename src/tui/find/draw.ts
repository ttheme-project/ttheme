import { SITES } from '../../core/booru-sites.ts'
import { KEY_SPAN } from '../../core/booru.ts'
import { need } from '../../core/need.ts'
import { SCENES } from '../../core/scenes.ts'
import { cells as columns } from '../../core/text.ts'
import * as say from '../../messages/tui/find-screen.ts'
import type { Tone } from '../bar.ts'
import { cut, Line, type Looks, type Part as LinePart } from '../line.ts'
import { SEP, tipOf } from '../parts.ts'
import { ansiBg, ansiFg, type Look, LOOKS, MARKS, open, painter, slotFg, SPINNER } from '../style.ts'
import { type Span, spanOf, trackRuns } from '../track.ts'
import { hintKey, type KeySpot, type Tip } from '../zones.ts'
import { type FindSpot, type FindView, isFindSpot, layerOf, type Tile } from './types.ts'

export const B = open('bold')
export const D = open('dim')
export const OK = open('ok')
export const WARN = open('warn')
export const TONED: Record<Tone, string> = { info: '', ok: OK, warn: WARN, error: open('error') }
export const fg = ansiFg
export const bg = ansiBg

export interface Seen extends Readonly<FindView> {
  reads: { beat: boolean }
}

export function beat(view: Seen): number {
  view.reads.beat = true

  return view.beat
}

export function lineAt(lines: FindLine[], row: number): FindLine {
  return need(lines[row], 'a row of the screen')
}

export function spin(view: Seen): string {
  return need(SPINNER[beat(view) % SPINNER.length], 'a frame of the spinner')
}

export function width(text: string): number {
  return columns(text)
}

export type Part = LinePart<FindSpot>

export type FindLine = Line<FindSpot>

export function siteColor(ansi: number): string {
  return slotFg(ansi)
}

export function lit(ansi: number): string {
  return `${open('reverse')}${slotFg(ansi)}`
}

export function reference(text: string, sgr: string, url: string | undefined, mark: string): Part[] {
  return url
    ? [
        [`${MARKS.link} `, mark, url],
        [text, sgr, url, { kind: 'link', url }],
      ]
    : [[text, sgr]]
}

export function keyed(key: string): KeySpot | undefined {
  const named = hintKey(key)

  return named ? { kind: 'key', key: named } : undefined
}

export function clipParts(parts: readonly Part[], room: number): Part[] {
  const out: Part[] = []
  let left = room

  for (const [text, sgr, link, spot] of parts) {
    const w = width(text)

    if (w <= left) {
      out.push([text, sgr, link, spot])
      left -= w
      continue
    }

    out.push([`${cut(text, left)}…`, sgr, link, spot])
    break
  }

  return out
}

const SPOT_LOOKS: Partial<Record<FindSpot['kind'], Look>> = {
  key: LOOKS.flat,
  site: LOOKS.flat,
  chip: LOOKS.flat,
  scene: LOOKS.flat,
  choice: LOOKS.flat,
  link: LOOKS.flat,
  suggest: LOOKS.bold,
  field: LOOKS.bold,
  query: LOOKS.soft,
  track: LOOKS.soft,
  place: LOOKS.mark,
  reset: LOOKS.flat,
  coloring: LOOKS.flat,
  setting: LOOKS.topic,
}

function familyOf(spot: FindSpot): string | undefined {
  return spot.kind === 'field' || spot.kind === 'track' ? `field ${spot.field}` : undefined
}

export function findHovers(view: FindView, spot: FindSpot | undefined): boolean {
  const kind = spot?.kind
  const layer = layerOf(view)

  if (layer.on === 'closing') {
    return false
  }

  if (layer.on === 'help') {
    return kind === 'key' || kind === 'topic'
  }

  if (kind === 'key' || kind === 'link') {
    return true
  }

  switch (layer.on) {
    case 'account':
      return kind === 'account'
    case 'query':
      return kind === 'suggest'
    case 'panel':
      return kind === 'setting' || kind === 'choice'
    case 'try':
    case 'tune':
      return (
        kind === 'tile' ||
        kind === 'scene' ||
        kind === 'field' ||
        kind === 'track' ||
        kind === 'place' ||
        kind === 'reset' ||
        kind === 'coloring' ||
        kind === 'edge'
      )
    case 'grid':
      return kind === 'tile' || kind === 'query' || kind === 'site' || kind === 'chip'
  }
}

const FIND_LOOKS: Looks<FindSpot> = { look: (spot) => SPOT_LOOKS[spot.kind], family: familyOf }

export function lineOf(cols: number): FindLine {
  return new Line<FindSpot>(cols, FIND_LOOKS)
}

export const ROUND = ['╭', '─', '╮', '│', '╰', '╯'] as const
export const HEAVY = ['┏', '━', '┓', '┃', '┗', '┛'] as const

export function frameBox(
  lines: (FindLine | undefined)[],
  r0: number,
  c0: number,
  h: number,
  w: number,
  sgr: string,
  [topLeft, across, topRight, side, bottomLeft, bottomRight]: typeof ROUND | typeof HEAVY = ROUND,
): void {
  lines[r0]?.put(c0, `${topLeft}${across.repeat(w - 2)}${topRight}`, sgr)

  for (let r = r0 + 1; r < r0 + h - 1; r++) {
    lines[r]?.put(c0, side, sgr)
    lines[r]?.put(c0 + w - 1, side, sgr)
  }

  lines[r0 + h - 1]?.put(c0, `${bottomLeft}${across.repeat(w - 2)}${bottomRight}`, sgr)
}

export interface TrackParts {
  thumb?: Span
  off?: readonly boolean[]
  marked?: string
}

export function trackParts(
  labels: readonly string[],
  at: number,
  lit: string,
  spot: (i: number) => FindSpot,
  look: TrackParts = {},
): Part[] {
  const runs = trackRuns(labels, look.thumb ?? spanOf(labels, at), look.off)
  const track = open('track')

  return runs.flatMap(({ label, text, kind }): Part[] => {
    if (kind === 'thumb') {
      return [[text, lit, undefined, spot(label)]]
    }

    if (kind === 'off') {
      return [[text, `${track}${open('strike')}`, undefined, spot(label)]]
    }

    const mark = look.marked

    if (!mark || !text.includes(mark)) {
      return [[text, track, undefined, spot(label)]]
    }

    return text
      .split(mark)
      .flatMap((piece, i): Part[] => [
        ...(i > 0 ? ([[mark, `${track}${WARN}`, undefined, spot(label)]] as Part[]) : []),
        ...(piece ? ([[piece, track, undefined, spot(label)]] as Part[]) : []),
      ])
  })
}

export function findTips(view: Readonly<FindView>): Tip[] {
  if (!view.tips) {
    return []
  }

  const p = painter(true)
  const sites = SITES.length

  const tip = (key: string, match: (spot: FindSpot | undefined) => boolean): Tip => ({
    match: (target) => match(isFindSpot(target) ? target : undefined),
    text: tipOf(p, key),
  })

  if (view.mode.on === 'try') {
    return [tip('shift+←→', (spot) => spot?.kind === 'scene' && spot.scene === SCENES.length - 1)]
  }

  return [
    tip('/', (spot) => spot?.kind === 'query'),
    tip('tab', (spot) => spot?.kind === 'site' && spot.tab === sites),
    tip('enter', (spot) => spot?.kind === 'tile' && spot.index === view.focus),
  ]
}

export function badge(view: Seen, label = view.site, ansi = view.siteAnsi): Part {
  return [` ${label} `, lit(ansi)]
}

export function named(key: number): string {
  return `${SITES[Math.floor(key / KEY_SPAN)]?.name ?? 'local'} ${key % KEY_SPAN}`
}

export function wrapped(text: string, room: number): string[] {
  const out: string[] = []
  let line = ''

  for (const word of text.split(' ')) {
    if (line && width(line) + 1 + width(word) > room) {
      out.push(line)
      line = word
    } else {
      line = line ? `${line} ${word}` : word
    }
  }

  return line ? [...out, line] : out
}

export const PICTURE = 'PICTURE'
export const TRY_BADGE = `${PICTURE} (PREVIEW)`
export const SEARCH_BADGE = `${PICTURE} (SEARCH)`

const SMALL = 1600

export function dims(tile: Tile): Part {
  return [
    `${tile.reduced ? '↓' : ''}${tile.width}×${tile.height}`,
    Math.max(tile.width, tile.height) < SMALL ? WARN : D,
  ]
}

export function installMark(view: Seen, key: number): Part[] {
  const at = view.queue.indexOf(key)

  if (at === 0) {
    return [[`${spin(view)} `, WARN]]
  }

  if (at > 0) {
    return [[`${MARKS.queued} `, WARN]]
  }

  return view.installed.includes(key) ? [['✓ ', OK]] : []
}

export function installState(view: Seen, key: number): Part[] {
  const at = view.queue.indexOf(key)

  if (at === 0) {
    return [[`${SEP}${spin(view)} ${say.installing()}`, WARN]]
  }

  return at > 0 ? [[`${SEP}${MARKS.queued} ${say.queued()}`, WARN]] : []
}
