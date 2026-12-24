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

interface Marked {
  box?: string
  from?: string
  to?: string
}

type Ran = readonly [folder: string, command: string]

interface Take {
  frame: string
  rests: number
  spot: Marked | 'tab'
  near?: Marked
  worn?: string
  tab?: string
  upto?: string
  turn?: readonly [from: number, to: number]
  hub?: Ran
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

const PINNED = { blog: REIMU, api: KONATA }

const OTHERS_PINNED = { blog: MIKU, api: SANAE }

const HUB: Ran = ['~', 'ttheme']

const PIN: Ran = ['~/work', 'ttheme pin']

const PRESET: Ran = ['~', 'ttheme preset']

const SHELL = 'zsh'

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
  hub: HUB,
  bare: true,
  spot: { from: '▾', to: MIKU },
  rests,
})

const tabbed = (palette: string, rests: number): Take => ({
  frame: `use-${palette}`,
  worn: palette,
  tab: palette,
  spot: 'tab',
  rests,
})

function pinnedOf(home: string): Take[] {
  const { blog, api } = [REIMU, KONATA].includes(home) ? OTHERS_PINNED : PINNED
  const reach = { hub: PIN, spot: { box: ` ${home} ` }, near: { from: '→ ~/work', to: 'pinned to' } }
  const map = { frame: `pins-${home}`, rests: 1.3 }

  return [
    { ...reach, frame: `pin-here-${home}`, rests: 1.1 },
    { ...reach, frame: `pin-below-${home}`, rests: 1.5 },
    { ...map, worn: blog, upto: '~/blog ❯', spot: { from: 'blog/' } },
    { ...map, worn: api, upto: '~/work/api ❯', spot: { from: 'api/' } },
    { ...map, spot: { from: 'work/' } },
  ]
}

