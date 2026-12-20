import type { Line, Run } from '@/lib/terminal'
import { TERMINALS } from '../../src/core/terminals.ts'
import { cells } from '../../src/core/text.ts'

export const STOPS = ['tab', 'tui', 'check', 'picture', 'pin', 'preset', 'share', 'market', 'terms'] as const

export type Stop = (typeof STOPS)[number]

export interface TourStop {
  id: Stop
  title: string
  text: string
  command: string
}

export const TOUR: readonly TourStop[] = [
  {
    id: 'tab',
    title: 'Give every tab its own palette',
    text: 'Open a new tab and a different character greets you.',
    command: 'ttheme use',
  },
  {
    id: 'tui',
    title: 'Pick a palette just by looking',
    text: 'Run ttheme and every palette shows on your tab as you move. No manual needed.',
    command: 'ttheme',
  },
  {
    id: 'check',
    title: 'Keep your text easy to read',
    text: 'Every palette is checked, so it stays cute and still easy on your eyes.',
    command: 'ttheme check --fix',
  },
  {
    id: 'picture',
    title: 'Put your favorite art behind your text',
    text: 'Find art of your character, cut it out and set how strongly it shows.',
    command: 'ttheme',
  },
  {
    id: 'pin',
    title: 'Set a palette for each project',
    text: 'Pin a palette to a folder, a repository or an ssh host, and always know where you are.',
    command: 'ttheme pin',
  },
  {
    id: 'preset',
    title: 'Switch setups with presets!',
    text: 'Keep one setup for work and one for home, and switch every tab at once.',
    command: 'ttheme preset work',
  },
  {
    id: 'share',
    title: 'Share your palette',
    text: 'Send your palette to a friend as a link, pictures included.',
    command: 'ttheme share',
  },
  {
    id: 'market',
    title: 'Open your own marketplace',
    text: 'Publish your palettes on GitHub, and any fan can add them with one command.',
    command: 'ttheme marketplace add alice/ttheme-pastel',
  },
  {
    id: 'terms',
    title: 'Use the terminal you already love',
    text: `Keep the terminal you already use. ttheme works in ${TERMINALS.length} of them.`,
    command: 'npx ttheme init',
  },
]

export const TOUR_PATH = '/tour.json'

export const TOUR_COLS = 100

export const TOUR_TABS = 3

export type Packed = [string, number, number, number, string?, string?]

export interface TourFrame {
  pal: string | null
  lines: Packed[][]
}

export interface TourData {
  frames: Record<string, TourFrame>
}

export type Key = 'up' | 'down' | 'left' | 'right' | 'enter' | 'esc' | 'tab' | 'altc' | 'space'

export interface TourState {
  stop: Stop
  tab: number
  frame: string
  worn: string
  applied: string | null
}

export interface Spot {
  top: number
  left: number
  width: number
  height: number
}

export interface Guide {
  spot: Spot
  top: number
  left: number
  key: string
  text: string
}

export interface Hit {
  row: number
  col: number
  width: number
  key?: Key
  to?: string
  label: string
}

const BOLD = 1

const FAINT = 2

const LIST = [
  'pv-pukey-goddess-shot-trick',
  'pv-femme-soule',
  'pv-evangelion',
  'pv-souryuu-asuka-langley',
  'pv-lucky-star',
  'pv-izumi-konata',
  'pv-touhou-project',
  'pv-hakurei-reimu',
  'pv-kochiya-sanae',
  'pv-vocaloid',
  'pv-hatsune-miku',
]

const FIRST_LIST_ROW = 6

const BROWSE = ['browse-card', 'browse-add', 'browse-search']

const CONFIG = ['config-default', 'config-stream', 'config-work']

const PRESET_OF = new Map([
  ['config-default', 'hatsune-miku'],
  ['config-stream', 'femme-soule'],
  ['config-work', 'souryuu-asuka-langley'],
])

const START: Record<Stop, string> = {
  tab: 'use',
  tui: 'pv-souryuu-asuka-langley',
  check: 'check',
  picture: 'pv',
  pin: 'pin-below',
  preset: 'config-default',
  share: 'share-link',
  market: 'browse-add',
  terms: 'init-ghostty',
}

const BY_TAB: Partial<Record<Stop, string>> = { tab: 'use', check: 'check', picture: 'pv' }

type Link = readonly [string, Key, string]

