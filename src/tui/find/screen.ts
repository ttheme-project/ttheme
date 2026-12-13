import { closeSync, openSync, readFileSync, readSync } from 'node:fs'
import { type Profile, pagesOf } from '../../core/artists.ts'
import type { Coloring } from '../../core/backdrop-tone.ts'
import { BLOCKS, type Block, KEY_SPAN, type Kind, type Narrow, type Rating, SITES, unsigned } from '../../core/booru.ts'
import { type Hex, mix } from '../../core/color.ts'
import { unqualified } from '../../core/names.ts'
import { need } from '../../core/need.ts'
import {
  type Edge,
  type EdgeBlock,
  type EdgeBlocks,
  frameCells,
  orbitLit,
  STRIP,
  type StripFit,
  stripFirst,
  stripFit,
  TUNE,
  TUNE_COLORINGS,
  TUNE_EDGES,
  TUNE_ROWS,
  TUNE_SIZE_LEAST,
  TUNE_SIZE_WHOLE,
  TUNE_VALUE_AT,
  tuneTrack,
} from '../../core/picture-panel.ts'
import { SCENES, sceneAt, sceneParts, WIDE } from '../../core/scenes.ts'
import { cells as columns } from '../../core/text.ts'
import { POSITIONS } from '../../core/theme.ts'
import * as does from '../../messages/tui/find-help.ts'
import * as say from '../../messages/tui/find-screen.ts'
import type { Framing } from '../../pictures/backdrop.ts'
import { graphic } from '../../terminals/graphics.ts'
import { linked } from '../ansi.ts'
import type { Tone } from '../bar.ts'
import { type Help, type HelpSpot, keysBox, keysWidth, type Legend, overlay, type Topic } from '../help.ts'
import { cap, capped } from '../keycaps.ts'
import { boxEdge, boxed, boxTitle, buttonOf, framed, moreOf, SEP } from '../parts.ts'
import { megabytes, progress } from '../pending.ts'
import {
  ansiBg,
  ansiFg,
  FG_RESET,
  LOOKS,
  type Look,
  MARKS,
  open,
  painter,
  RESET as R,
  SPINNER,
  slotBg,
  slotFg,
} from '../style.ts'
import { cover, hintKey, type KeySpot, spotGuard, unzoned, type Zone, zone } from '../zones.ts'

export type Preset = 'cutouts' | 'all'

export type Order = 'fit' | 'newest' | 'score'

export type Sets = 'fold' | 'show'

export type Entry = 'number' | 'text'

export interface Setting {
  name: string
  label: string
  about: string
  choices: string[]
  multi?: { read(raw: string | undefined): string[]; none?: string }
  entry?: Entry
  read?: (raw: string | undefined) => string
  unread?: string
  advanced?: boolean
}

export interface Row {
  label: string
  about: string
  choices: string[]
  value: string
  default: string
  multi?: { none?: string }
  entry?: Entry
  read?: (raw: string | undefined) => string
  unread?: string
  advanced?: boolean
  cursor: number
}

export interface Count {
  site: string
  count?: number
}

export interface Tile {
  id: number
  key: number
  site: string
  siteAnsi: number
  width: number
  height: number
  reduced: boolean
  page: string
  artist: string
  score: number
  variants: number
  mates: string[]
  thumb?: string
  missing?: boolean
}

export type Stage = { step: 'fetch' } | { step: 'rank'; done: number; total: number } | { step: 'check' }

export interface Shown {
  id: number
  clear: number
  bytes: number
  path: string
  cut: 'on' | 'off' | 'failed' | 'none'
  outline: Edge
  blocks: EdgeBlocks
}

export interface Info {
  page: string
  source: string
  link?: string
  artists: string[]
  profiles: Record<string, Profile[]>
  characters: string[]
  series: string[]
  tags: string[]
  rating?: string
  posted?: string
  ext: string
  uploader: string
}

export type Tuning = Framing

export interface TunePanel {
  field: number
}

export type Mode = { on: 'grid' } | { on: 'try'; link?: { at: number; key: number } } | { on: 'tune'; field: number }

export type Work =
  | { step: 'fetch'; key: number; got: number; size: number }
  | { step: 'prepare'; key: number }
  | { step: 'cut'; key: number }
  | { step: 'failed'; key: number; reason: string }

export interface Panel {
  at: number
  advanced: boolean
  typing?: string
  counts?: Count[]
}

export interface Suggestion {
  value: string
  count: number
  palette?: string
}

export interface Query {
  text: string
  suggest?: { list: Suggestion[]; pick?: number }
}

export interface PaintView {
  scroll: number
  beat: number
  loaderFrom?: number
  pointer?: { row: number; col: number } | undefined
}

export interface SettingsView {
  preset: Preset
  order: Order
  solo: boolean
  rating: Rating[]
  block: Block[]
  sets: Sets
  narrow: Narrow
  enabled: string[]
  hide: Kind[]
  hideTags: string[]
  settings: Row[]
  panel?: Panel
}

export interface BoardsView {
  tiles: Tile[]
  checked: number
  total: number
  hunt?: Stage
  sites: { name: string; arrived: boolean }[]
  focus: number
  top: number
  note?: string
}

export interface TagsView {
  tag: string
  query?: Query
  chosen?: string[]
  chips: TagChip[]
}

export interface InstallsView {
  installed: number[]
  queue: number[]
  closing?: { code: number }
  saved?: { text: string; key: number }
}

export interface TrialView {
  mode: Mode
  scene: number
  details: boolean
  tune: Tuning
  untuned: Tuning
  rescale?: number
  coloring: Coloring
  sticker: boolean
  stickerDefault: boolean
  fill?: number
  work?: Work
  redraw?: { key: number; from: number; done: boolean }
  shown?: Shown
  sketch?: { id: number; path: string }
}

export interface ThumbsView {
  held: Held[]
}

export interface Notice {
  text: string
  tone: Tone
}

export interface AccountAsk {
  key: string
  site: string
  siteAnsi: number
  title: string
  about: string
  field: string
  link: string
  unread: string
  typed: string
  read: string
  focus: 'field' | 'save'
  note?: string
}

export interface FinderView {
  account?: AccountAsk
  palette: string
  site: string
  siteAnsi: number
  nextSite: string
  colors: { cursor: Hex; selection: Hex; background: Hex; foreground: Hex; ansi: Hex[] }
  help: Help | undefined
  info?: Info
  hint?: string
  notice?: Notice
  waiting?: number
  slow?: string
  keyed?: boolean
}

export interface FindView
  extends PaintView,
    SettingsView,
    BoardsView,
    TagsView,
    InstallsView,
    TrialView,
    ThumbsView,
    FinderView {}

export type Owns<Slice> = Readonly<FindView> & Slice

export type Layer =
  | { on: 'closing' }
  | { on: 'account'; account: AccountAsk }
  | { on: 'help'; help: Help }
  | { on: 'query'; query: Query }
  | { on: 'panel'; panel: Panel }
  | Mode

export function layerOf(view: Pick<FindView, 'closing' | 'account' | 'help' | 'query' | 'panel' | 'mode'>): Layer {
  if (view.closing) {
    return { on: 'closing' }
  }

  if (view.account) {
    return { on: 'account', account: view.account }
  }

  if (view.help) {
    return { on: 'help', help: view.help }
  }

  if (view.query) {
    return { on: 'query', query: view.query }
  }

  if (view.panel) {
    return { on: 'panel', panel: view.panel }
  }

  return view.mode
}

export interface TagChip {
  name: string
  on: boolean
}

export interface Held {
  key: string
  id: number
  ansi: number
  page?: string
  up: boolean
  from: string
  thumb?: string
}

export interface Placement {
  id: number
  path: string
  row: number
  col: number
  cols: number
  rows: number
  crop?: number
  z: number
  at?: number
}

export type FindSpot =
  | KeySpot
  | HelpSpot
  | { kind: 'link'; url: string }
  | { kind: 'account'; act: 'field' | 'save' }
  | { kind: 'tile'; index: number }
  | { kind: 'query' }
  | { kind: 'site'; tab: number }
  | { kind: 'chip'; index: number }
  | { kind: 'setting'; index: number }
  | { kind: 'choice'; index: number; choice: string | undefined }
  | { kind: 'suggest'; index: number }
  | { kind: 'field'; field: number }
  | { kind: 'track'; field: number }
  | { kind: 'place'; at: number }
  | { kind: 'coloring'; coloring: Coloring }
  | { kind: 'edge'; edge: Edge }
  | { kind: 'scene'; scene: number }

export const isFindSpot = spotGuard<FindSpot>({
  key: true,
  topic: true,
  help: true,
  link: true,
  account: true,
  tile: true,
  query: true,
  site: true,
  chip: true,
  setting: true,
  choice: true,
  suggest: true,
  field: true,
  track: true,
  place: true,
  coloring: true,
  edge: true,
  scene: true,
})

interface Frame {
  lines: string[]
  images: Placement[]
  zones: Zone[]
  loader: boolean
  tick: boolean
  helpTop?: number
}

const SAMPLE_REACH = 68
export const TILE = { pitch: 25, cols: 22, rows: 9, height: 13 }

const NO_PREVIEW = say.noPreview()
export const MIN = { cols: 25, rows: 21 }
export const HELD = { cols: 10, rows: 3, pitch: 12, top: 4 }
const GRID_TOP = HELD.top + HELD.rows + 1
const HELD_ID = 2 ** 30
const STRIP_ID = HELD_ID + 2 ** 20
const PICTURE = 'PICTURE'
const TRY_BADGE = `${PICTURE} (PREVIEW)`
const SEARCH_BADGE = `${PICTURE} (SEARCH)`
export const TRY_ID = 2 ** 31
const BELOW_BG = -1073741826
const SMALL = 1600
const BAR = 56
const FADE = 4
const SWEEP = 20
const TIP_BEATS = 50

const TIPS = ['space', 'o', 'c', 'a', '1-9', 'ctrl+v']

export function heldFit(cols: number): number {
  return Math.max(0, Math.floor((cols - 1) / HELD.pitch))
}

export function gridLayout(cols: number, rows: number) {
  const height = rows - GRID_TOP - 2

  return {
    perRow: Math.max(1, Math.floor((cols - 1) / TILE.pitch)),
    rowsVis: Math.max(1, Math.floor(height / TILE.height)),
    height,
  }
}

