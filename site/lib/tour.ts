import { type Line, type Run, runOf } from '@/lib/terminal'
import { cells } from '../../src/core/text.ts'

export const TOUR_PATH = '/tour.json'

export const TOUR_EVENT = 'ttheme:tour'

export const TOUR_COLS = 100

export const TOUR_ROWS = 26

export const TOUR_TABS = 3

export type Packed = [string, number, number, number, string?, string?]

export type Rect = [number, number, number, number]

interface Printed {
  cols?: number
  lines: Packed[][]
  thumb?: Rect
  dial?: { row: number; rows: Packed[][] }
}

export interface TourFrame extends Printed {
  pal: string
  near?: Printed
}

export interface TourData {
  frames: Record<string, TourFrame>
}

export interface Chapter {
  title: string
  text: string
  command: string
}

export const INTRO = {
  title: 'Everything you can do with ttheme',
  text: 'Scroll down and ttheme shows you how.',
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

export interface Tab {
  title: string
  palette: string | null
}

export type Cap = '↓' | '→' | '←' | 'enter' | 'new tab'

type Span = readonly [from: number, to: number]

interface Play {
  from: string
  to?: string
  over: Span
}

interface Focus {
  box: string
  since?: string
}

interface Beat {
  at: number
  frame: string
  tabs: readonly Tab[]
  play?: Play
  turn?: Span
  focus?: Focus
  near?: Focus
  list?: boolean
  lead?: Cap
  key?: Cap
  bare?: boolean
}

const MIKU = 'hatsune-miku'

const FEMME = 'femme-soule'

const USANUKO = 'usanuko'

const ASUKA = 'souryuu-asuka-langley'

const KONATA = 'izumi-konata'

const SANAE = 'kochiya-sanae'

const LIST = [FEMME, ASUKA, KONATA, USANUKO, 'hakurei-reimu', SANAE, MIKU]

const ART = 0.2

const TURN = 0.02

const own = (palette: string): Tab => ({ title: palette, palette })

const SHELL = [{ title: '~', palette: null }]

const OPENED = [MIKU, FEMME, USANUKO].map(own)

const MOVED = [MIKU, FEMME, KONATA].map(own)

const SWITCHED = [ASUKA, ASUKA, ASUKA].map(own)

const LAST = [ASUKA, ASUKA, SANAE].map(own)

const hub = (palette: string): Tab[] => [{ title: 'ttheme', palette }]

const PICTURE = { frame: `pic-${MIKU}`, tabs: hub(MIKU), focus: { box: ' Picture ' } }

const PIN = { tabs: OPENED, focus: { box: '→' }, key: '→' } as const

const CONFIG = { focus: { box: ' Preset ', since: '▌ Preset' }, near: { box: ' Preset ' }, key: '→' } as const

const listed = (at: number, palette: string): Beat => ({
  at,
  frame: `pv-${palette}`,
  tabs: hub(palette),
  list: true,
  bare: true,
})

export const STORY: readonly (readonly Beat[])[] = [
  [
    { at: 0, frame: 'shell', tabs: SHELL, play: { from: '~ ❯ ttheme', over: [0.33, 0.77] }, bare: true },
    listed(0.6, FEMME),
  ],
  LIST.map((palette, at): Beat => ({ ...listed(at / LIST.length, palette), key: '↓' })),
  [
    { ...PICTURE, at: 0, turn: [0, 0], key: 'enter' },
    { ...PICTURE, at: 0.16, turn: [0, 20], key: '→' },
    { ...PICTURE, at: 0.56, turn: [20, 20], key: '→' },
    { ...PICTURE, at: 0.64, turn: [20, 10], key: '←' },
    { ...PICTURE, at: 0.84, turn: [10, 10], key: '←' },
  ],
  [
    {
      at: 0,
      frame: 'check',
      tabs: [{ title: 'zsh', palette: MIKU }],
      play: { from: '~ ❯ ttheme check', over: [0.02, 0.8] },
    },
  ],
  [
    {
      at: 0,
      frame: `use-${MIKU}`,
      tabs: OPENED.slice(0, 1),
      play: { from: '~ ❯ ttheme use', over: [0.06, 0.8] },
    },
    {
      at: 0.3,
      frame: `use-${FEMME}`,
      tabs: OPENED.slice(0, 2),
      play: { from: '~ ❯ ttheme use', over: [0.16, 0.8] },
      lead: 'new tab',
    },
    {
      at: 0.62,
      frame: `use-${USANUKO}`,
      tabs: OPENED,
      play: { from: '~ ❯ ttheme use', over: [0.16, 0.7] },
      lead: 'new tab',
    },
  ],
  [
    { ...PIN, at: 0, frame: 'pin-here' },
    { ...PIN, at: 0.2, frame: 'pin-below' },
    {
      at: 0.4,
      frame: 'pins',
      tabs: OPENED,
      play: { from: '~/work ❯ cd', to: '~/work/api ❯ ttheme pins', over: [0.3, 0.8] },
      lead: 'enter',
    },
    { at: 0.56, frame: 'pins', tabs: MOVED, play: { from: '~/work/api ❯ ttheme pins', over: [0.06, 0.74] } },
  ],
  [
    { ...CONFIG, at: 0, frame: 'config-default', tabs: MOVED },
    { ...CONFIG, at: 0.2, frame: 'config-stream', tabs: MOVED },
    { ...CONFIG, at: 0.4, frame: 'config-work', tabs: MOVED },
    { ...CONFIG, at: 0.6, frame: 'config-work', tabs: SWITCHED, key: 'enter' },
    { at: 0.84, frame: 'preset', tabs: SWITCHED, play: { from: 'Preset ', to: 'Default ', over: [0, 0.1] } },
  ],
  [
    { at: 0, frame: 'share-how', tabs: SWITCHED, play: { from: '~ ❯ ttheme share', over: [0.04, 0.7] } },
    {
      at: 0.4,
      frame: 'share-out',
      tabs: SWITCHED,
      play: { from: '◇ Palettes', over: [0.08, 0.7] },
      lead: 'enter',
    },
  ],
  [
    { at: 0, frame: 'market', tabs: LAST, play: { from: '~ ❯ ttheme marketplace', over: [0.04, 0.8] } },
    { at: 0.54, frame: 'browse', tabs: LAST, near: { box: ' alice@pastel ' }, key: '↓' },
  ],
]

interface Area {
  top: number
  left: number
  width: number
  height: number
}

export interface Scene {
  frame: string
  tabs: readonly Tab[]
  rows: number
  typed: number | null
  turn: number | null
  art: number
  area: Area
  spot: Area | null
  most: number
  still: boolean
  key: Cap | null
}

const BOLD = 1

const FAINT = 2

const PROMPT = /^\S+ ❯ ?/

const ENTER_STEPS = 4

const ROW_STEPS = 3

const TEXT_ZOOM = 2

const BOX_ZOOM = 1.7

const NEAR_ZOOM = 2

const LIST_COLS = 39

export function frameAt(data: TourData, name: string, near: boolean): TourFrame | undefined {
  const frame = data.frames[name]

  return near && frame?.near ? { ...frame, ...frame.near } : frame
}

export function textsOf(frame: Printed): string[] {
  return frame.lines.map((runs) =>
    runs
      .map((run) => run[0])
      .join('')
      .trimEnd(),
  )
}

export function rowOf(texts: readonly string[], start: string): number {
  return texts.findIndex((text) => text.startsWith(start))
}

function lastOf(texts: readonly string[]): number {
  return texts.findLastIndex((text) => text !== '') + 1
}

function promptOf(text: string): number {
  return PROMPT.exec(text)?.[0].length ?? 0
}

interface Played {
  rows: number
  typed: number | null
  entered: boolean
}

function played(texts: readonly string[], from: number, to: number, share: number): Played {
  const steps = texts.slice(from, to).map((text) => {
    const typing = promptOf(text) > 0 ? text.length - promptOf(text) : 0

    return typing > 0 ? typing + ENTER_STEPS : text === '' || promptOf(text) > 0 ? 0 : ROW_STEPS
  })

  let left = share * steps.reduce((sum, step) => sum + step, 0)

  for (const [at, step] of steps.entries()) {
    const row = from + at
    const text = texts[row] ?? ''
    const prompt = promptOf(text)

    if (left < step && prompt > 0)
      return { rows: row, typed: Math.min(prompt + Math.floor(left), text.length), entered: left >= step - ENTER_STEPS }

    if (left < step) return { rows: row, typed: null, entered: false }
    left -= step
  }

  const text = texts[to - 1] ?? ''

  return { rows: to, typed: null, entered: promptOf(text) > 0 && promptOf(text) < text.length }
}

function charAt(text: string, col: number): string | undefined {
  let taken = 0

  for (const char of text) {
    if (taken >= col) return taken === col ? char : undefined
    taken += cells(char)
  }

  return undefined
}

export function boxOf(texts: readonly string[], words: string): Area | undefined {
  for (const [top, text] of texts.entries())
    for (let from = text.indexOf('╭'); from >= 0; from = text.indexOf('╭', from + 1)) {
      const to = text.indexOf('╮', from)

      if (to < 0) break

      if (!text.slice(from, to).includes(words)) continue
      const left = cells(text.slice(0, from))
      const bottom = texts.findIndex((one, at) => at > top && charAt(one, left) === '╰')

      if (bottom > top) return { top, left, width: cells(text.slice(from, to)) + 1, height: bottom - top + 1 }
    }

  return undefined
}

function areaOf(texts: readonly string[], { box, since }: Focus): Area | undefined {
  const found = boxOf(texts, box)
  const starts = since === undefined ? -1 : texts.findIndex((text) => text.includes(since))

  if (!found || starts < 0 || since === undefined) return found
  const text = texts[starts] ?? ''
  const left = cells(text.slice(0, text.indexOf(since)))

  return { ...found, left, width: found.left + found.width - left }
}

function listOf(texts: readonly string[], width: number): Area {
  const top = texts.findIndex((text) => text.includes('▾'))
  const bottom = texts.findLastIndex((text) => /^▌? *■? *[a-z-]+.*■ ■/.test(text.slice(0, 40)))

  return { top: Math.max(top, 0), left: 0, width, height: Math.max(bottom - top, 0) + 1 }
}

function sessionOf(texts: readonly string[], name: string, frame: TourFrame): Area {
  const ends = STORY.flat()
    .filter((beat) => beat.frame === name)
    .map(({ play }) => (play?.to === undefined ? lastOf(texts) : rowOf(texts, play.to)))

  const height = Math.max(...ends)

  return { top: 0, left: 0, width: frame.cols ?? Math.max(...texts.slice(0, height).map(cells)), height }
}

const WHOLE: Area = { top: 0, left: 0, width: TOUR_COLS, height: TOUR_ROWS / 2 }

function looksAt(beat: Beat, texts: readonly string[], frame: TourFrame, near: boolean): [Area, Area | null, number] {
  const focus = (near ? beat.near : undefined) ?? beat.focus
  const found = focus && areaOf(texts, focus)

  if (found) return [found, found, near ? NEAR_ZOOM : BOX_ZOOM]

  if (beat.play) return [sessionOf(texts, beat.frame, frame), null, TEXT_ZOOM]

  return near && beat.list ? [listOf(texts, frame.cols ?? LIST_COLS), null, NEAR_ZOOM] : [WHOLE, null, 1]
}

function shareOf(at: number, [from, to]: Span): number {
  return Math.min(1, Math.max(0, (at - from) / (to - from)))
}

export function sceneAt(chapter: number, along: number, data: TourData, near = false): Scene | null {
  const beats = STORY[chapter] ?? []
  const nth = beats.findLastIndex((beat) => beat.at <= along)
  const beat = beats[nth]
  const frame = beat && frameAt(data, beat.frame, near)

  if (!beat || !frame) return null
  const texts = textsOf(frame)
  const at = shareOf(along, [beat.at, beats[nth + 1]?.at ?? 1])
  const [area, spot, most] = looksAt(beat, texts, frame, near)
  const { play, turn } = beat
  const from = play ? rowOf(texts, play.from) : 0
  const to = play?.to === undefined ? lastOf(texts) : rowOf(texts, play.to)

  const { rows, typed, entered } = play
    ? played(texts, from, to, shareOf(at, play.over))
    : { rows: texts.length, typed: null, entered: false }

  const turned = turn ? Math.round(turn[0] + (turn[1] - turn[0]) * at) : null
  const leading = play !== undefined && beat.lead !== undefined && at < play.over[0]

  return {
    frame: beat.frame,
    tabs: beat.tabs,
    rows,
    typed,
    turn: turned,
    art: turned === null ? (beat.bare ? 0 : ART) : turned * TURN,
    area,
    spot,
    most,
    still: play !== undefined,
    key: leading ? (beat.lead ?? null) : entered ? 'enter' : (beat.key ?? null),
  }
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

function lineAt(frame: TourFrame, row: number, turn: number | null): Line {
  const runs = turn !== null && row === frame.dial?.row ? frame.dial.rows[turn] : frame.lines[row]

  return (runs ?? []).map(unpacked)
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

export function shownLine(frame: TourFrame, scene: Pick<Scene, 'rows' | 'typed' | 'turn'>, row: number): Line {
  const line = lineAt(frame, row, scene.turn)

  if (row === scene.rows && scene.typed !== null) return typedLine(line, scene.typed)

  if (row >= scene.rows) return []
  const text = line.map((run) => run.text).join('')
  const last = row === scene.rows - 1 && scene.typed === null && promptOf(text.trimEnd()) > 0

  return last ? typedLine(line, Math.max(text.trimEnd().length, promptOf(`${text.trimEnd()} `))) : line
}

export interface Room {
  width: number
  height: number
  cell: number
  line: number
}

interface Camera {
  x: number
  y: number
  scale: number
  cut: boolean
}

function panned(middle: number, room: number, full: number): number {
  return full <= room ? 0 : Math.min(0, Math.max(room - full, room / 2 - middle))
}

export function cameraOf({ area, most }: Scene, room: Room, near: boolean): Camera {
  const fits = Math.min(
    most,
    room.width / ((area.width + 2) * room.cell),
    room.height / ((area.height + 0.6) * room.line),
  )

  const scale = near ? fits : Math.max(fits, Math.min(1, room.width / ((TOUR_COLS + 1) * room.cell)))
  const [cell, line] = [room.cell * scale, room.line * scale]
  const y = panned((area.top + area.height / 2) * line, room.height, TOUR_ROWS * line)

  return {
    x: panned((area.left + area.width / 2) * cell, room.width, TOUR_COLS * cell),
    y: Math.round(y / line) * line,
    scale,
    cut: TOUR_ROWS * line > room.height + 4,
  }
}