function edges(): Link[] {
  const graph: Link[] = []

  const link = (from: string, key: Key, to: string) => {
    graph.push([from, key, to])
  }

  const ring = (frames: readonly string[], back: Key, on: Key) => {
    frames.forEach((frame, at) => {
      link(frame, on, frames[(at + 1) % frames.length] as string)
      link(frame, back, frames[(at + frames.length - 1) % frames.length] as string)
    })
  }

  const line = (frames: readonly string[]) => {
    frames.forEach((frame, at) => {
      if (at > 0) link(frame, 'up', frames[at - 1] as string)

      if (at < frames.length - 1) link(frame, 'down', frames[at + 1] as string)
    })
  }

  line(LIST)
  LIST.forEach((frame) => {
    link(frame, 'tab', 'browse-card')
    link(frame, 'altc', 'config-default')
  })
  link('pv-hatsune-miku', 'enter', 'edit-1')
  line(['edit-1', 'edit-2', 'edit-3'])

  for (const frame of ['edit-1', 'edit-2', 'edit-3']) link(frame, 'esc', 'pv-hatsune-miku')
  ring(BROWSE, 'up', 'down')

  for (const frame of BROWSE) link(frame, 'tab', 'config-default')
  ring(CONFIG, 'left', 'right')

  for (const frame of CONFIG) {
    link(frame, 'tab', 'pv-hatsune-miku')
    link(frame, 'enter', frame)
  }

  link('pin-below', 'left', 'pin-here')
  link('pin-here', 'right', 'pin-below')
  link('pin-below', 'enter', 'pins')
  link('pin-here', 'enter', 'pins')
  link('pins', 'esc', 'pin-below')
  link('share-link', 'down', 'share-marketplace')
  link('share-marketplace', 'up', 'share-link')
  link('share-link', 'enter', 'share-out')
  link('share-out', 'esc', 'share-link')
  link('init-ghostty', 'down', 'init-down')
  link('init-down', 'up', 'init-ghostty')
  link('init-down', 'space', 'init-iterm')
  link('init-iterm', 'down', 'init-more')
  link('init-more', 'up', 'init-iterm')

  return graph
}

const EDGES = edges()

function edge(frame: string, key: Key): string | undefined {
  return EDGES.find(([from, by]) => from === frame && by === key)?.[2]
}

const LIST_ROWS = new Map(LIST.map((to, at) => [FIRST_LIST_ROW + at, to]))

const BROWSE_ROWS = new Map([
  [6, 'browse-add'],
  [7, 'browse-search'],
  [9, 'browse-card'],
  [10, 'browse-card'],
])

const SHARE_ROWS = new Map([
  [2, 'share-link'],
  [3, 'share-marketplace'],
])

const ROW_CLICKS = new Map([
  ...LIST.map((frame) => [frame, LIST_ROWS] as const),
  ...BROWSE.map((frame) => [frame, BROWSE_ROWS] as const),
  ['share-link', SHARE_ROWS] as const,
  ['share-marketplace', SHARE_ROWS] as const,
])

const TOKENS = new Map<string, Key>([
  ['enter', 'enter'],
  ['shift+enter', 'enter'],
  ['tab', 'tab'],
  ['alt+c', 'altc'],
  ['esc', 'esc'],
  ['↑↓', 'down'],
  ['←→', 'right'],
  ['→', 'right'],
  ['space', 'space'],
])

const HEADER = new Map([
  ['Preview', 'pv-hatsune-miku'],
  ['Browse', 'browse-card'],
  ['Config', 'config-default'],
])

function hub(frame: string): boolean {
  return /^(pv|edit|browse|config)-/.test(frame)
}

export function framed(stop: Stop, tab: number, cast: readonly string[]): string {
  const prefix = BY_TAB[stop]

  return prefix ? `${prefix}-${cast[tab] ?? cast[0]}` : START[stop]
}

export function opened(state: TourState, stop: Stop, cast: readonly string[]): TourState {
  return { ...state, stop, frame: framed(stop, state.tab, cast), applied: null }
}

export function tabbed(state: TourState, tab: number, cast: readonly string[]): TourState {
  return BY_TAB[state.stop] ? { ...state, tab, frame: framed(state.stop, tab, cast) } : { ...state, tab }
}

export function moved(state: TourState, to: string, data: TourData): TourState {
  return { ...state, frame: to, worn: data.frames[to]?.pal ?? state.worn, applied: null }
}

export function stepped(state: TourState, key: Key, data: TourData): TourState | null {
  const to = edge(state.frame, key)

  if (!to) return null

  if (state.stop === 'preset' && key === 'enter') return { ...state, applied: PRESET_OF.get(state.frame) ?? null }

  return moved(state, to, data)
}