export function transmit(p: Placement, files = true): string | undefined {
  if (files) {
    return `\x1b_Ga=t,t=f,f=100,i=${p.id},q=2;${Buffer.from(p.path).toString('base64')}\x1b\\`
  }

  let data: string

  try {
    data = readFileSync(p.path).toString('base64')
  } catch {
    return undefined
  }

  return graphic(`a=t,f=100,i=${p.id}`, data)
}

export function place(p: Placement, cell: { w: number; h: number }): string {
  const crop = p.crop === undefined ? '' : `,x=0,y=${p.crop * cell.h},w=${p.cols * cell.w},h=${p.rows * cell.h}`

  return `\x1b[${p.row + 1};${p.col + 1}H\x1b_Ga=p,i=${p.id},p=${p.id}${crop},c=${p.cols},r=${p.rows},C=1,z=${p.z},q=2\x1b\\`
}

export function pngSize(path: string): { width: number; height: number } | undefined {
  try {
    const fd = openSync(path, 'r')
    const head = Buffer.alloc(24)
    readSync(fd, head, 0, 24, 0)
    closeSync(fd)

    return head.readUInt32BE(0) === 0x89504e47
      ? { width: head.readUInt32BE(16), height: head.readUInt32BE(20) }
      : undefined
  } catch {
    return undefined
  }
}

export function unplace(id: number): string {
  return `\x1b_Ga=d,d=i,i=${id},p=${id},q=2\x1b\\`
}

export function release(id: number): string {
  return `\x1b_Ga=d,d=I,i=${id},q=2\x1b\\`
}

export const SOLID = 'x=1,y=1,w=1,h=1'

export function solid(id: number, pixel: readonly number[]): string {
  const data = Buffer.from(Array.from({ length: 9 }, () => pixel).flat()).toString('base64')

  return `\x1b_Ga=t,f=${pixel.length * 8},s=3,v=3,i=${id},q=2;${data}\x1b\\`
}

const B = open('bold')
const D = open('dim')
const OK = open('ok')
const WARN = open('warn')
const TONED: Record<Tone, string> = { info: '', ok: OK, warn: WARN, error: open('error') }
const fg = ansiFg
const bg = ansiBg

interface Seen extends Readonly<FindView> {
  reads: { beat: boolean }
}

function beat(view: Seen): number {
  view.reads.beat = true

  return view.beat
}

function lineAt(lines: Line[], row: number): Line {
  return need(lines[row], 'a row of the screen')
}

function spin(view: Seen): string {
  return need(SPINNER[beat(view) % SPINNER.length], 'a frame of the spinner')
}

function width(text: string): number {
  return columns(text)
}

function clip(text: string, room: number): string {
  if (columns(text) <= room) {
    return text
  }

  let out = ''

  for (const ch of text) {
    if (columns(out + ch) > room) {
      break
    }

    out += ch
  }

  return out
}

type Part = [string, string, string?, FindSpot?]

function siteColor(ansi: number): string {
  return slotFg(ansi)
}

function lit(ansi: number): string {
  return `${open('reverse')}${slotFg(ansi)}`
}

function reference(text: string, sgr: string, url: string | undefined, mark: string): Part[] {
  return url
    ? [
        [`${MARKS.link} `, mark, url],
        [text, sgr, url, { kind: 'link', url }],
      ]
    : [[text, sgr]]
}

function keyed(key: string): KeySpot | undefined {
  const named = hintKey(key)

  return named ? { kind: 'key', key: named } : undefined
}

function partsWidth(parts: readonly Part[]): number {
  return parts.reduce((n, [text]) => n + width(text), 0)
}

function clipParts(parts: readonly Part[], room: number): Part[] {
  const out: Part[] = []
  let left = room

  for (const [text, sgr, link, spot] of parts) {
    const w = width(text)

    if (w <= left) {
      out.push([text, sgr, link, spot])
      left -= w
      continue
    }

    out.push([`${clip(text, left)}…`, sgr, link, spot])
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
        kind === 'coloring' ||
        kind === 'edge'
      )
    case 'grid':
      return kind === 'tile' || kind === 'query' || kind === 'site' || kind === 'chip'
  }
}

class Line {
  private readonly parts: {
    col: number
    text: string
    sgr: string
    link?: string
    spot?: FindSpot
    hidden?: true
  }[] = []
  private readonly cols: number

  constructor(cols: number) {
    this.cols = cols
  }

  put(col: number, text: string, sgr = '', link?: string, spot?: FindSpot): number {
    const shown = text.replace(/[\p{Cc}\p{Bidi_Control}]/gu, '')
    this.parts.push({ col, text: shown, sgr, ...(link ? { link } : {}), ...(spot ? { spot } : {}) })

    return col + width(shown)
  }

  run(col: number, parts: Part[]): number {
    let c = col

    for (const [text, sgr, link, spot] of parts) {
      c = this.put(c, text, sgr, link, spot)
    }

    return c
  }

  mark(col: number, span: number, spot: FindSpot): void {
    this.parts.push({ col, text: ' '.repeat(Math.max(0, span)), sgr: '', spot, hidden: true })
  }

  zones(row: number): Zone[] {
    return this.parts.flatMap(({ col, text, link, spot }): Zone[] => {
      const target = spot ?? (link ? { kind: 'link', url: link } : undefined)
      const shown = col >= 0 && col < this.cols ? width(clip(text, this.cols - col)) : 0

      const family = spot && familyOf(spot)

      return target && shown > 0
        ? [{ row, col, width: shown, height: 1, target, hot: true, ...(family ? { family } : {}) }]
        : []
    })
  }

  right(end: number, parts: Part[]): void {
    this.run(end - partsWidth(parts), parts)
  }

  center(room: number, parts: Part[]): void {
    this.run(Math.floor((room - partsWidth(parts)) / 2), parts)
  }

  render(): string {
    let out = ''

    for (const { col, text, sgr, link, spot, hidden } of this.parts) {
      if (hidden || col >= this.cols || col < 0) {
        continue
      }

      const shown = clip(text, this.cols - col)
      const body = `${sgr}${linked(shown, link)}${sgr ? R : ''}`
      const look = spot && SPOT_LOOKS[spot.kind]
      out += `\x1b[${col + 1}G${spot && look ? zone(spot, body, look, familyOf(spot)) : body}`
    }

    return out
  }
}

function dims(tile: Tile): Part {
  return [
    `${tile.reduced ? '↓' : ''}${tile.width}×${tile.height}`,
    Math.max(tile.width, tile.height) < SMALL ? WARN : D,
  ]
}

interface Foot {
  badge?: string
  lead?: Part[]
  keys?: [string, string][]
  right?: [string, string]
}

function foot(line: Line, cols: number, spec: Foot): void {
  const keys = [...(spec.keys ?? [])]
  let lead = spec.lead
  let right = spec.right

  const size = () => {
    const segs = [...(lead ? [partsWidth(lead)] : []), ...keys.map(([k, l]) => width(cap(k)) + 1 + width(l))]

    const left =
      (spec.badge ? width(spec.badge) + 4 : 0) + segs.reduce((n, w) => n + w, 0) + 3 * Math.max(0, segs.length - 1)

    return left + (right ? 3 + width(cap(right[0])) + 1 + width(right[1]) : 0)
  }

  while (size() > cols) {
    if (keys.length > 2) {
      keys.splice(-2, 1)
    } else if (right) {
      right = undefined
    } else if (keys.length > 1) {
      keys.splice(-2, 1)
    } else {
      break
    }
  }

  if (lead && size() > cols) {
    lead = clipParts(lead, Math.max(0, partsWidth(lead) - (size() - cols) - 1))
  }

  let c = 0

  if (spec.badge) {
    c = line.put(0, ` ${spec.badge} `, open('pill')) + 2
  }

  const segs: Part[][] = [
    ...(lead ? [lead] : []),
    ...keys.map(([k, l]): Part[] => [
      [cap(k), B, undefined, keyed(k)],
      [` ${l}`, D, undefined, keyed(k)],
    ]),
  ]

  segs.forEach((seg, i) => {
    c = line.run(c + (i ? 3 : 0), seg)
  })

  if (right) {
    const key = keyed(right[0].split(' ')[0] ?? '')
    line.right(cols, [
      [cap(right[0]), B, undefined, key],
      [` ${right[1]}`, D, undefined, key],
    ])
  }
}

function noteLine(lines: Line[], rows: number, cols: number, note: Part[] | undefined): number {
  if (!note) {
    return 0
  }

  return (lines[rows - 2]?.run(0, clipParts(note, cols - 1)) ?? 0) + 3
}

function roleSgr(role: string, view: Seen): string {
  if (role === 'd') {
    return D
  }

  if (role === 'b') {
    return B
  }

  if (role === 's') {
    return bg(view.colors.selection)
  }

  if (role === 'c') {
    return bg(view.colors.cursor)
  }

  const m = /^([BK]?)(\d+)$/.exec(role)

  if (!m) {
    return ''
  }

  const n = Number(m[2])

  if (m[1] === 'K') {
    return `${slotFg(0)}${slotBg(n)}`
  }

  return `${m[1] === 'B' ? B : ''}${slotFg(n)}`
}

function sceneTabs(line: Line | undefined, col: number, room: number, view: Seen, accent: string): void {
  const at = SCENES.indexOf(sceneAt(view.scene))

  const strip = SCENES.flatMap((scene, i): Part[] => [
    ...(i ? ([['  ', '']] as Part[]) : []),
    [scene.name, i === at ? B + accent : D, undefined, { kind: 'scene', scene: i }],
  ])

  const fits = partsWidth(strip) <= room
  line?.run(
    col,
    fits
      ? strip
      : [
          [sceneAt(view.scene).name, B + accent],
          [`  ${at + 1}/${SCENES.length}`, D],
        ],
  )
}

function specimen(
  lines: Line[],
  row: number,
  col: number,
  sw: number,
  maxRow: number,
  view: Seen,
  accent: string,
): void {
  const { ansi, cursor } = view.colors
  sceneTabs(lines[row - 2], col, sw, view, accent)
  let cw = sw < WIDE ? 3 : 4

  if (sw >= 56) {
    cw = Math.min(7, Math.floor((sw + 1) / 8) - 1)
  }

  let c = col

  for (let i = 0; i < 8; i++) {
    c = (lines[row]?.put(c, '▀'.repeat(cw), fg(ansi[i] ?? cursor) + bg(ansi[i + 8] ?? cursor)) ?? c) + 1
  }

  let r = row + 2

  for (const text of sceneAt(view.scene).lines) {
    const parts = sceneParts(text, sw)

    if (!parts) {
      continue
    }

    if (r > maxRow) {
      return
    }

    lines[r]?.run(
      col,
      parts.map(([t, role]): Part => [t, roleSgr(role, view)]),
    )
    r++
  }
}

