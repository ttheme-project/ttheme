import { CAST } from '@/lib/lead-cast'
import type { Mode } from '@/lib/mode'
import { type Line, type Run, runOf } from '@/lib/terminal'
import { cells } from '../../src/core/text.ts'

export const TOUR_PATH = '/tour.json'

export const TOUR_EVENT = 'ttheme:tour'

export const TOUR_TITLE = 'Everything you can do with ttheme'

export const TOUR_TAB = CAST[0]?.name ?? ''

export const TOUR_COLS = 100

export const TOUR_ROWS = 26

const SHELL_COLS = 77

const PHONE_COLS = 48

export type Packed = [string, number, number, number, string?, string?]

export type Rect = [number, number, number, number]

export interface TourFrame {
  lines: Packed[][]
  thumb?: Rect
}

export interface TourData {
  frames: Record<string, TourFrame>
}

export interface Look {
  home: string
  near: boolean
  mode: Mode
}

export interface Chapter {
  title: string
  text: string
  command: string
}

export const CHAPTERS: readonly Chapter[] = [
  {
    title: 'Pick a palette just by looking',
    text: 'Run ttheme and every palette shows on your tab as you move. No manual needed.',
    command: 'ttheme',
  },
  {
    title: 'Put your favorite art behind your text',
    text: 'Find art of your character, cut it out and set how strongly it shows.',
    command: 'ttheme',
  },
  {
    title: 'Keep your text easy to read',
    text: 'Every palette is checked, so it stays cute and still easy on your eyes.',
    command: 'ttheme check',
  },
  {
    title: 'Give every tab its own palette',
    text: 'Open a new tab and a different character greets you.',
    command: 'ttheme use',
  },
  {
    title: 'Set a palette for each project',
    text: 'Pin a palette to a folder, a repository or an ssh host, and always know where you are.',
    command: 'ttheme pin',
  },
  {
    title: 'Switch setups with presets!',
    text: 'Keep one setup for work and one for home, and switch every tab at once.',
    command: 'ttheme preset work',
  },
  {
    title: 'Share your palette',
    text: 'Send your palette to a friend as a link, pictures included.',
    command: 'ttheme share',
  },
  {
    title: 'Open your own marketplace',
    text: 'Publish your palettes on GitHub, and any fan can add them with one command.',
    command: 'ttheme marketplace add alice/ttheme-pastel',
  },
]

export type Cap = '↑' | '→' | '←' | 'enter' | 's' | 'ctrl tab'

interface Take {
  frame: string
  rests: number
  worn?: string
  tab?: string
  play?: { from: string; to?: string }
  waits?: number
  turn?: readonly [from: number, to: number]
  box?: string
  hub?: string
  key?: Cap
  bare?: boolean
  away?: boolean
}

const MIKU = 'hatsune-miku'

const FEMME = 'femme-soule'

const USANUKO = 'usanuko'

const ASUKA = 'souryuu-asuka-langley'

const KONATA = 'izumi-konata'

const REIMU = 'hakurei-reimu'

const SANAE = 'kochiya-sanae'

const TABS = CAST.map(({ name }) => name)

const HUB_UP = [MIKU, SANAE, REIMU, USANUKO, KONATA, ASUKA, FEMME]

const PINS = { frame: 'pins', blog: REIMU, api: KONATA }

const OTHER_PINS = { frame: 'pins-other', blog: MIKU, api: SANAE }

const LIST = '▾'

const OPACITY = '▶ Opacity'

const ART = 0.2

const TURN = 0.02

function after(names: readonly string[], name: string): string[] {
  const at = names.indexOf(name)

  return [...names.slice(at + 1), ...names.slice(0, at)]
}

const listed = (palette: string, rests: number): Take => ({
  frame: `pv-${palette}`,
  worn: palette,
  key: '↑',
  hub: LIST,
  bare: true,
  rests,
})

const tabbed = (palette: string, rests: number): Take => ({
  frame: `use-${palette}`,
  worn: palette,
  tab: palette,
  key: 'ctrl tab',
  rests,
})

