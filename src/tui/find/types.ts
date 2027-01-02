import type { Profile } from '../../core/artists.ts'
import type { Coloring } from '../../core/backdrop-tone.ts'
import type { Block, Kind, Narrow, Rating, Who } from '../../core/booru-terms.ts'
import type { Hex } from '../../core/color.ts'
import type { Edge, EdgeBlocks } from '../../core/picture-panel.ts'
import type { Framing } from '../../pictures/drawing.ts'
import type { Tone } from '../bar.ts'
import type { Help, HelpSpot } from '../help.ts'
import type { Placement } from '../kitty.ts'
import type { Slides } from '../track.ts'
import { type KeySpot, spotGuard, type Zone } from '../zones.ts'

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
  slides?: Slides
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
  notice: string
  typed: string
  read: string
  found?: Who
  looking: boolean
  told?: string
  focus: 'field' | 'skip' | 'save'
  note?: string
}

export interface AccountView {
  account?: AccountAsk
}

export interface FinderView {
  palette: string
  site: string
  siteAnsi: number
  nextSite: string
  colors: { cursor: Hex; selection: Hex; background: Hex; foreground: Hex; ansi: Hex[] }
  help: Help | undefined
  tips?: boolean
  info?: Info
  hint?: string
  notice?: Notice
  waiting?: number
  slow?: string
  keyed?: boolean
}

export interface FindView
  extends PaintView, SettingsView, BoardsView, TagsView, InstallsView, TrialView, ThumbsView, AccountView, FinderView {}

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

export type FindSpot =
  | KeySpot
  | HelpSpot
  | { kind: 'link'; url: string }
  | { kind: 'account'; act: 'field' | 'skip' | 'save' }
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
  | { kind: 'reset'; field: number }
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
  reset: true,
  coloring: true,
  edge: true,
  scene: true,
})

export interface Frame {
  lines: string[]
  images: Placement[]
  zones: Zone[]
  loader: boolean
  tick: boolean
  helpTop?: number
}
