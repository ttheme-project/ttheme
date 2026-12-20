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

export const TOUR_SPOT = 'tour-spot'

export const TOUR_COACH = 'tour-coach'

export type Packed = [string, number, number, number, string?, string?]

export type Rect = [number, number, number, number]

export interface TourFrame {
  pal: string | null
  lines: Packed[][]
  thumb?: Rect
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

interface Box extends Spot {
  head: string
}

const BOLD = 1

const FAINT = 2

const PICTURED = ['hatsune-miku', 'femme-soule', 'usanuko']

const LIST = [
  'pv-pukey-goddess-shot-trick',
  'pv-femme-soule',
  'pv-evangelion',
  'pv-souryuu-asuka-langley',
  'pv-lucky-star',
  'pv-izumi-konata',
  'pv-pop-n-music',
  'pv-usanuko',
  'pv-touhou-project',
  'pv-hakurei-reimu',
  'pv-kochiya-sanae',
  'pv-vocaloid',
  'pv-hatsune-miku',
]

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
  picture: 'pic',
  pin: 'pin-below',
  preset: 'config-default',
  share: 'share-link',
  market: 'browse-add',
  terms: 'init-ghostty',
}

const BY_TAB: Partial<Record<Stop, string>> = { tab: 'use', check: 'check', picture: 'pic' }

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

  LIST.forEach((frame, at) => {
    if (at > 0) link(frame, 'up', LIST[at - 1] as string)

    if (at < LIST.length - 1) link(frame, 'down', LIST[at + 1] as string)
    link(frame, 'tab', 'browse-card')
    link(frame, 'altc', 'config-default')
  })

  for (const name of PICTURED) {
    link(`pv-${name}`, 'enter', `pic-${name}`)
    link(`pic-${name}`, 'esc', `pv-${name}`)
  }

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

const PROMPT = /^\S*\s❯/

const SAID: Record<Stop, readonly [string, string]> = {
  tab: ['1 2 3', 'Each tab keeps its own palette. Try the tabs above.'],
  tui: ['↑↓', 'Move down the list, and the whole tab tries each palette on.'],
  check: ['1 2 3', '13 readability checks for every palette. Switch tabs to compare.'],
  picture: ['1 2 3', 'Each tab wears its own art. Switch tabs to see it change.'],
  pin: ['←→', 'Choose how far the pin reaches, then press enter.'],
  preset: ['←→', 'Pick a preset, and enter switches every tab at once.'],
  share: ['↑↓', 'Share as a link, or as a marketplace on GitHub.'],
  market: ['↑↓', 'Add any marketplace by owner/repo, or search GitHub for one.'],
  terms: ['space', 'Tick the terminals you use. One init sets them all up.'],
}

function hub(frame: string): boolean {
  return /^(pv|pic|browse|config)-/.test(frame)
}

function rowsOf(frame: TourFrame | undefined): string[] {
  return (frame?.lines ?? []).map((runs) => runs.map((run) => run[0]).join(''))
}

function prefix(row: string, width: number): string {
  let taken = ''

  for (const char of row) {
    if (cells(taken + char) > width) break
    taken += char
  }

  return taken
}

function charAt(row: string, col: number): string | undefined {
  const before = prefix(row, col)

  return cells(before) === col ? row.slice(before.length)[0] : undefined
}

function boxesOf(rows: readonly string[]): Box[] {
  const found: Box[] = []

  rows.forEach((row, top) => {
    for (let from = row.indexOf('╭'); from >= 0; from = row.indexOf('╭', from + 1)) {
      const to = row.indexOf('╮', from)

      if (to < 0) break
      const left = cells(row.slice(0, from))
      const bottom = rows.findIndex((one, at) => at > top && charAt(one, left) === '╰')

      if (bottom > top)
        found.push({
          top,
          left,
          width: cells(row.slice(from, to)) + 1,
          height: bottom - top + 1,
          head: row.slice(from, to + 1),
        })
    }
  })

  return found
}

function block(rows: readonly string[], first: number, last: number): Spot | undefined {
  if (first < 0 || last < first) return undefined
  const width = Math.max(...rows.slice(first, last + 1).map((row) => cells(row.trimEnd())))

  return { top: first, left: 0, width: width + 1, height: last - first + 1 }
}

function filled(rows: readonly string[]): number[] {
  return rows.flatMap((row, at) => (row.trim() === '' ? [] : [at]))
}

function output(rows: readonly string[]): Spot | undefined {
  const prompts = rows.flatMap((row, at) => (PROMPT.test(row) ? [at] : []))
  const first = (prompts[0] ?? -1) + 1
  const close = prompts.find((at) => at > first)
  const last = close === undefined ? Math.max(...filled(rows)) : close - 1

  return block(rows, first, last)
}

function session(rows: readonly string[]): Spot | undefined {
  return block(rows, 0, Math.max(...filled(rows)))
}

function asked(rows: readonly string[]): Spot | undefined {
  const first = rows.findIndex((row) => row.startsWith('◆'))

  return block(
    rows,
    first,
    rows.findIndex((row, at) => at > first && row.includes('to navigate')),
  )
}