function storyOf(home: string): readonly (readonly Take[])[] {
  const picture = { frame: `picture-${home}`, box: ' Picture ' }
  const { frame: pins, blog, api } = [REIMU, KONATA].includes(home) ? OTHER_PINS : PINS

  return [
    [
      { frame: 'shell', play: { from: '~ ❯ ttheme' }, bare: true, rests: 0 },
      { frame: `pv-${home}`, hub: LIST, bare: true, rests: 1 },
      ...after(HUB_UP, home).map((palette) => listed(palette, 0.68)),
      listed(home, 1.6),
    ],
    [
      { ...picture, turn: [0, 0], key: 'enter', rests: 1 },
      { ...picture, turn: [0, 20], key: '→', rests: 0.5 },
      { ...picture, turn: [20, 10], key: '←', rests: 0.7 },
      { ...picture, frame: `saved-${home}`, key: 's', rests: 1.8 },
    ],
    [{ frame: `check-${home}`, play: { from: '~ ❯ ttheme check' }, rests: 2.6 }],
    [
      { frame: `use-${home}`, rests: 1.1 },
      ...after(TABS, home).map((palette) => tabbed(palette, 0.8)),
      tabbed(home, 1.5),
    ],
    [
      { frame: pins, play: { from: '~ ❯ cd blog', to: '~/blog ❯' }, rests: 0 },
      { frame: pins, worn: blog, play: { from: '~/blog ❯', to: '~/work/api ❯' }, waits: 1, rests: 0 },
      { frame: pins, worn: api, play: { from: '~/work/api ❯ ttheme', to: '~/work/api ❯' }, waits: 0.9, rests: 0 },
      { frame: pins, worn: api, play: { from: '~/work/api ❯ cd', to: '~ ❯' }, waits: 1.6, rests: 0 },
      { frame: pins, rests: 1.5 },
    ],
    [
      { frame: 'preset', play: { from: '~ ❯ ttheme preset work', to: '~ ❯' }, rests: 0 },
      {
        frame: 'preset',
        away: true,
        bare: true,
        play: { from: '~ ❯ ttheme preset home', to: '~ ❯' },
        waits: 1.6,
        rests: 0,
      },
      { frame: 'preset', rests: 1.8 },
    ],
    [
      { frame: 'share-how', play: { from: '~ ❯ ttheme share' }, rests: 1.1 },
      { frame: `share-out-${home}`, play: { from: '◇ Palettes' }, key: 'enter', rests: 2.4 },
    ],
    [
      { frame: 'market', play: { from: '~ ❯ ttheme marketplace' }, rests: 1.6 },
      { frame: 'browse', hub: ' alice@pastel ', rests: 2.6 },
    ],
  ]
}

interface Area {
  top: number
  left: number
  width: number
  height: number
}

export interface Shot {
  at: number
  frame: string
  worn: string
  tab: string
  away: boolean
  rows: number
  typed: number | null
  turn: number | null
  art: number
  shell: boolean
  area: Area
  spot: Area | null
  key: Cap | null
}

export interface Film {
  shots: Shot[]
  lasts: number
}

const BOLD = 1

const FAINT = 2

const PROMPT = /^\S+ ❯ ?/

const WAIT = 0.6

const STROKE = 0.055

const ENTER = 0.32

const ROW = 0.04

const NOTCH = 0.08

function frameOf(data: TourData, name: string, { near, mode }: Look): TourFrame {
  const lit = mode === 'light'
  const names = [near && lit && `${name}@near@light`, near && `${name}@near`, lit && `${name}@light`, name]
  const found = names.flatMap((one) => (one ? (data.frames[one] ?? []) : []))[0]

  if (!found) throw new Error(`the tour has no frame ${name}, \`mise run site:tour\` captures it`)

  return found
}

function textsOf(frame: TourFrame): string[] {
  return frame.lines.map((runs) =>
    runs
      .map((run) => run[0])
      .join('')
      .trimEnd(),
  )
}