function tagLines(tags: string[], room: number, most: number): string[] {
  let last: string[] = []
  const out: string[][] = [last]

  for (const tag of tags) {
    if (last.length === 0 || width([...last, tag].join('  ')) <= room) {
      last.push(tag)
    } else if (out.length < most) {
      last = [tag]
      out.push(last)
    } else {
      break
    }
  }

  let kept = out.reduce((n, line) => n + line.length, 0)

  while (kept < tags.length && last.length > 0 && width([...last, `+${tags.length - kept}`].join('  ')) > room) {
    last.pop()
    kept--
  }

  if (kept < tags.length) {
    last.push(`+${tags.length - kept}`)
  }

  return out.flatMap((line) => (line.length > 0 ? [line.join('  ')] : []))
}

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

function credits(lines: Line[], row: number, mark: number, at: number, end: number, view: Seen, accent: string): void {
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

function details(lines: Line[], row: number, col: number, room: number, maxRow: number, view: Seen): void {
  const info = view.info
  const tile = view.tiles[view.focus]

  if (!info || !tile) {
    return
  }

  const shown = view.shown?.id === tile.key ? view.shown : undefined
  const at = col + 12
  const text = Math.max(12, room - 12)

  const file = [
    `${tile.width}×${tile.height}${info.ext ? ` ${info.ext.toUpperCase()}` : ''}`,
    ...(shown && shown.bytes > 0 ? [megabytes(shown.bytes)] : []),
  ].join(SEP)

  const rated = [info.rating ?? '—', tile.score > 0 ? `★${tile.score}` : '', info.posted ?? '']
    .filter(Boolean)
    .join(SEP)

  const tagRows = (tags: string[], most: number): Part[][] =>
    tags.length > 0 ? tagLines(tags, text, most).map((line): Part[] => [[line, '']]) : [[['—', D]]]

  const said: [string, Part[][]][] = [
    ['Characters', tagRows(info.characters, 2)],
    ['Work', tagRows(info.series, 1)],
    ['Tags', tagRows(info.tags, 3)],
    ['Rating', [[[rated, rated === '—' ? D : '']]]],
    ['File', [[[file, ''], ...(shown ? ([['  ', '']] as Part[]) : []), ...(shown ? transparent(shown) : [])]]],
    ['Uploader', [[info.uploader ? [info.uploader, ''] : ['—', D]]]],
  ]

  let r = row

  for (const [label, values] of said) {
    if (r + values.length - 1 > maxRow) {
      return
    }

    lines[r]?.put(col, label, D)

    for (const parts of values) {
      lines[r]?.run(at, parts)
      r++
    }
  }
}

const TUNE_WIDE = 44
const TUNE_WIDEST = 64
const TUNE_BESIDE = SAMPLE_REACH + TUNE_WIDE + 4
const TUNE_PER_ROW = TILE.cols / TILE.rows
const TUNE_THUMB = Math.round(TUNE_PER_ROW * STRIP.rows)
const ROUND = ['╭', '─', '╮', '│', '╰', '╯'] as const
const HEAVY = ['┏', '━', '┓', '┃', '┗', '┛'] as const

interface TuneView extends Pick<FindView, 'tune' | 'untuned' | 'coloring' | 'fill'> {
  edge: Edge
  picked: boolean
  blocks: EdgeBlocks
  tuning?: TunePanel
}

export function edgePicked(view: Pick<FindView, 'sticker' | 'stickerDefault' | 'shown'>): boolean {
  return view.sticker !== view.stickerDefault || view.shown?.cut === 'off'
}

function tunedField(view: TuneView, field: number): boolean {
  const { tune, untuned } = view

  return field === TUNE.size
    ? tune.size !== untuned.size
    : field === TUNE.position
      ? tune.at !== untuned.at
      : field === TUNE.opacity && tune.opacity !== untuned.opacity
}

function opacityText(opacity: number): string {
  return opacity.toFixed(2)
}

interface PanelDrawn {
  spun: boolean
  sourced: boolean
}

function tunePanel(
  lines: Line[],
  images: Placement[],
  top: number,
  left: number,
  wide: number,
  rows: number,
  view: Seen,
  accent: string,
): PanelDrawn {
  const tall = rows - top >= 24
  const head = top + 1
  const r0 = top + (tall ? STRIP.rows + 5 : 2)
  const col = left + 2
  const end = left + wide - 3
  const tuning = view.mode.on === 'tune' ? view.mode : undefined
  const onLinks = linkFocus(view) !== undefined
  const browsing = tuning === undefined && !onLinks
  const sourced = r0 + 13 < rows - 2

  for (let r = head; r < r0 + 8; r++) {
    lines[r]?.put(left + 1, ' '.repeat(wide - 2))
  }

  frameBox(lines, top, left, r0 + 9 - top, wide, onLinks ? D : accent)
  lines[top]?.run(left + 2, [[' Picture ', onLinks ? D : B + accent]])

  if (sourced) {
    for (let r = r0 + 10; r < r0 + 13; r++) {
      lines[r]?.put(left + 1, ' '.repeat(wide - 2))
    }

    frameBox(lines, r0 + 9, left, 5, wide, onLinks ? accent : D)
    lines[r0 + 9]?.run(left + 2, [[' Source ', onLinks ? B + accent : D]])
    credits(lines, r0 + 10, col, col + TUNE_VALUE_AT, end, view, accent)
  }

  lines[top]?.right(end + 1, [[` ${clip(view.palette, wide - 16)} `, accent]])

  if (browsing) {
    lines[head]?.put(col, MARKS.focus, accent, undefined, { kind: 'field', field: -1 })
  }

  lines[head]?.put(col + 2, 'Pictures', browsing ? B : D, undefined, { kind: 'field', field: -1 })
  lines[head]?.right(end + 1, [[`${view.focus + 1}/${view.tiles.length}`, D]])
  let spun = false

  if (tall) {
    const fit = stripFit(view.tiles.length, TUNE_PER_ROW, end - col)

    for (let r = head + 1; r <= head + STRIP.rows + 2; r++) {
      lines[r]?.mark(col, end - col + 1, { kind: 'field', field: -1 })
    }

    const over = findHovers(view, { kind: 'tile', index: 0 }) ? view.pointer : undefined
    const shown = pictureStrip(lines, images, head, col, view.tiles, view.focus, fit, browsing, accent, over)

    const tile = view.tiles[view.focus]

    const lap = frameCells(fit.cols, fit.rows)

    if (tile && pictureBusy(view, tile.key, lap) && (redrawing(view, tile.key, lap) || loaderFade(view) > 0)) {
      frameSpinner(lines, head + 1, shown, fit, beat(view), accent)
      spun = true
    }
  }

  tuneRows(
    lines,
    r0,
    col,
    end,
    {
      tune: view.tune,
      untuned: view.untuned,
      coloring: view.coloring,
      edge: view.shown?.outline ?? 'whole',
      picked: edgePicked(view),
      blocks: view.shown?.blocks ?? {},
      fill: view.fill,
      ...(tuning ? { tuning } : {}),
    },
    accent,
  )

  return { spun, sourced }
}

function frameEdge(w: number, h: number): [number, number, string][] {
  const [topLeft, across, topRight, side, bottomLeft, bottomRight] = HEAVY

  return [
    ...Array.from({ length: w }, (_, c): [number, number, string] => [
      0,
      c,
      c === 0 ? topLeft : c === w - 1 ? topRight : across,
    ]),
    ...Array.from({ length: h - 2 }, (_, r): [number, number, string] => [r + 1, w - 1, side]),
    ...Array.from({ length: w }, (_, c): [number, number, string] => [
      h - 1,
      w - 1 - c,
      c === 0 ? bottomRight : c === w - 1 ? bottomLeft : across,
    ]),
    ...Array.from({ length: h - 2 }, (_, r): [number, number, string] => [h - 2 - r, 0, side]),
  ]
}

function frameSpinner(lines: Line[], row: number, col: number, fit: StripFit, tick: number, accent: string): void {
  const edge = frameEdge(fit.cols + 2, fit.rows + 2)
  const tip = (tick * STRIP.step) % edge.length

  edge.forEach(([down, across, glyph], i) => {
    lines[row + down]?.put(col + across, glyph, (orbitLit(i, tip, edge.length) ? B : D) + accent)
  })
}

export function drawnFrameSpinner(
  fit: StripFit,
  tick: number,
  cols: number,
  rows: number,
  row: number,
  col: number,
): string[] {
  const lines = Array.from({ length: rows }, () => new Line(cols))
  frameSpinner(lines, row, col, fit, tick, open('accent'))

  return lines.map((line) => line.render())
}

function pictureStrip(
  lines: Line[],
  images: Placement[],
  head: number,
  col: number,
  tiles: readonly Pick<Tile, 'thumb'>[],
  focus: number,
  fit: StripFit,
  lit: boolean,
  accent: string,
  over?: { row: number; col: number },
): number {
  const { show, cols: thumb, rows } = fit
  const first = stripFirst(focus, tiles.length, show)
  const pitch = thumb + STRIP.gap

  for (let i = 0; i < show && first + i < tiles.length; i++) {
    const x = col + i * pitch
    const current = first + i === focus
    const path = tiles[first + i]?.thumb

    const hovered =
      over !== undefined && over.row > head && over.row <= head + rows + 2 && over.col >= x && over.col <= x + thumb + 1

    const sgr = current ? (lit ? B + accent : D) : hovered ? accent : D

    frameBox(lines, head + 1, x, rows + 2, thumb + 2, sgr, current ? HEAVY : ROUND)

    for (let r = head + 1; r <= head + rows + 2; r++) {
      lines[r]?.mark(x, thumb + 2, { kind: 'tile', index: first + i })
    }

    if (path) {
      images.push({ id: STRIP_ID + i, path, row: head + 2, col: x + 1, cols: thumb, rows, z: -1 })
    }
  }

  return col + (focus - first) * pitch
}

export function drawnPictureStrip(
  count: number,
  focus: number,
  perRow: number,
  cols: number,
  rows: number,
  head: number,
  col: number,
  end: number,
): string[] {
  const lines = Array.from({ length: rows }, () => new Line(cols))
  const tiles = Array.from({ length: count }, () => ({}))
  pictureStrip(lines, [], head, col, tiles, focus, stripFit(count, perRow, end - col), true, open('accent'))

  return lines.map((line) => line.render())
}

export function drawnTuneRows(
  view: TuneView,
  cols: number,
  rows: number,
  r0: number,
  col: number,
  end: number,
): string[] {
  const lines = Array.from({ length: rows }, () => new Line(cols))
  tuneRows(lines, r0, col, end, view, open('accent'))

  return lines.map((line) => line.render())
}

function tuneRows(lines: Line[], r0: number, col: number, end: number, view: TuneView, accent: string): void {
  const track = tuneTrack(col, end)
  const lo = TUNE_SIZE_LEAST
  const hi = Math.max(TUNE_SIZE_WHOLE, view.fill ?? 0)
  const valueAt = col + TUNE_VALUE_AT

  for (const [k, { label, row }] of TUNE_ROWS.entries()) {
    const r = r0 + row
    const on = view.tuning?.field === k
    const style = on ? B : D

    if (on) {
      lines[r]?.put(col, MARKS.focus, accent, undefined, { kind: 'field', field: k })
    }

    lines[r]?.put(col + 2, label, style, undefined, { kind: 'field', field: k })

    if (k === TUNE.colors) {
      choiceRow(lines[r], valueAt, TUNE_COLORINGS, view.coloring, on, (coloring) => ({ kind: 'coloring', coloring }))

      continue
    }

    if (k === TUNE.edge) {
      choiceRow(lines[r], valueAt, TUNE_EDGES, view.edge, on, (edge) => ({ kind: 'edge', edge }), view.blocks)

      if (view.picked) {
        lines[r]?.put(end, '↺', on ? B + accent : D)
      }

      continue
    }

    let value: string

    if (k === TUNE.position) {
      for (let i = 1; i <= 9; i++) {
        const here = i === view.tune.at
        const line = lines[r - 1 + Math.floor((i - 1) / 3)]
        const at = valueAt + ((i - 1) % 3) * 3
        line?.mark(at - 1, 3, { kind: 'place', at: i })
        line?.put(at, here ? '■' : MARKS.spot, here ? B + accent : D, undefined, { kind: 'place', at: i })
      }

      value = POSITIONS[view.tune.at - 1] ?? 'center'
    } else {
      let knob: number

      if (k === TUNE.size) {
        const { size } = view.tune
        knob = size === 'fill' ? track - 1 : Math.floor(((size - lo) * (track - 1)) / (hi - lo + 1))
        value = size === 'fill' ? 'fill' : `${size}%`
      } else {
        knob = Math.floor((Math.round(view.tune.opacity * 100) * (track - 1)) / 100)
        value = opacityText(view.tune.opacity)
      }

      knob = Math.max(0, Math.min(track - 1, knob))
      lines[r]?.run(valueAt, [
        ['━'.repeat(knob), accent],
        [MARKS.on, B],
        ['─'.repeat(track - 1 - knob), D, undefined, { kind: 'track', field: k }],
      ])
      lines[r]?.mark(valueAt, track, { kind: 'track', field: k })
    }

    lines[r]?.right(end - 1, [[value, style]])

    if (tunedField(view, k)) {
      lines[r]?.put(end, '↺', on ? B + accent : D)
    }
  }
}

function choiceRow<T extends string>(
  line: Line | undefined,
  from: number,
  choices: readonly (readonly [T, string])[],
  held: T,
  on: boolean,
  spot: (choice: T) => FindSpot,
  blocks: Partial<Record<T, EdgeBlock>> = {},
): void {
  let at = from

  for (const [choice, word] of choices) {
    const sgr = choice !== held ? (blocks[choice] ? D + open('strike') : D) : on ? open('pill') : B
    at = (line?.put(at, ` ${word} `, sgr, undefined, spot(choice)) ?? at) + 1
  }
}

function frameBox(
  lines: (Line | undefined)[],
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

function installMark(view: Seen, key: number): Part[] {
  const at = view.queue.indexOf(key)

  if (at === 0) {
    return [[`${spin(view)} `, WARN]]
  }

  if (at > 0) {
    return [[`${MARKS.queued} `, WARN]]
  }

  return view.installed.includes(key) ? [['✓ ', OK]] : []
}

function installState(view: Seen, key: number): Part[] {
  const at = view.queue.indexOf(key)

  if (at === 0) {
    return [[`${SEP}${spin(view)} ${say.installing()}`, WARN]]
  }

  return at > 0 ? [[`${SEP}${MARKS.queued} ${say.queued()}`, WARN]] : []
}

function badge(view: Seen, label = view.site, ansi = view.siteAnsi): Part {
  return [` ${label} `, lit(ansi)]
}

function named(key: number): string {
  return `${SITES[Math.floor(key / KEY_SPAN)]?.name ?? 'local'} ${key % KEY_SPAN}`
}

function mention(text: string, key: number, sgr: string): Part[] {
  const site = SITES[Math.floor(key / KEY_SPAN)]
  const ref = named(key)
  const at = text.indexOf(ref)

  if (!site || at === -1) {
    return [[text, sgr]]
  }

  const parts: Part[] = [
    [text.slice(0, at), sgr],
    ...reference(ref, sgr, site.pageUrl(key % KEY_SPAN), siteColor(site.ansi)),
    [text.slice(at + ref.length), sgr],
  ]

  return parts.filter(([part]) => part !== '')
}

function tabs(line: Line, cols: number, view: Seen): void {
  const strip = [undefined, ...SITES].flatMap((site, i): Part[] => {
    const name = site?.name ?? 'all'
    const label = `${name}${site?.moved ? '*' : ''}`
    const needed = site !== undefined && unsigned(site)
    const current = name === view.site
    const [text, sgr] = current ? badge(view, needed ? `${label} ${MARKS.needed}` : label) : [` ${label} `, D]
    const spot = { kind: 'site', tab: i } as const

    const tab: Part[] = [
      [text, sgr, undefined, spot],
      ...(needed && !current ? [[`${MARKS.needed} `, WARN, undefined, spot] satisfies Part] : []),
    ]

    return i ? [[' ', ''], ...tab] : tab
  })

  const fits = partsWidth(strip) <= cols
  line.run(0, fits ? strip : [badge(view)])
}

function tagRow(line: Line, cols: number, view: Seen, accent: string): void {
  if (view.chips.length === 0) {
    return
  }

  const parts: Part[] = [['tags ', D]]
  let used = width('tags ')
  let left = view.chips.length

  for (const [i, chip] of view.chips.entries()) {
    const text = ` ${i + 1} ${chip.name} `

    if (used + width(text) + 1 > cols - 2) {
      break
    }

    parts.push([text, chip.on ? `${open('reverse')}${accent}` : D, undefined, { kind: 'chip', index: i }], [' ', ''])
    used += width(text) + 1
    left--
  }

  if (left > 0) {
    parts.push([`+${left}`, D])
  }

  line.run(0, parts)
}

function shelf(lines: Line[], images: Placement[], cols: number, view: Seen, accent: string): void {
  lines[GRID_TOP - 1]?.put(0, '─'.repeat(cols - 1), D)
  const head = lineAt(lines, HELD.top - 1)
  const fit = heldFit(cols)
  const shown = view.held.length > fit ? Math.max(0, fit - 1) : view.held.length

  for (const [i, held] of view.held.slice(0, shown).entries()) {
    const x = i * HELD.pitch
    const sgr = held.up ? B : ''
    head.run(
      x + 1,
      held.page
        ? reference(String(held.id), sgr, held.page, siteColor(held.ansi))
        : [
            ['● ', siteColor(held.ansi)],
            [String(held.id), sgr],
          ],
    )

    if (held.up) {
      for (let r = 0; r < HELD.rows; r++) {
        lines[HELD.top + r]?.put(x, MARKS.gutter, accent)
      }
    }

    if (held.thumb) {
      images.push({
        id: HELD_ID + i,
        path: held.thumb,
        row: HELD.top,
        col: x + 1,
        cols: HELD.cols,
        rows: HELD.rows,
        z: -1,
      })
    }
  }

  if (shown < view.held.length) {
    head.put(shown * HELD.pitch + 1, `+${view.held.length - shown}`, D)
  }
}

function query(line: Line, cols: number, view: Seen, accent: string): void {
  if (view.query) {
    const c = line.run(0, [
      ['⌕ ', accent],
      [view.query.text, ''],
      ['█', accent],
    ])

    if (!view.query.text) {
      line.put(c, capped(`${SEP}${say.queryAsk()}${view.tag ? SEP : ''}`) + view.tag, D)
    }

    return
  }

  const c = line.run(0, [
    ['⌕ ', accent, undefined, { kind: 'query' }],
    [view.tag || capped(say.noTagYet()), view.tag ? '' : D, undefined, { kind: 'query' }],
  ])

  const allowed = BLOCKS.filter((block) => !view.block.includes(block))
  const skipped = SITES.filter((site) => !view.enabled.includes(site.name)).map((site) => site.name)

  const state = [
    view.preset,
    ...(view.solo ? [say.stateSolo()] : []),
    view.order,
    ...(view.rating.join('+') === 'safe' ? [] : [view.rating.join('+')]),
    ...(allowed.length > 0 ? [say.stateAllows(allowed.join('+'))] : []),
    ...(view.narrow.size > 0 ? [say.stateMinSize(view.narrow.size)] : []),
    ...(view.narrow.score > 0 ? [say.stateMinScore(view.narrow.score)] : []),
    ...(view.narrow.png ? [say.statePng()] : []),
    ...(view.hide.length + view.hideTags.length > 0
      ? [say.stateHides([...view.hide, ...view.hideTags].join('+'))]
      : []),
    ...(skipped.length > 0 ? [say.stateAllSkips(skipped.join('+'))] : []),
  ]

  line.put(c, `  ${state.join('  ')}`, D)

  if (view.total > 0 || !view.hunt) {
    const counter: Part[] = [[`${view.tiles.length}/${view.checked}`, '']]

    if (view.checked < view.total) {
      counter.push([say.ofTotal(view.total), D])
    }

    line.right(cols, counter)
  }
}

function transparent(shown: Shown): Part[] {
  if (shown.cut === 'on') {
    return [[`${say.cutOut()}${SEP}${say.percentTransparent(shown.clear)}`, OK]]
  }

  if (shown.cut === 'off') {
    return [[say.opaqueCutsWithX(), WARN]]
  }

  if (shown.cut === 'failed') {
    return [[`${say.opaque()}${SEP}${say.noCutOut()}`, WARN]]
  }

  return [shown.clear > 0 ? [say.percentTransparent(shown.clear), OK] : [say.opaque(), WARN]]
}

function where(view: Seen): string {
  return view.site === 'all' ? say.anySite() : view.site
}

function queuedCount(view: Seen): string {
  return view.queue.length > 1 ? `${SEP}${say.queuedCount(view.queue.length - 1)}` : ''
}

function failedOn(view: Seen, key: number): boolean {
  return view.work?.step === 'failed' && view.work.key === key
}

function status(view: Seen, loading?: Part, spun = false): Part[] | undefined {
  const { work } = view
  const [installing] = view.queue

  if (view.hint) {
    return [[view.hint, OK]]
  }

  if (view.notice) {
    return [[view.notice.text, TONED[view.notice.tone]]]
  }

  if (work?.step === 'failed') {
    return [[say.failedRetry(work.reason, cap('enter')), TONED.error]]
  }

  const behind = installing === undefined ? '' : `${SEP}${say.installing()}${queuedCount(view)}`

  if (view.waiting !== undefined) {
    return [[`${say.slowDown(view.slow ?? view.site)}${SEP}${say.waitSeconds(view.waiting)}${behind}`, WARN]]
  }

  if (work?.step === 'fetch') {
    return mention(
      `${spin(view)} ${say.fetching(named(work.key))}${SEP}${progress(work.got, work.size)}${behind}`,
      work.key,
      WARN,
    )
  }

  if (work?.step === 'cut' && !spun) {
    return mention(`${spin(view)} ${say.cuttingOut(named(work.key))}${behind}`, work.key, WARN)
  }

  if (work?.step === 'prepare' && !spun) {
    return mention(`${spin(view)} ${say.preparing(named(work.key))}${behind}`, work.key, WARN)
  }

  if (installing !== undefined) {
    const closing = layerOf(view).on === 'closing' ? `${SEP}${say.closesWhenDone()}` : ''

    return mention(
      `${spin(view)} ${say.installingTo(view.palette, named(installing))}${queuedCount(view)}${closing}`,
      installing,
      WARN,
    )
  }

  if (loading) {
    return [loading]
  }

  if (view.saved) {
    return mention(view.saved.text, view.saved.key, OK)
  }

  if (view.note) {
    return [[view.note, D]]
  }

  return undefined
}

function stageLabel(view: Seen): string {
  if (view.hunt?.step === 'rank') {
    return say.ranking()
  }

  if (view.hunt?.step === 'check') {
    return view.preset === 'cutouts' ? say.checkingPng() : say.loadingPreviews()
  }

  return say.fetchingPosts()
}

function stageCount(view: Seen, gap: string): string {
  return view.hunt?.step === 'rank' ? `${gap}${view.hunt.done}/${view.hunt.total}` : ''
}

function bar(line: Line | undefined, x: number, w: number, view: Seen, k: number, ratio?: number): void {
  const { background, cursor, selection } = view.colors
  const fillTo = ratio === undefined ? -1 : Math.round(w * ratio)
  const seg = Math.max(6, Math.round(w * 0.22))
  const u = (beat(view) % (SWEEP * 2)) / SWEEP
  const from = Math.round((w - seg) * (0.5 - 0.5 * Math.cos(Math.PI * (u < 1 ? u : 2 - u))))
  const on = mix(background, cursor, k)
  const off = mix(background, mix(selection, background, 0.15), k)

  const cells = Array.from({ length: w }, (_, i) => {
    const color = (fillTo >= 0 ? i < fillTo : i >= from && i < from + seg) ? on : off

    return i === 0 || i === w - 1 ? mix(color, background, 0.55) : color
  })

  let start = 0

  for (let i = 1; i <= w; i++) {
    const first = cells[start]

    if (first !== undefined && (i === w || cells[i] !== first)) {
      line?.put(x + start, ' '.repeat(i - start), bg(first))
      start = i
    }
  }
}

function loaderFade(view: Seen): number {
  return view.loaderFrom === undefined ? 0 : Math.min(1, (beat(view) - view.loaderFrom) / FADE)
}

function loader(lines: (Line | undefined)[], top: number, height: number, room: number, view: Seen): void {
  const { background, foreground } = view.colors
  const k = loaderFade(view)
  const row0 = top + (height >= 5 ? Math.floor((height - 5) / 2) : 0)
  lines[row0]?.center(room, [
    [stageLabel(view), B + fg(mix(background, foreground, k))],
    [stageCount(view, '  '), fg(mix(background, mix(foreground, background, 0.45), k))],
  ])
  const w = Math.min(BAR, room - 8)
  const ratio = view.hunt?.step === 'rank' ? view.hunt.done / view.hunt.total : undefined
  bar(lines[row0 + (height >= 3 ? 2 : 1)], Math.floor((room - w) / 2), w, view, k, ratio)

  if (height < 5) {
    return
  }

  lines[row0 + 4]?.center(
    room,
    view.sites.flatMap(({ name, arrived }, i): Part[] => [
      ...(i ? ([['    ', fg(mix(background, foreground, 0.25 * k))]] as Part[]) : []),
      [name, fg(mix(background, arrived ? mix(foreground, background, 0.2) : foreground, arrived ? k : 0.32 * k))],
    ]),
  )
}

function redrawing(view: Seen, key: number, lap = frameCells(TUNE_THUMB, STRIP.rows)): boolean {
  const { redraw } = view

  return redraw?.key === key && (!redraw.done || view.beat - redraw.from < lap / STRIP.step)
}

function pictureBusy(view: Seen, key: number, lap?: number): boolean {
  const { work } = view

  return redrawing(view, key, lap) || (view.shown?.id !== key && work?.key === key && work.step !== 'failed')
}

function rail(lines: Line[], cols: number, view: Seen, height: number, content: number, accent: string): void {
  if (content <= height) {
    return
  }

  const size = Math.max(1, Math.round((height * height) / content))
  const at = Math.max(0, Math.min(height - size, Math.round((view.scroll * height) / content)))

  for (let r = 0; r < height; r++) {
    const on = r >= at && r < at + size
    lines[GRID_TOP + r]?.put(cols - 1, on ? '┃' : '│', on ? accent : D)
  }
}

function loading(view: Seen, waiting: boolean, shown: Tile[]): Part | undefined {
  if (waiting) {
    return [`${spin(view)} ${stageLabel(view)}${stageCount(view, SEP)}`, D]
  }

  const due = shown.filter((tile) => !tile.missing)
  const ready = due.filter((tile) => tile.thumb).length

  return ready < due.length ? [`${spin(view)} ${say.loadingThumbnails()}${SEP}${ready}/${due.length}`, D] : undefined
}

function gridKeys(line: Line, cols: number, used: number, view: Seen): void {
  const hints: [string, string][] = [
    ['space', 'unfold'],
    ['o', 'open'],
    ...(view.chips.length > 0 ? ([['1-9', 'tags']] as [string, string][]) : []),
    ['c', 'cutouts'],
    ['a', 'filters'],
    ['pgup', 'page'],
  ]

  const partsOf = (shown: [string, string][]) =>
    shown.flatMap(([k, l], i): Part[] => [
      ...(i > 0 ? ([['   ', '']] as Part[]) : []),
      [cap(k), B, undefined, keyed(k)],
      [` ${l}`, D, undefined, keyed(k)],
    ])

  while (hints.length > 0 && partsWidth(partsOf(hints)) > cols - used - 3) {
    hints.pop()
  }

  if (hints.length > 0) {
    line.right(cols, partsOf(hints))
  }
}

function grid(
  lines: Line[],
  images: Placement[],
  tiles: Zone<FindSpot>[],
  cols: number,
  rows: number,
  view: Seen,
  accent: string,
): boolean {
  const { perRow, rowsVis, height } = gridLayout(cols, rows)
  query(lineAt(lines, 0), cols, view, accent)
  tabs(lineAt(lines, 1), cols, view)
  tagRow(lineAt(lines, 2), cols, view, accent)
  shelf(lines, images, cols, view, accent)
  const inside = lines.map((line, r) => (r >= GRID_TOP && r < GRID_TOP + height ? line : undefined))
  const first = Math.floor(view.scroll / TILE.height)
  const last = Math.floor((view.scroll + height - 1) / TILE.height)
  const shown: Tile[] = []

  for (let t = first; t <= last; t++) {
    const r0 = GRID_TOP + t * TILE.height - view.scroll

    for (let c = 0; c < perRow; c++) {
      const i = t * perRow + c
      const c0 = c * TILE.pitch
      const tile = view.tiles[i]

      if (!tile) {
        continue
      }

      shown.push(tile)
      const seen = Math.max(r0, GRID_TOP)
      const ends = Math.min(r0 + TILE.height, GRID_TOP + height)

      if (ends > seen) {
        tiles.push({
          row: seen,
          col: c0,
          width: TILE.pitch - 1,
          height: ends - seen,
          target: { kind: 'tile', index: i },
          hot: true,
        })
      }

      const on = i === view.focus
      const at = view.pointer

      const over =
        findHovers(view, { kind: 'tile', index: i }) &&
        at !== undefined &&
        at.row >= seen &&
        at.row < ends &&
        at.col >= c0 &&
        at.col < c0 + TILE.pitch - 1

      if (on) {
        frameBox(inside, r0, c0, TILE.height, TILE.pitch - 1, accent)
      } else if (over) {
        frameBox(inside, r0, c0, TILE.height, TILE.pitch - 1, D)
      }

      const top = r0 + 1
      const from = Math.max(top, GRID_TOP)
      const to = Math.min(top + TILE.rows, GRID_TOP + height)

      if (tile.thumb && to > from) {
        images.push({
          id: tile.key,
          path: tile.thumb,
          row: from,
          col: c0 + 1,
          cols: TILE.cols,
          rows: to - from,
          ...(to - from < TILE.rows ? { crop: from - top } : {}),
          z: -1,
        })
      } else if (tile.missing) {
        const middle = top + Math.floor(TILE.rows / 2)

        if (middle >= from && middle < to) {
          inside[middle]?.put(c0 + 1 + Math.floor((TILE.cols - width(NO_PREVIEW)) / 2), NO_PREVIEW, D)
        }
      }

      const row: Part[] = [
        ...installMark(view, tile.key),
        ...(tile.page || view.site !== 'all'
          ? reference(String(tile.id), on || over ? B : '', tile.page || undefined, siteColor(tile.siteAnsi))
          : ([
              ['● ', siteColor(tile.siteAnsi)],
              [String(tile.id), on || over ? B : ''],
            ] as Part[])),
        [' ', ''],
        dims(tile),
      ]

      const room = TILE.cols - (tile.mates.length > 0 ? 1 : 0)
      inside[r0 + 10]?.run(
        c0 + 1,
        partsWidth(row) > room
          ? row.map(([text, sgr, link, spot]): Part => [text.replace(/^(\S) $/, '$1'), sgr, link, spot])
          : row,
      )

      if (tile.mates.length > 0) {
        inside[r0 + 10]?.put(c0 + TILE.cols, '≈', accent)
      }

      inside[r0 + 11]?.put(c0 + 1, tile.artist ? unqualified(tile.artist, true).slice(0, TILE.cols - 8) : '—', D)
      const marks: Part[] = []

      if (tile.score > 0) {
        marks.push([`★${tile.score}`, D])
      }

      if (tile.variants > 1) {
        marks.push([` ×${tile.variants}`, accent])
      }

      if (marks.length > 0) {
        inside[r0 + 11]?.right(c0 + TILE.cols + 1, marks)
      }
    }
  }

  const filled = Math.ceil(view.tiles.length / perRow) * TILE.height
  rail(lines, cols, view, height, filled, accent)
  const below = Math.max(GRID_TOP, GRID_TOP + filled - view.scroll)
  const room = GRID_TOP + height - below
  const waiting = view.hunt !== undefined && room >= 2

  if (waiting) {
    loader(inside, below, room, cols - 1, view)
  }

  const quiet = view.hunt !== undefined && view.tiles.length === 0
  const stage = loading(view, waiting, shown)
  const used = noteLine(lines, rows, cols, status(view, stage))
  const above = view.top * perRow
  const more = view.tiles.length - (view.top + rowsVis) * perRow
  const scroll = [...(above > 0 ? [moreOf(-1, above)] : []), ...(more > 0 ? [moreOf(1, more)] : [])].join('   ')

  if (scroll && used + width(scroll) <= cols) {
    lines[rows - 2]?.put(used, scroll, D)
  }

  if (view.keyed && !quiet && !view.query) {
    gridKeys(lineAt(lines, rows - 2), cols, used + width(scroll), view)
  }

  if (!view.hunt && view.tiles.length === 0 && !view.notice && view.tag) {
    lines[GRID_TOP + 1]?.put(
      0,
      view.preset === 'cutouts'
        ? say.noCutouts(view.tag, where(view), cap('tab'), view.nextSite)
        : say.noPosts(view.tag, where(view), cap('tab'), view.nextSite),
      D,
    )
  }

  const closing = layerOf(view).on === 'closing'
  const tip = need(TIPS[Math.floor(beat(view) / TIP_BEATS) % TIPS.length], 'a tip')

  const tipParts: Part[] = [
    [say.tipLead(), D],
    [cap(tip), B],
    [` ${say.tip(tip)}`, D],
  ]

  if (view.query && !closing) {
    foot(lineAt(lines, rows - 1), cols, {
      badge: `${PICTURE} (TAG)`,
      keys: [
        ...(view.query.suggest ? ([['↑↓', 'pick']] as [string, string][]) : []),
        ['enter', 'search'],
        ['ctrl+v', 'paste'],
      ],
      right: ['esc', 'back'],
    })

    return waiting
  }

  foot(lineAt(lines, rows - 1), cols, {
    badge: SEARCH_BADGE,
    ...(quiet && !closing ? { lead: tipParts } : {}),
    keys:
      closing || quiet
        ? []
        : [
            ['←↑↓→', 'move'],
            ['enter', 'try on'],
            ['tab', 'site'],
            ['ctrl+v', 'paste'],
            ['s', 'settings'],
            ['/', 'search'],
            ['?', 'keys'],
          ],
    right: closing ? undefined : ['esc', 'back'],
  })

  return waiting
}

function trial(lines: Line[], images: Placement[], cols: number, rows: number, view: Seen, accent: string): void {
  const tile = view.tiles[view.focus]

  if (!tile) {
    return
  }

  const shown = view.shown?.id === tile.key ? view.shown : undefined

  const meta: Part[] = [
    badge(view, tile.site, tile.siteAnsi),
    ['  ', ''],
    ...reference(String(tile.id), B, tile.page || undefined, siteColor(tile.siteAnsi)),
    ['  ', ''],
    dims(tile),
    ...installState(view, tile.key),
  ]

  if (tile.score > 0) {
    meta.push([`${SEP}★${tile.score}`, D])
  }

  if (shown && shown.bytes > 0) {
    meta.push([`${SEP}${megabytes(shown.bytes)}`, D])
  }

  if (shown) {
    meta.push(['  ', ''], ...transparent(shown))

    if (view.coloring === 'original') {
      meta.push([`${SEP}${say.originalColors()}`, D])
    }
  }

  lines[0]?.run(0, meta)

  if (tile.mates.length > 0) {
    lines[0]?.right(cols, [
      ['≈ ', accent],
      [tile.mates.join(' '), D],
    ])
  }

  const beside = cols >= TUNE_BESIDE
  const wide = Math.min(TUNE_WIDEST, cols - SAMPLE_REACH - 4)
  const layer = layerOf(view)
  const tuning = view.mode.on === 'tune' ? view.mode : undefined
  const enter = failedOn(view, tile.key) ? 'try again' : 'install'

  const panel =
    beside || tuning
      ? tunePanel(
          lines,
          images,
          beside ? 1 : 5,
          beside ? cols - 2 - wide : 2,
          beside ? wide : Math.min(cols - 4, 60),
          rows,
          view,
          accent,
        )
      : ({ spun: false, sourced: false } satisfies PanelDrawn)

  const lift = panel.sourced && beside ? 3 : 0

  if (!panel.sourced) {
    credits(lines, 1, 0, 14, cols - 1, view, accent)
  }

  if (view.details && (beside || !tuning)) {
    details(lines, 5 - lift, 2, Math.min(cols - 4, Math.max(48, Math.floor(cols * 0.55))), rows - 3, view)
  } else if (beside || !tuning) {
    specimen(lines, 7 - lift, 2, (beside ? cols - wide - 2 : cols) - 4, rows - 3, view, accent)
  }

  const { spun } = panel

  noteLine(lines, rows, cols, status(view, undefined, spun))

  const laid = shown ?? (view.sketch?.id === tile.key ? view.sketch : view.shown)

  if (laid) {
    images.push({ id: TRY_ID + laid.id, path: laid.path, row: 0, col: 0, cols, rows, z: BELOW_BG, at: view.tune.at })
  }

  if (tuning) {
    foot(lineAt(lines, rows - 1), cols, {
      badge: TRY_BADGE,
      keys: [
        ['↑↓', 'move'],
        ['←→', 'change'],
        ...(tuning.field === TUNE.colors || (tuning.field === TUNE.edge && !edgePicked(view))
          ? []
          : ([['=', 'reset']] as [string, string][])),
        ['+', 'reset all'],
        ...(tuning.field === TUNE.position
          ? ([['1-9', 'place']] as [string, string][])
          : tuning.field === TUNE.colors || tuning.field === TUNE.edge
            ? []
            : ([['shift+←→', 'by 10']] as [string, string][])),
        ['c', 'colors'],
        ...(view.shown?.cut === 'on' || view.shown?.cut === 'off' ? [['x', 'cut out'] as [string, string]] : []),
        ...pictureHint(', .', view),
        ['enter', enter],
      ],
      right: ['esc', 'back'],
    })

    return
  }

  foot(lineAt(lines, rows - 1), cols, {
    badge: TRY_BADGE,
    keys:
      layer.on === 'closing'
        ? []
        : linkFocus(view) !== undefined
          ? [
              ['←→', 'link'],
              ['enter', 'open'],
              ['↑↓', 'move'],
              ['y', 'copy credit'],
              ['?', 'keys'],
            ]
          : [
              ...pictureHint('←→', view),
              ['↑↓', 'move'],
              ['enter', enter],
              ['c', 'colors'],
              ['i', 'details'],
              ...(view.details ? [] : [['shift+←→', 'sample'] as [string, string]]),
              ...(view.shown?.cut === 'on' || view.shown?.cut === 'off' ? [['x', 'cut out'] as [string, string]] : []),
              ['?', 'keys'],
            ],
    right: layer.on === 'closing' ? undefined : ['esc', 'back'],
  })
}

function pictureHint(key: string, view: Seen): [string, string][] {
  return view.tiles.length > 1 ? [[key, `picture ×${view.tiles.length}`]] : []
}

interface Key {
  group: string
  keys: string
  does: string
  more?: string
  press?: string
  onBar?: boolean
}

const OPEN: Key = {
  group: 'Picture',
  keys: 'o',
  does: does.openPage(),
  more: does.openPageMore(),
  press: 'o',
}

const CREDIT: Key = { group: 'Picture', keys: 'y', does: does.copyCredit(), press: 'y' }

const TUNE_KEYS: Key[] = [
  { group: 'Tune', keys: '↑↓', does: does.chooseTuning() },
  { group: 'Tune', keys: '←→', does: does.change() },
  { group: 'Tune', keys: ', .', does: does.choosePicture(), onBar: true },
  { group: 'Tune', keys: 'shift+←→', does: does.changeBy10() },
  { group: 'Tune', keys: '1-9', does: does.placeIt() },
  { group: 'Tune', keys: '=', does: does.resetThis(), press: '=' },
  { group: 'Tune', keys: '+', does: does.resetAll() },
  {
    group: 'Tune',
    keys: 'c',
    does: does.originalOrTinted(),
    more: does.opacityMore(),
    press: 'c',
  },
  { group: 'Tune', keys: 'x', does: does.cutOutOrBack(), press: 'x', onBar: true },
  {
    group: 'Finish',
    keys: 'enter',
    does: does.installIt(),
    more: does.tuningInstallsMore(),
    press: 'enter',
  },
  { group: 'Finish', keys: 'esc', does: does.backToPictures(), press: 'esc' },
]

const KEYS: Record<Mode['on'], Key[]> = {
  tune: TUNE_KEYS,
  grid: [
    { group: 'Move', keys: '←↑↓→ / h j k l', does: does.moveBetween() },
    { group: 'Move', keys: 'pgup  pgdn  home  end', does: does.movePage() },
    { group: 'Picture', keys: 'enter', does: does.tryItOn(), press: 'enter' },
    { group: 'Picture', keys: 'space', does: does.unfoldSet(), press: ' ' },
    OPEN,
    CREDIT,
    {
      group: 'Picture',
      keys: 'ctrl+v / v',
      does: does.ownPicture(),
      more: does.ownPictureGridMore(),
      press: 'v',
    },
    {
      group: 'Search',
      keys: 'tab  shift+tab',
      does: does.switchSite(),
      more: does.siteNames(SITES.map((site) => site.name).join(', ')),
      press: 'tab',
    },
    { group: 'Search', keys: '/', does: does.searchTag(), press: '/' },
    {
      group: 'Search',
      keys: '1-9',
      does: does.turnTag(),
      more: does.tagsRowMore(),
    },
    { group: 'Search', keys: 'c', does: does.cutoutsOrAll(), press: 'c' },
    {
      group: 'Search',
      keys: 's',
      does: does.openSettings(),
      more: does.settingsMore(),
      press: 's',
    },
    {
      group: 'Search',
      keys: 'a',
      does: does.openAdvanced(),
      more: does.advancedMore(),
      press: 'a',
    },
    { group: 'Finish', keys: 'esc', does: does.backToPreview(), press: 'esc' },
  ],
  try: [
    { group: 'Move', keys: '←→ / h l / , .', does: does.choosePicture(), onBar: true },
    {
      group: 'Picture',
      keys: 'enter',
      does: does.installIt(),
      more: does.installQueueMore(),
      press: 'enter',
      onBar: true,
    },
    {
      group: 'Picture',
      keys: '↑↓',
      does: does.moveToTuning(),
      more: does.tuningInstallsMore(),
      onBar: true,
    },
    {
      group: 'Picture',
      keys: 'enter on a link',
      does: does.openLink(),
      more: does.openLinkMore(),
    },
    {
      group: 'Picture',
      keys: 'c',
      does: does.originalOrTinted(),
      more: does.pictureInColorsMore(),
      press: 'c',
      onBar: true,
    },
    {
      group: 'Picture',
      keys: 'x',
      does: does.cutOutOrBack(),
      more: does.cutOutMore(),
      press: 'x',
      onBar: true,
    },
    {
      group: 'Picture',
      keys: 'i',
      does: does.showDetails(),
      more: does.detailsMore(),
      press: 'i',
      onBar: true,
    },
    {
      group: 'Picture',
      keys: 'shift+←→',
      does: does.switchSample(),
      more: SCENES.map((scene) => scene.name).join(', '),
      onBar: true,
    },
    OPEN,
    CREDIT,
    {
      group: 'Picture',
      keys: 'ctrl+v / v',
      does: does.ownPicture(),
      more: does.ownPictureTryMore(),
      press: 'v',
    },
    { group: 'Finish', keys: 'esc', does: does.backToGrid(), press: 'esc', onBar: true },
  ],
}

export const FIND_MARKS: Legend = [
  [MARKS.link, does.legendLink()],
  [MARKS.on, does.legendOwn()],
  [MARKS.gutter, does.legendOnShow()],
  [MARKS.queued, does.legendQueued()],
]

export function findTopics(view: FindView, press: (key: string) => void): Topic[] {
  const cuts = view.shown?.cut === 'on' || view.shown?.cut === 'off'

  return [
    ...KEYS[view.mode.on].map(({ press: key, ...topic }): Topic => {
      const runs = key !== undefined && (key !== 'x' || cuts)

      const run = () => {
        if (key !== undefined) {
          press(key)
        }
      }

      return { ...topic, ...(runs ? { run } : {}) }
    }),
    { group: 'Help', keys: '? / esc', does: does.closeHelp(), run: () => {} },
  ]
}

export const DIGITS = 6
const TEXT_ROOM = 24

export function pageOf(settings: readonly Row[], advanced: boolean): number[] {
  return [...settings.flatMap((row, i) => (Boolean(row.advanced) === advanced ? [i] : [])), settings.length]
}

function lowered(label: string): string {
  return label.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())
}

function pageAbout(settings: readonly Row[], advanced: boolean): string {
  const names = settings.flatMap((row) => (Boolean(row.advanced) === advanced ? [] : [lowered(row.label)]))

  return say.pageAbout(advanced, names.join(', '))
}

export function stepped(choices: readonly string[], value: string, step: 1 | -1): string {
  const at = choices.indexOf(value)

  if (at !== -1) {
    return need(choices[(at + step + choices.length) % choices.length], 'a choice')
  }

  const n = Number(value) || 0
  const next = step > 0 ? choices.find((c) => (Number(c) || 0) > n) : choices.findLast((c) => (Number(c) || 0) < n)

  return next ?? need(choices[step > 0 ? 0 : choices.length - 1], 'a choice')
}

function wrapped(text: string, room: number): string[] {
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

interface Chip {
  text: string
  sgr: string
  choice?: string
}

function ordered(row: Row): string[] {
  if (row.entry !== 'number' || row.choices.includes(row.value)) {
    return row.choices
  }

  const at = row.choices.findIndex((choice) => (Number(choice) || 0) > Number(row.value))

  return at === -1 ? [...row.choices, row.value] : row.choices.toSpliced(at, 0, row.value)
}

function chips(row: Row, focused: boolean, typing: string | undefined, ansi: number): Chip[] {
  const glow = lit(ansi)
  const typed = focused && typing !== undefined

  if (row.entry === 'text') {
    const text = typed ? `${typing}█` : row.value || 'none'

    return [{ text: ` ${text} `, sgr: typed || (focused && row.value) ? glow : row.value ? '' : D }]
  }

  const on = typed ? [] : row.value.split(' ')

  const out = (typed ? row.choices : ordered(row)).map((choice, k): Chip => {
    const shown = on.includes(choice)
    const under = row.multi && focused && k === row.cursor ? open('under') : ''

    return {
      text: row.multi ? ` ${shown ? '[x]' : '[ ]'} ${choice} ` : ` ${choice} `,
      sgr: shown ? (focused ? `${under}${glow}` : '') : under ? `${under}${D}` : D,
      choice,
    }
  })

  return typed ? [...out, { text: ` ${typing}█ `, sgr: glow }] : out
}

function widest(row: Row): Chip[] {
  if (row.entry === 'text') {
    return [{ text: ' '.repeat(TEXT_ROOM), sgr: '' }]
  }

  const all = row.choices.map((choice) => ({ text: row.multi ? ` [x] ${choice} ` : ` ${choice} `, sgr: '' }))

  return row.entry === 'number' ? [...all, { text: ` ${'0'.repeat(DIGITS)}█ `, sgr: '' }] : all
}

function span(list: Chip[]): number {
  return list.reduce((n, chip) => n + width(chip.text) + 1, 0) - 1
}

function pack(list: Chip[], room: number): Chip[][] {
  const packed: Chip[][] = [[]]
  let used = 0

  for (const chip of list) {
    const shown =
      width(chip.text) > room
        ? {
            ...chip,
            text: ` …${Array.from(chip.text)
              .slice(-(room - 2))
              .join('')}`,
          }
        : chip

    if (used > 0 && used + width(shown.text) > room) {
      packed.push([])
      used = 0
    }

    packed[packed.length - 1]?.push(shown)
    used += width(shown.text) + 1
  }

  return packed
}

function standard(row: Row): string {
  if (row.multi && row.choices.every((choice) => row.default.split(' ').includes(choice))) {
    return say.defaultAll()
  }

  return say.defaultValue(row.default && row.default !== row.multi?.none ? row.default : 'none')
}

function tally(view: Seen, counts: readonly Count[] | undefined): string {
  if (!view.tag) {
    return ''
  }

  if (!counts) {
    return say.counting(view.tag)
  }

  const each = counts.map(({ site, count }) =>
    say.siteCount(site, count === undefined ? say.noCount() : count.toLocaleString('en-US')),
  )

  return say.counts(view.tag, each.join(SEP))
}

function panelKeys(shown: Panel, row: Row | undefined): Foot {
  const page = shown.advanced ? 'basic' : 'advanced'

  if (!row) {
    return {
      keys: [
        ['↑↓', 'setting'],
        ['enter', page],
        ['s', 'save'],
      ],
      right: ['esc', 'cancel'],
    }
  }

  if (shown.typing !== undefined) {
    return {
      keys: [
        ['bksp', 'erase'],
        ['enter', 'done'],
      ],
      right: ['esc', 'cancel'],
    }
  }

  if (row.entry) {
    return {
      keys: [
        ['↑↓', 'setting'],
        ...(row.entry === 'number' ? ([['←→', 'step']] as [string, string][]) : []),
        ['a', page],
        ['enter', 'type'],
        ['s', 'save'],
      ],
      right: ['esc', 'cancel'],
    }
  }

  return {
    keys: [
      ['↑↓', 'move'],
      ['←→', 'change'],
      ['a', page],
      ...(row.multi ? ([['space', 'toggle']] as [string, string][]) : []),
      ['enter', 'save'],
    ],
    right: ['esc', 'cancel'],
  }
}

function panel(lines: Line[], cols: number, rows: number, view: Seen, shown: Panel, accent: string): void {
  const { at } = shown
  const link = view.settings.length
  const label = Math.max(...view.settings.map((row) => width(row.label)))
  const lead = 6 + label
  const said = Math.max(...view.settings.map((row) => width(standard(row))))
  const wanted = lead + Math.max(...view.settings.map((row) => span(widest(row)))) + said + 5
  const w = Math.min(cols - 2, Math.max(48, wanted))
  const room = w - lead - said - 5
  const text = w - 7

  const pages = [false, true].map((advanced) => ({
    advanced,
    rows: pageOf(view.settings, advanced).slice(0, -1),
  }))

  const held = view.settings.map((row) => pack(widest(row), room).length)

  const body = Math.max(
    ...pages.map((page) => page.rows.reduce((n, i) => n + need(held[i], 'the height of a setting'), 0)),
  )

  const aboutRoom = Math.max(
    ...pages.map((page) => wrapped(pageAbout(view.settings, page.advanced), text).length),
    ...view.settings.map((row) => wrapped(row.about, text).length),
  )

  const worst = `${view.tag}: ${SITES.map((site) => say.siteCount(site.name, '0,000,000')).join(SEP)}`

  const countRoom = view.tag
    ? Math.max(wrapped(worst, text).length, wrapped(tally(view, shown.counts), text).length)
    : 0

  const h = body + aboutRoom + countRoom + 8
  const x = Math.floor((cols - w) / 2)
  const y = Math.max(1, Math.floor((rows - 1 - h) / 2))
  const glow = lit(view.siteAnsi)
  lines[y]?.put(x, `╭─ Settings ${'─'.repeat(Math.max(0, w - 13))}╮`)

  for (let r = y + 1; r < y + h - 1; r++) {
    lines[r]?.put(x, `│${' '.repeat(w - 2)}│`)
  }

  let r = y + 2

  for (const i of pageOf(view.settings, shown.advanced).slice(0, -1)) {
    const row = need(view.settings[i], 'a setting row')
    const focused = i === at

    if (focused) {
      lines[r]?.put(x + 2, MARKS.focus, accent)
    } else {
      lines[r]?.put(x + 2, ' ', '', undefined, { kind: 'setting', index: i })
    }

    lines[r]?.mark(x + 2, lead - 3, { kind: 'setting', index: i })
    lines[r]?.put(x + 4, row.label, focused ? B : '')

    if (row.value !== row.default) {
      lines[r]?.right(x + w - 3, [[standard(row), D]])
    }

    pack(chips(row, focused, shown.typing, view.siteAnsi), room).forEach((chipLine, k) => {
      let col = x + lead

      for (const chip of chipLine) {
        col =
          (lines[r + k]?.put(col, chip.text, chip.sgr, undefined, {
            kind: 'choice',
            index: i,
            choice: chip.choice,
          }) ?? col) + 1
      }
    })
    r += need(held[i], 'the height of a setting')
  }

  const other = pages.find((page) => page.advanced !== shown.advanced)?.rows ?? []
  const linkLine = lines[y + 3 + body]

  if (linkLine) {
    if (at === link) {
      linkLine.put(x + 2, MARKS.focus, accent)
    }

    const end = linkLine.put(x + 3, shown.advanced ? ' ‹ Basic ' : ' Advanced › ', at === link ? glow : B, undefined, {
      kind: 'setting',
      index: link,
    })

    if (other.some((i) => view.settings[i]?.value !== view.settings[i]?.default)) {
      linkLine.put(end + 1, '•', D)
    }
  }

  lines[y + 5 + body]?.put(x + 2, '─'.repeat(w - 4), D)
  wrapped(view.settings[at]?.about ?? pageAbout(view.settings, shown.advanced), text).forEach((line, k) => {
    lines[y + 6 + body + k]?.put(x + 4, line)
  })
  wrapped(tally(view, shown.counts), text).forEach((line, k) => {
    lines[y + 6 + body + aboutRoom + k]?.put(x + 4, line, D)
  })
  lines[y + h - 1]?.put(x, `╰${'─'.repeat(w - 2)}╯`)
  const { keys, right } = panelKeys(shown, view.settings[at])
  foot(lineAt(lines, rows - 1), cols, { badge: `${PICTURE} (SETTINGS)`, keys, right })
}

function accountDialog(ask: AccountAsk, cols: number): string[] {
  const p = painter(true)
  const w = Math.min(62, cols - 4)
  const row = (content: string) => boxed(p, content, w)
  const room = w - 6
  const ink = slotFg(ask.siteAnsi)
  const shown = clip(ask.link.replace(/^https?:\/\//, ''), room - 2)

  const link = zone(
    { kind: 'link', url: ask.link } satisfies FindSpot,
    `${ink}${MARKS.link} ${linked(shown, ask.link)}${FG_RESET}`,
    LOOKS.bold,
  )

  const told = ask.note
    ? p.warn(clip(ask.note, room))
    : ask.read
      ? p.dim(`→ ${ask.read}`)
      : ask.typed.trim()
        ? p.warn(ask.unread)
        : ''

  const typing = ask.focus === 'field'
  const empty = typing ? '_' : p.dim(ask.field)
  const box = framed(p, w - 6, ask.typed ? `${ask.typed}${typing ? '_' : ''}` : empty, typing)
  const field = box.map((line) => zone({ kind: 'account', act: 'field' } satisfies FindSpot, line, LOOKS.soft))
  const saveState = ask.read ? (ask.focus === 'save' ? 'focus' : 'idle') : 'off'
  const saveChip = buttonOf(p, 'Save', saveState)
  const save = ask.read ? zone({ kind: 'account', act: 'save' } satisfies FindSpot, saveChip, LOOKS.flat) : saveChip

  return [
    boxTitle(w, ` ${ask.title} `, p.dim, p.bold),
    row(''),
    ...wrapped(ask.about, room).map((line) => row(`  ${line}`)),
    row(''),
    row(`  ${link}`),
    row(''),
    row(`  ${ask.field}`),
    ...field.map((line) => row(`  ${line}`)),
    row(`  ${told}`),
    row(''),
    row(`${' '.repeat(Math.max(0, Math.floor((w - 2 - columns(save)) / 2)))}${save}`),
    row(''),
    p.dim(boxEdge(w, 'bottom')),
  ]
}

function helpOver(lines: Line[], cols: number, rows: number, help: Help) {
  const { badge, keys, right } = help.bar(PICTURE)
  foot(lineAt(lines, rows - 1), cols, { badge, keys, ...(right ? { right } : {}) })
  const box = help.box(painter(true), cols, rows - 1)

  return {
    lines: overlay(
      lines.map((l) => l.render()),
      box.lines,
      cols,
      rows,
      1,
    ),
    top: box.top,
  }
}

function suggestions(lines: Line[], { list, pick }: NonNullable<Query['suggest']>, accent: string): void {
  const sayOf = (item: (typeof list)[number]) => (item.count > 0 ? String(item.count) : (item.palette ?? '0'))
  const said = list.map(sayOf)
  const wide = Math.max(...list.map((item) => width(item.value)))
  const note = Math.max(7, ...said.map(width))
  list.forEach((item, i) => {
    const on = i === pick
    const line = lines[1 + i]
    line?.run(0, [
      [on ? '▸ ' : '  ', accent, undefined, { kind: 'suggest', index: i }],
      [item.value, on ? B + accent : '', undefined, { kind: 'suggest', index: i }],
    ])
    line?.right(2 + wide + 2 + note, [[sayOf(item), D]])
  })
}

function trialKeys(drawn: string[], cols: number, rows: number, view: Seen): string[] {
  const reach = view.details ? 2 + Math.max(48, Math.floor(cols * 0.55)) : SAMPLE_REACH
  const wide = Math.min(keysWidth(KEYS.try), cols - reach - 2)
  const box = keysBox(painter(true), KEYS.try, wide)
  const top = rows - 1 - box.length

  return drawn.map((line, i) => {
    const part = box[i - top]

    return part === undefined ? line : cover(line, cols - 1 - wide, part)
  })
}

function zonesOf(lines: Line[], under: Zone[] = []): Zone[] {
  return [...under, ...lines.flatMap((line, row) => line.zones(row))]
}

export function renderFind(told: FindView, cols: number, rows: number): Frame {
  const lines = Array.from({ length: rows }, () => new Line(cols))
  const images: Placement[] = []
  const tiles: Zone<FindSpot>[] = []
  const accent = open('accent')
  const view: Seen = { ...told, reads: { beat: false } }

  if (cols < MIN.cols || rows < MIN.rows) {
    lines[0]?.put(0, 'ttheme find', B + accent)
    lines[1]?.put(0, say.tooSmall(MIN.cols, MIN.rows, cols, rows))
    lines[2]?.put(0, capped('esc back'), D, undefined, { kind: 'key', key: 'esc' })

    return { lines: lines.map((l) => l.render()), images, zones: zonesOf(lines), loader: false, tick: false }
  }

  const layer = layerOf(view)
  let waiting = false

  if (view.mode.on === 'grid') {
    waiting = grid(lines, images, tiles, cols, rows, view, accent)
  } else {
    trial(lines, images, cols, rows, view, accent)
    const tile = view.tiles[view.focus]
    waiting = tile !== undefined && pictureBusy(view, tile.key)
  }

  if (layer.on === 'query' && layer.query.suggest) {
    for (let r = 1; r < rows - 1; r++) {
      lines[r] = new Line(cols)
    }

    suggestions(lines, layer.query.suggest, accent)

    return { lines: lines.map((l) => l.render()), images: [], zones: zonesOf(lines), loader: false, tick: false }
  }

  if (layer.on === 'account') {
    const dialog = accountDialog(layer.account, cols)
    const w = Math.max(...dialog.map((line) => columns(unzoned(line))))
    const x = Math.floor((cols - w) / 2)
    const y = Math.max(0, Math.min(Math.max(1, Math.floor((rows - dialog.length) / 2)), rows - 1 - dialog.length))
    lines[rows - 2] = new Line(cols)
    lines[rows - 1] = new Line(cols)
    foot(lineAt(lines, rows - 1), cols, {
      badge: `${PICTURE} (ACCOUNT)`,
      keys: [
        ['↑↓', 'move'],
        ['enter', 'save'],
        ['ctrl+v', 'paste'],
        ['ctrl+o', 'profile'],
      ],
      right: ['esc', 'close'],
    })

    return {
      lines: overlay(
        lines.map((l) => l.render()),
        dialog,
        cols,
        rows,
        1,
      ),
      images: images.filter(
        (image) =>
          image.col + image.cols <= x ||
          image.col >= x + w ||
          image.row + image.rows <= y ||
          image.row >= y + dialog.length,
      ),
      zones: [],
      loader: waiting,
      tick: view.reads.beat,
    }
  }

  if (layer.on === 'help' || layer.on === 'panel') {
    const keep = view.mode.on === 'grid' ? [] : images

    for (let r = 0; r < rows; r++) {
      lines[r] = new Line(cols)
    }

    if (layer.on === 'help') {
      const drawn = helpOver(lines, cols, rows, layer.help)

      return {
        lines: drawn.lines,
        images: keep,
        zones: zonesOf(lines),
        loader: false,
        tick: false,
        helpTop: drawn.top,
      }
    }

    panel(lines, cols, rows, view, layer.panel, accent)

    return { lines: lines.map((l) => l.render()), images: keep, zones: zonesOf(lines), loader: false, tick: false }
  }

  const drawn = lines.map((l) => l.render())

  return {
    lines: view.keyed && layer.on === 'try' ? trialKeys(drawn, cols, rows, view) : drawn,
    images,
    zones: zonesOf(lines, tiles),
    loader: waiting,
    tick: view.reads.beat,
  }
}