export function wornOf(state: TourState, data: TourData, cast: readonly string[]): string {
  if (state.applied) return state.applied

  if (BY_TAB[state.stop]) return cast[state.tab] ?? state.worn

  return data.frames[state.frame]?.pal ?? state.worn
}

function guide(spot: [number, number, number, number], top: number, left: number, key: string, text: string): Guide {
  return { spot: { top: spot[0], left: spot[1], width: spot[2], height: spot[3] }, top, left, key, text }
}

const GUIDES: Record<Stop, Guide> = {
  tab: guide([0, 0, 32, 8], 10, 2, '1 2 3', 'Each tab keeps its own palette. Try the tabs above.'),
  tui: guide([6, 0, 37, 11], 19, 2, '↑↓', 'Move down the list, and the whole tab tries each palette on.'),
  check: guide([2, 0, 52, 16], 19, 2, '1 2 3', 'Every palette passes 13 readability checks. Switch tabs to compare.'),
  picture: guide(
    [0, 47, 53, 25],
    8,
    4,
    '1 2 3',
    'Your art fills the window, faint enough to keep every line readable.',
  ),
  pin: guide([0, 47, 53, 12], 13, 49, '←→', 'Choose how far the pin reaches, then press enter.'),
  preset: guide([7, 15, 38, 1], 9, 2, '←→', 'Pick a preset, and enter switches every tab at once.'),
  share: guide([1, 0, 90, 4], 7, 2, '↑↓', 'Share as a link, or as a marketplace on GitHub.'),
  market: guide([5, 0, 49, 7], 13, 2, '↑↓', 'Add any marketplace by owner/repo, or search GitHub for one.'),
  terms: guide([8, 0, 50, 12], 21, 2, 'space', 'Tick the terminals you use. One init sets them all up.'),
}

export function guideOf(state: TourState): Guide {
  const { frame, stop } = state

  if (frame.startsWith('edit-'))
    return guide([18, 47, 53, 5], 12, 4, 'esc', 'Edit the colors, or preview the palette full screen.')

  if (stop === 'tui' && /^(browse|config)-/.test(frame))
    return guide([0, 0, 32, 1], 3, 36, 'tab', 'Preview, Browse and Config are one key apart.')

  if (frame === 'pins') return guide([0, 0, 70, 9], 11, 2, 'esc', 'Every pin as a tree, each in its own palette.')

  if (frame === 'share-out')
    return guide([0, 0, 100, 4], 6, 2, 'esc', 'The link carries the palette itself, ready for anyone to add.')

  if (stop === 'preset' && state.applied)
    return guide([7, 15, 38, 1], 9, 2, 'tab', `Every tab now wears ${state.applied}.`)

  return GUIDES[stop]
}

export function hitsOf(state: TourState, data: TourData): Hit[] {
  const lines = data.frames[state.frame]?.lines ?? []
  const hits: Hit[] = []
  const last = lines.length - 1

  lines.forEach((runs, row) => {
    let col = 0

    for (const run of runs) {
      const text = run[0]
      const word = text.trim()
      const key = TOKENS.get(word)

      if (row === last && key && edge(state.frame, key) && (run[3] & BOLD) !== 0) {
        const start = col + cells(text.slice(0, text.length - text.trimStart().length))
        hits.push({ row, col: start, width: cells(word), key, label: `Press ${word}` })
      }

      col += cells(text)
    }
  })

  const top = (lines[0] ?? []).map((run) => run[0]).join('')

  if (hub(state.frame))
    for (const [word, to] of HEADER) {
      const at = top.indexOf(` ${word} `)

      if (at >= 0 && to !== state.frame)
        hits.push({ row: 0, col: cells(top.slice(0, at)), width: cells(word) + 2, to, label: `Open ${word}` })
    }

  for (const [row, to] of ROW_CLICKS.get(state.frame) ?? [])
    if (to !== state.frame)
      hits.push({ row, col: 0, width: TOUR_COLS, to, label: `Move to ${to.replace(/^[a-z]+-/, '')}` })

  return hits
}

export function linesOf(frame: TourFrame | undefined): Line[] {
  return (frame?.lines ?? []).map((runs) =>
    runs.map((run): Run => {
      const [text, t, g, flags, ink, ground] = run

      return {
        text,
        t,
        g,
        ...((flags & BOLD) !== 0 ? { bold: true } : {}),
        ...((flags & FAINT) !== 0 ? { faint: true } : {}),
        ...(ink ? { ink } : {}),
        ...(ground ? { ground } : {}),
      }
    }),
  )
}