function rowOf(texts: readonly string[], start: string, after = -1): number {
  const row = texts.findIndex((text, at) => at > after && text.startsWith(start))

  if (row < 0) throw new Error(`the tour finds no row "${start}", \`mise run site:tour\` captures it again`)

  return row
}

function lastOf(texts: readonly string[]): number {
  return texts.findLastIndex((text) => text !== '') + 1
}

function promptOf(text: string): number {
  return PROMPT.exec(text)?.[0].length ?? 0
}

function charAt(text: string, col: number): string | undefined {
  let taken = 0

  for (const char of text) {
    if (taken >= col) return taken === col ? char : undefined
    taken += cells(char)
  }

  return undefined
}

function boxOf(texts: readonly string[], words: string): Area {
  for (const [top, text] of texts.entries())
    for (let from = text.indexOf('╭'); from >= 0; from = text.indexOf('╭', from + 1)) {
      const to = text.indexOf('╮', from)

      if (to < 0) break

      if (!text.slice(from, to).includes(words)) continue
      const left = cells(text.slice(0, from))
      const bottom = texts.findIndex((one, at) => at > top && charAt(one, left) === '╰')

      if (bottom > top) return { top, left, width: cells(text.slice(from, to)) + 1, height: bottom - top + 1 }
    }

  throw new Error(`the tour finds no box "${words}", \`mise run site:tour\` captures it again`)
}

function listOf(texts: readonly string[]): Area {
  const top = texts.findIndex((text) => text.includes(LIST))
  const bottom = texts.findLastIndex((text) => text.endsWith('■'))

  return { top, left: 0, width: PHONE_COLS, height: bottom - top + 1 }
}

const WHOLE: Area = { top: 0, left: 0, width: TOUR_COLS, height: TOUR_ROWS }

function areaOf({ box, hub }: Take, texts: readonly string[], near: boolean): [Area, Area | null] {
  if (box !== undefined) {
    const found = boxOf(texts, box)

    return [found, found]
  }

  if (hub !== undefined) return [near ? (hub === LIST ? listOf(texts) : boxOf(texts, hub)) : WHOLE, null]

  return [{ ...WHOLE, width: near ? Math.max(PHONE_COLS, ...texts.map(cells)) : SHELL_COLS }, null]
}

const paceOf = (char: string, at: number) => STROKE * (char === ' ' ? 1.5 : 1) * (0.8 + ((at * 7) % 5) / 10)

interface Step {
  rows: number
  typed: number | null
  key: Cap | null
  lasts: number
}

function* played(texts: readonly string[], { play, waits, key }: Take): Generator<Step> {
  if (!play) return
  const from = rowOf(texts, play.from)
  const to = play.to === undefined ? lastOf(texts) : rowOf(texts, play.to, from)

  if (key) yield { rows: from, typed: null, key, lasts: ENTER }

  for (let row = from; row < to; row++) {
    const text = texts[row] ?? ''
    const prompt = promptOf(text)

    if (prompt === 0) {
      if (text !== '') yield { rows: row + 1, typed: null, key: null, lasts: ROW }
      continue
    }

    if (prompt >= text.length) continue
    yield { rows: row, typed: prompt, key: null, lasts: waits ?? WAIT }

    for (let typed = prompt + 1; typed <= text.length; typed++)
      yield { rows: row, typed, key: null, lasts: paceOf(text[typed - 1] ?? '', typed) }

    yield { rows: row, typed: text.length, key: 'enter', lasts: ENTER }
  }

  yield { rows: to, typed: null, key: null, lasts: 0 }
}