function boxed(rows: readonly string[], named: string): Spot | undefined {
  return boxesOf(rows).find((box) => box.head.includes(named))
}

interface Listed {
  rows: number[]
  pane: number
}

function listed(rows: readonly string[]): Listed {
  const boxes = boxesOf(rows)
  const search = boxes.find((box) => rows[box.top + 1]?.includes('Search…'))
  const after = (search?.left ?? 0) + 1
  const pane = Math.min(TOUR_COLS, ...boxes.filter((box) => box.left > after).map((box) => box.left))
  const start = search ? search.top + search.height : 0

  return {
    rows: filled(rows.map((row, at) => (at >= start && at < rows.length - 1 ? prefix(row, pane) : ''))),
    pane,
  }
}

function list(rows: readonly string[]): Spot | undefined {
  const { rows: at, pane } = listed(rows)
  const found = block(rows, at[0] ?? -1, at.at(-1) ?? -1)

  return found && { ...found, width: Math.max(...at.map((row) => cells(prefix(rows[row] ?? '', pane).trimEnd()))) + 1 }
}

function header(rows: readonly string[]): Spot | undefined {
  const top = rows[0] ?? ''
  const from = top.indexOf(' Preview ')
  const to = top.indexOf(' Config ')

  return from < 0 || to < 0
    ? undefined
    : { top: 0, left: cells(top.slice(0, from)), width: cells(top.slice(from, to)) + 8, height: 1 }
}

function spotOf(state: TourState, rows: readonly string[]): Spot | undefined {
  const { frame, stop } = state

  if (frame.startsWith('pic-')) return boxed(rows, ' Picture ')

  if (stop === 'tui' && /^(browse|config)-/.test(frame)) return header(rows)

  if (frame === 'pins' || frame === 'share-out') return output(rows)

  switch (stop) {
    case 'tab':
      return session(rows)
    case 'check':
      return output(rows)
    case 'pin':
      return boxesOf(rows).find((box) => box.head.includes('→'))
    case 'preset':
      return boxed(rows, ' Preset ')
    case 'share':
    case 'terms':
      return asked(rows)
    default:
      return list(rows)
  }
}

function saidOf(state: TourState): readonly [string, string] {
  const { frame, stop } = state

  if (frame.startsWith('pic-') && stop !== 'picture')
    return ['esc', 'Each palette brings its own art. esc takes you back.']

  if (stop === 'tui' && /^(browse|config)-/.test(frame)) return ['tab', 'Preview, Browse and Config are one key apart.']

  if (frame === 'pins') return ['esc', 'Every pin as a tree, each in its own palette.']

  if (frame === 'share-out') return ['esc', 'The link carries the palette itself, ready for anyone to add.']

  if (stop === 'preset' && state.applied) return ['←→', `Every tab now wears ${state.applied}.`]

  return SAID[stop]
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

export function guideOf(state: TourState, data: TourData): Guide {
  const rows = rowsOf(data.frames[state.frame])
  const [key, text] = saidOf(state)
  const spot = spotOf(state, rows) ?? { top: 0, left: 0, width: TOUR_COLS, height: rows.length }

  return { spot, key, text }
}

const SHARES = new Map([
  [/[●○] A link/, 'share-link'],
  [/[●○] A marketplace/, 'share-marketplace'],
])

function browsed(text: string): string {
  if (text.includes('Add marketplace')) return 'browse-add'

  return text.includes('Search marketplace') ? 'browse-search' : 'browse-card'
}

function clicks(frame: string, rows: readonly string[]): Map<number, string> {
  const { rows: at } = listed(rows)

  if (frame.startsWith('pv-') && at.length === LIST.length)
    return new Map(at.map((row, index) => [row, LIST[index] as string]))

  if (frame.startsWith('browse-')) return new Map(at.map((row) => [row, browsed(rows[row] ?? '')]))

  if (frame.startsWith('share-'))
    return new Map(
      rows.flatMap((row, index) =>
        [...SHARES].flatMap(([choice, to]): [number, string][] => (choice.test(row) ? [[index, to]] : [])),
      ),
    )

  return new Map()
}

export function hitsOf(state: TourState, data: TourData): Hit[] {
  const lines = data.frames[state.frame]?.lines ?? []
  const rows = rowsOf(data.frames[state.frame])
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

  const top = rows[0] ?? ''

  if (hub(state.frame))
    for (const [word, to] of HEADER) {
      const at = top.indexOf(` ${word} `)

      if (at >= 0 && to !== state.frame)
        hits.push({ row: 0, col: cells(top.slice(0, at)), width: cells(word) + 2, to, label: `Open ${word}` })
    }

  for (const [row, to] of clicks(state.frame, rows))
    if (to !== state.frame)
      hits.push({
        row,
        col: 0,
        width: cells((rows[row] ?? '').trimEnd()),
        to,
        label: `Move to ${to.replace(/^[a-z]+-/, '')}`,
      })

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