function storyOf(home: string): readonly (readonly Take[])[] {
  const picture = { frame: `picture-${home}`, hub: HUB, spot: { box: ' Picture ' } }
  const preset = { hub: PRESET, spot: { box: ' Preset ' }, near: { from: '▌ Preset' }, rests: 1.3 }
  const share = `share-${home}`

  return [
    [1, 2, 3].map((ticked) => ({
      frame: `init-${ticked}`,
      upto: 'Tecolot',
      spot: { from: 'Wire which', to: 'Tecolot' },
      rests: ticked === 3 ? 2.2 : 1.1,
    })),
    [listed(home, 0.9), ...after(HUB_UP, home).map((palette) => listed(palette, 0.72)), listed(home, 1.3)],
    [
      { ...picture, turn: [20, 20], rests: 1.2 },
      { ...picture, turn: [20, 4], rests: 0.3 },
      { ...picture, turn: [4, 10], rests: 0.4 },
      { ...picture, frame: `saved-${home}`, rests: 1.6 },
    ],
    [{ frame: `check-${home}`, spot: { from: '✓', to: 'Passes every' }, rests: 3.6 }],
    [tabbed(home, 0.7), ...after(TABS, home).map((palette) => tabbed(palette, 0.8)), tabbed(home, 1.3)],
    pinnedOf(home),
    [
      { ...preset, frame: 'config-home' },
      { ...preset, frame: 'config-work' },
      {
        frame: 'preset',
        away: true,
        bare: true,
        upto: '~ ❯ ttheme preset home',
        spot: { from: ' work  ', to: 'pins' },
        rests: 1.8,
      },
      { frame: 'preset', spot: { from: ' home  ', to: 'pins' }, rests: 1.6 },
    ],
    [
      { frame: share, upto: 'keeps it', spot: { from: home, to: 'keeps it' }, rests: 2.4 },
      {
        frame: share,
        upto: 'Copy the screenshot',
        spot: { from: 'Show it off', to: 'Copy the screenshot' },
        rests: 2,
      },
    ],
    [
      { frame: 'browse', hub: HUB, spot: { box: ' alice@pastel ' }, rests: 2.6 },
      { frame: 'market', spot: { from: 'marketplace add', to: 'updating on its own' }, rests: 2.4 },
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
  title: string
  away: boolean
  rows: number
  turn: number | null
  art: number
  shell: boolean
  area: Area
  spot: Area | null
}

export interface Film {
  shots: Shot[]
  lasts: number
}

const BOLD = 1

const FAINT = 2

const PROMPT = /^\S+ ❯ ?/

const NOTCH = 0.06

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

function rowOf(texts: readonly string[], words: string): number {
  const row = texts.findIndex((text) => text.includes(words))

  if (row < 0) throw new Error(`the tour finds no row "${words}", \`mise run site:tour\` captures it again`)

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

function within(text: string, width: number): string {
  let taken = 0
  let cut = 0

  for (const char of text) {
    taken += cells(char)

    if (taken > width) break
    cut += char.length
  }

  return text.slice(0, cut)
}

const WHOLE: Area = { top: 0, left: 0, width: TOUR_COLS, height: TOUR_ROWS }

function rowsOf(texts: readonly string[], from: string, to: string | undefined, { left, width }: Area): Area {
  const seen = texts.map((text) => within(text, left + width).slice(within(text, left).length))
  const top = seen.findIndex((text) => text.includes(from))
  const bottom = to === undefined ? top : seen.findIndex((text, at) => at >= top && text.includes(to))

  if (top < 0 || bottom < top)
    throw new Error(`the tour finds no rows "${from}" to "${to ?? from}", \`mise run site:tour\` captures them again`)

  const rows = seen.slice(top, bottom + 1).filter((text) => text.trim() !== '')
  const indent = Math.min(...rows.map((text) => cells(text) - cells(text.trimStart())))

  return {
    top,
    left: left + indent,
    width: Math.max(...rows.map((text) => cells(text.trimEnd()))) - indent,
    height: bottom - top + 1,
  }
}

function markedOf(texts: readonly string[], { box, from, to }: Marked, hub: boolean): Area {
  if (box === undefined) return rowsOf(texts, from ?? '', to, hub ? { ...WHOLE, width: PHONE_COLS } : WHOLE)
  const found = boxOf(texts, box)

  return from === undefined
    ? found
    : rowsOf(texts, from, to, { ...found, left: found.left + 1, width: found.width - 2 })
}

function framedOf(texts: readonly string[], spot: Area | null, hub: boolean, near: boolean): Area {
  if (!near) return WHOLE

  if (!hub) return { ...WHOLE, width: Math.max(PHONE_COLS, ...texts.map(cells)) }

  return spot ? { ...spot, left: 0, width: PHONE_COLS } : WHOLE
}

function ranOf(texts: readonly string[], rows: number): Ran {
  const at = texts.findLastIndex((text, row) => row < rows && promptOf(`${text} `) > 0)

  if (at < 0) throw new Error('the tour finds no prompt to name its window by, `mise run site:tour` captures it again')
  const [folder = '', typed = ''] = (texts[at] ?? '').split(' ❯')
  const command = typed.trim()

  return [folder, at === rows - 1 || command === '' ? SHELL : command]
}

export function filmOf(chapter: number, data: TourData, look: Look): Film {
  const shots: Shot[] = []
  const takes = storyOf(look.home)[chapter]
  let at = 0

  if (!takes) throw new Error(`the tour has no story for its chapter ${chapter + 1}`)

  for (const take of takes) {
    const { frame, worn = look.home, tab = look.home, upto, turn } = take
    const { bare = false, away = false } = take
    const hub = take.hub !== undefined
    const texts = textsOf(frameOf(data, frame, look))
    const mark = (look.near && take.near) || take.spot
    const spot = mark === 'tab' ? null : markedOf(texts, mark, hub)
    const rows = upto === undefined ? lastOf(texts) : rowOf(texts, upto) + 1
    const title = [...(take.hub ?? ranOf(texts, rows)), `${TOUR_COLS}×${TOUR_ROWS}`].join(' — ')

    const shoot = (lasts: number, one: Partial<Shot> = {}) => {
      shots.push({
        at,
        frame,
        worn,
        tab,
        title,
        away,
        rows,
        turn: null,
        art: bare ? 0 : ART,
        shell: !hub,
        area: framedOf(texts, spot, hub, look.near),
        spot,
        ...one,
      })
      at += lasts
    }

    if (turn) {
      const [from, to] = turn

      for (let step = from; step !== to; step += Math.sign(to - from)) shoot(NOTCH, { turn: step, art: step * TURN })
      shoot(take.rests, { turn: to, art: to * TURN })
    } else shoot(take.rests)
  }

  return { shots, lasts: at }
}

export function momentAt({ shots, lasts }: Film, share: number, home: string): number {
  const at = share * lasts
  const nth = shots.findLastIndex((shot) => shot.at <= at)
  const own = shots.findIndex((shot, one) => one >= nth && shot.worn === home && shot.tab === home)

  return own === nth ? at : (shots[own]?.at ?? 0)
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

function waitingLine(line: Line, cols: number): Line {
  let left = cols
  const prompt: Line = []

  for (const run of line) {
    if (left <= 0) break
    prompt.push({ ...run, text: run.text.slice(0, left) })
    left -= run.text.length
  }

  return left > 0 ? [...prompt, { text: ' '.repeat(left), t: 1, g: 0 }, CURSOR] : [...prompt, CURSOR]
}

export function linesOf(data: TourData, shot: Shot, look: Look): Line[] {
  const frame = frameOf(data, shot.frame, look)
  const turned = shot.turn === null ? undefined : frameOf(data, 'dial', look).lines[shot.turn]
  const opacity = turned ? textsOf(frame).findIndex((text) => text.includes(OPACITY)) : -1

  return Array.from({ length: TOUR_ROWS }, (_, row) => {
    const line = ((row === opacity ? turned : frame.lines[row]) ?? []).map(unpacked)

    if (row >= shot.rows) return []
    const prompt = row === shot.rows - 1 ? promptOf(`${line.map((run) => run.text).join('')} `) : 0

    return prompt > 0 ? waitingLine(line, prompt) : line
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
  y: number
  scale: number
  cut: boolean
}

const STILL: Camera = { y: 0, scale: 1, cut: false }

const SPARE_ROWS = 0.6

const FADE = 22

export function cameraOf(
  { area, shell, rows }: Pick<Shot, 'area' | 'shell' | 'rows'>,
  { width, height, cell, line }: Room,
  near: boolean,
): Camera {
  if (!near) return STILL
  const across = width / ((area.width + 2) * cell)

  if (shell) {
    const up = Math.max(0, Math.ceil(rows + SPARE_ROWS - height / (line * across)))

    return { y: -up * line * across, scale: across, cut: false }
  }

  const scale = Math.min(across, (height - FADE) / (area.height * line))
  const seen = height / (line * scale)
  const around = seen - area.height
  const middle = Math.min(Math.floor(area.top - around / 2), Math.floor(TOUR_ROWS - seen))
  const up = Math.max(0, around < 3 ? area.top : middle)

  return { y: -up * line * scale, scale, cut: TOUR_ROWS > seen + 0.2 }
}

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

const RIM = { x: 8, y: 3 }

const SPILL = { x: 10, y: 6 }

export function ringOf({ top, left, width, height }: Area, { y, scale }: Camera, room: Room): Box {
  const [wide, tall] = [room.cell * scale, room.line * scale]
  const from = { x: Math.max(-SPILL.x, left * wide - RIM.x), y: Math.max(-RIM.y, y + top * tall - RIM.y) }
  const right = Math.min(room.width + SPILL.x, (left + width) * wide + RIM.x)
  const bottom = Math.min(room.height + SPILL.y, y + (top + height) * tall + RIM.y)

  return { ...from, width: right - from.x, height: bottom - from.y }
}