export function filmOf(chapter: number, data: TourData, look: Look): Film {
  const shots: Shot[] = []
  let at = 0

  for (const take of storyOf(look.home)[chapter] ?? []) {
    const { frame, worn = look.home, tab = look.home, key = null, turn, bare = false, away = false } = take
    const texts = textsOf(frameOf(data, frame, look))
    const [area, spot] = areaOf(take, texts, look.near)

    const shoot = (lasts: number, one: Partial<Shot> = {}) => {
      shots.push({
        at,
        frame,
        worn,
        tab,
        away,
        rows: lastOf(texts),
        typed: null,
        turn: null,
        art: bare ? 0 : ART,
        shell: take.box === undefined && take.hub === undefined,
        area,
        spot,
        key,
        ...one,
      })
      at += lasts
    }

    if (turn) {
      const [from, to] = turn

      for (let step = from; step !== to; step += Math.sign(to - from)) shoot(NOTCH, { turn: step, art: step * TURN })
      shoot(0, { turn: to, art: to * TURN })
    } else if (take.play) for (const { lasts, ...step } of played(texts, take)) shoot(lasts, step)
    else shoot(0)

    at += take.rests
  }

  return { shots: shots.filter((shot, nth) => shots[nth + 1]?.at !== shot.at), lasts: at }
}

const CURSOR = runOf(' ', 'c')

function unpacked([text, t, g, flags, ink, ground]: Packed): Run {
  return {
    text,
    t,
    g,
    ...((flags & BOLD) !== 0 ? { bold: true } : {}),
    ...((flags & FAINT) !== 0 ? { faint: true } : {}),
    ...(ink ? { ink } : {}),
    ...(ground ? { ground } : {}),
  }
}

function typedLine(line: Line, cols: number): Line {
  let left = cols
  const typed: Line = []

  for (const run of line) {
    if (left <= 0) break
    typed.push({ ...run, text: run.text.slice(0, left) })
    left -= run.text.length
  }

  return left > 0 ? [...typed, { text: ' '.repeat(left), t: 1, g: 0 }, CURSOR] : [...typed, CURSOR]
}

export function linesOf(data: TourData, shot: Shot, look: Look): Line[] {
  const frame = frameOf(data, shot.frame, look)
  const turned = shot.turn === null ? undefined : frameOf(data, 'dial', look).lines[shot.turn]
  const opacity = turned ? textsOf(frame).findIndex((text) => text.includes(OPACITY)) : -1

  return Array.from({ length: TOUR_ROWS }, (_, row) => {
    const line = ((row === opacity ? turned : frame.lines[row]) ?? []).map(unpacked)

    if (row === shot.rows && shot.typed !== null) return typedLine(line, shot.typed)

    if (row >= shot.rows) return []
    const text = line.map((run) => run.text).join('')
    const prompt = promptOf(`${text} `)
    const waiting = row === shot.rows - 1 && shot.typed === null && prompt > text.length

    return waiting ? typedLine(line, prompt) : line
  })
}

export function thumbOf(data: TourData, shot: Shot, look: Look): Rect | undefined {
  return frameOf(data, shot.frame, look).thumb
}

export interface Room {
  width: number
  height: number
  cell: number
  line: number
}

export interface Camera {
  x: number
  y: number
  scale: number
  cut: boolean
}

const BOX_ZOOM = 1.7

const NEAR_ZOOM = 2

function panned(middle: number, room: number, full: number): number {
  return full <= room ? 0 : Math.min(0, Math.max(room - full, room / 2 - middle))
}

export function cameraOf(
  { area, spot, shell, rows }: Shot,
  { width, height, cell, line }: Room,
  near: boolean,
): Camera {
  const across = width / ((area.width + 2) * cell)

  if (shell) {
    const tall = line * across

    return { x: 0, y: Math.min(0, Math.floor(height / tall) - rows - 1) * tall, scale: across, cut: false }
  }

  const most = near ? NEAR_ZOOM : spot ? BOX_ZOOM : 1
  const down = near || spot ? height / ((area.height + 0.6) * line) : most
  const scale = Math.min(most, across, down)
  const [wide, tall] = [cell * scale, line * scale]
  const y = panned((area.top + area.height / 2) * tall, height, TOUR_ROWS * tall)

  return {
    x: panned((area.left + area.width / 2) * wide, width, TOUR_COLS * wide),
    y: Math.round(y / tall) * tall,
    scale,
    cut: TOUR_ROWS * tall > height + 4,
  }
}
