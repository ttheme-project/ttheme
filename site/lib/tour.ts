import { passes } from '@/lib/gate'
import { type Line, linesOf } from '@/lib/terminal'
import type { Theme } from '@/lib/themes'
import { GATE_RULES } from '../../src/core/contrast.ts'
import { TERMINALS } from '../../src/core/terminals.ts'

export const STOPS = ['tab', 'tui', 'check', 'picture', 'pin', 'preset', 'share', 'market', 'terminals'] as const

export type Stop = (typeof STOPS)[number]

export interface TourStop {
  id: Stop
  title: string
  text: string
  command: string
  window: string
}

export const TOUR: readonly TourStop[] = [
  {
    id: 'tab',
    title: 'A different one per tab',
    text: 'Every tab wears its own palette.',
    command: 'ttheme use',
    window: 'ttheme / per tab',
  },
  {
    id: 'tui',
    title: 'One screen for all of it',
    text: 'Preview, Browse and Config on one screen.',
    command: 'ttheme',
    window: 'ttheme / Browse',
  },
  {
    id: 'check',
    title: 'Pretty, and easy to read',
    text: 'WCAG contrast: 7:1 for text, 4.5:1 for accents and the cursor.',
    command: 'ttheme check --fix',
    window: 'ttheme / check',
  },
  {
    id: 'picture',
    title: 'A picture that fits',
    text: 'Find your character on danbooru, konachan and yande.re, then cut and tint it.',
    command: 'ttheme',
    window: 'ttheme / Preview',
  },
  {
    id: 'pin',
    title: 'Each project in its own colors',
    text: 'A palette per folder, repository or ssh host.',
    command: 'ttheme pin',
    window: 'ttheme / pins',
  },
  {
    id: 'preset',
    title: 'A preset for every setup',
    text: 'Switch every tab to a whole setup at once.',
    command: 'ttheme preset work',
    window: 'ttheme / Config',
  },
  {
    id: 'share',
    title: 'Send it as a link',
    text: 'A link and a QR code, pictures included.',
    command: 'ttheme share',
    window: 'ttheme / share',
  },
  {
    id: 'market',
    title: 'Publish a marketplace',
    text: 'A GitHub repository anyone adds with one command.',
    command: 'ttheme marketplace add alice/ttheme-pastel',
    window: 'ttheme / marketplace',
  },
  {
    id: 'terminals',
    title: 'Works where you already type',
    text: 'Fourteen terminals today, and more places to come.',
    command: 'npx ttheme init',
    window: 'ttheme / init',
  },
]

export const EDGES = ['original', 'cut', 'sticker'] as const

export type Edge = (typeof EDGES)[number]

export const PLACES = ['~/work/api', '~/blog', 'ssh:nas'] as const

export type Place = (typeof PLACES)[number]

export const PRESETS = ['default', 'work', 'stream'] as const

export type Preset = (typeof PRESETS)[number]

export const FIRST_STRENGTH = 55

export interface TourState {
  stop: Stop
  edge: Edge
  strength: number
  place: Place
  preset: Preset
}

export const FIRST_STATE: TourState = {
  stop: 'tab',
  edge: 'cut',
  strength: FIRST_STRENGTH,
  place: PLACES[0],
  preset: PRESETS[0],
}

export const TABS = 3

export function tabsOf(cast: readonly Theme[]): Theme[] {
  return cast.slice(0, TABS)
}

export function pinnedOf(cast: readonly Theme[], place: Place): Theme {
  return (cast[TABS + PLACES.indexOf(place)] ?? cast[0]) as Theme
}

export function presetOf(cast: readonly Theme[], preset: Preset): Theme {
  return (cast[PRESETS.indexOf(preset)] ?? cast[0]) as Theme
}

const PROMPT = '«2»~ «B5»❯ «»'

const RULE = `«8»${'─'.repeat(46)}`

const LINK = 'https://ttheme.dev/builder/tt8:…'

const QR_SIZE = 17

function finder(x: number, y: number, left: number, top: number): boolean {
  const [dx, dy] = [x - left, y - top]

  if (dx < 0 || dy < 0 || dx > 4 || dy > 4) return false

  return dx === 0 || dy === 0 || dx === 4 || dy === 4 || (dx === 2 && dy === 2)
}

function dark(x: number, y: number): boolean {
  if (finder(x, y, 0, 0) || finder(x, y, 12, 0) || finder(x, y, 0, 12)) return true

  if ((x < 6 && y < 6) || (x > 10 && y < 6) || (x < 6 && y > 10)) return false

  return (x * 7 + y * 13 + x * y * 3) % 5 < 2
}

function qrLines(): string[] {
  return Array.from({ length: Math.ceil(QR_SIZE / 2) }, (_, row) =>
    Array.from({ length: QR_SIZE }, (_, x) => {
      const [top, bottom] = [dark(x, row * 2), row * 2 + 1 < QR_SIZE && dark(x, row * 2 + 1)]

      if (top && bottom) return '█'

      if (top) return '▀'

      return bottom ? '▄' : ' '
    }).join(''),
  )
}

function padded(text: string, width: number): string {
  return text.padEnd(width)
}

function tabLines(theme: Theme): Line[] {
  return linesOf([
    `${PROMPT}ttheme use ${theme.name}`,
    '«8»this tab only',
    `${PROMPT}git status -sb`,
    '## «2»main«»...«1»origin/main',
    '«1» M«» src/app.ts',
    '«1»??«» notes.md',
    `${PROMPT}ls -F`,
    '«B4»docs/«»  «B4»src/«»  «B2»setup.sh*«»  README.md',
    `${PROMPT}«c» `,
  ])
}

function tuiLines(theme: Theme, cast: readonly Theme[]): Line[] {
  const rows = cast.slice(0, 4).flatMap((one) => {
    const name = padded(one.name, 24)
    const work = `«b» ${one.work?.name ?? 'Original'}`

    if (one.name === theme.name) return [work, `   ${name}«2»● in use`]

    if (one.name === cast[1]?.name) return [work, `«s»   ${name}«8»enter to use «»`]

    return [work, `   ${one.name}`]
  })

  return linesOf([' Preview   «s» Browse «»   Config', RULE, ...rows, RULE, '«8» ↑↓ move   enter use   tab next tab'])
}

function checkLines(theme: Theme): Line[] {
  const rows = GATE_RULES.flatMap((rule, index) => {
    const value = theme.gate[index]

    if (rule.unit !== 'ratio' || value === undefined || !Number.isFinite(value) || rule.min === undefined) return []
    const ok = passes({ value, min: rule.min })

    return [`${ok ? '«2»✓' : '«3»△'}«» ${padded(rule.label, 30)}«b»${value.toFixed(2)}:1«»  «8»needs ${rule.min}:1`]
  })

  return linesOf([`${PROMPT}ttheme check ${theme.name}`, ...rows])
}

function pictureLines(edge: Edge, strength: number): Line[] {
  return linesOf([
    `${PROMPT}ttheme`,
    ' Preview › «b»Search picture',
    '',
    ' «8»sites     «»danbooru, konachan, yande.re',
    ` «8»edge      «b»${edge}`,
    ' «8»tint      «»cursor',
    ` «8»strength  «b»${strength}`,
  ])
}

function pinLines(cast: readonly Theme[], place: Place): Line[] {
  const theme = pinnedOf(cast, place)
  const enter = place.startsWith('ssh:') ? `ssh ${place.slice(4)}` : `cd ${place}`
  const here = place.startsWith('ssh:') ? place.slice(4) : place

  const tree = PLACES.map((one, index) => {
    const branch = index === PLACES.length - 1 ? '└─' : '├─'
    const row = `${branch} «4»${padded(one, 12)}«» ${pinnedOf(cast, one).name}`

    return one === place ? `${row}  «8»you are here` : row
  })

  return linesOf([
    `${PROMPT}${enter}`,
    `«8»${theme.name}, pinned here`,
    `«2»${here} «B5»❯ «»ttheme pins`,
    '~/',
    ...tree,
  ])
}

function presetLines(cast: readonly Theme[], preset: Preset): Line[] {
  const choices = PRESETS.map((one) => (one === preset ? `«K7» ${one} «»` : ` ${one} `)).join(' ')

  return linesOf([
    ' Preview   Browse   «s» Config «»',
    RULE,
    ` «b»Preset«»     ${choices}`,
    ' «8»Look',
    ' Mode       system',
    ' Pictures   on',
    ' «8»Startup',
    ` Default    ${presetOf(cast, preset).name}`,
    RULE,
    '«8» ←→ change   tab next tab',
  ])
}

function shareLines(theme: Theme): Line[] {
  const qr = qrLines()

  return linesOf([
    `${PROMPT}ttheme share ${theme.name}`,
    ...qr.map((row, index) =>
      index === 3 ? `  ${row}   «4»${LINK}` : index === 4 ? `  ${row}   «8»c copy` : `  ${row}`,
    ),
    '',
    '«8»on another machine',
    `${PROMPT}ttheme add ${LINK}`,
    `«2»✓«» ${theme.name}, pictures included`,
  ])
}

function marketLines(): Line[] {
  return linesOf([
    `${PROMPT}ttheme marketplace init pastel`,
    '«2»✓«» alice@pastel',
    `${PROMPT}ttheme share`,
    ' Share as   a link   «s» a GitHub marketplace «»',
    '«2»✓«» github.com/alice/ttheme-pastel',
    '',
    '«8»anyone, anywhere',
    `${PROMPT}ttheme marketplace add alice/ttheme-pastel`,
    '«2»✓«» alice@pastel  «8»updates on its own',
  ])
}

const PER_ROW = 3

const PICKED = 3

function terminalLines(): Line[] {
  const names = TERMINALS.map((terminal, index) => `${index < PICKED ? '«6»◉«»' : '○'} ${padded(terminal.name, 17)}`)

  const rows = Array.from({ length: Math.ceil(names.length / PER_ROW) }, (_, row) =>
    `  ${names.slice(row * PER_ROW, row * PER_ROW + PER_ROW).join('')}`.trimEnd(),
  )

  return linesOf([`${PROMPT}npx ttheme init`, 'Which terminals should ttheme wire?', ...rows])
}

export function tourLines(stop: Stop, theme: Theme, cast: readonly Theme[], state: TourState): Line[] {
  if (stop === 'tui') return tuiLines(theme, cast)

  if (stop === 'check') return checkLines(theme)

  if (stop === 'picture') return pictureLines(state.edge, state.strength)

  if (stop === 'pin') return pinLines(cast, state.place)

  if (stop === 'preset') return presetLines(cast, state.preset)

  if (stop === 'share') return shareLines(theme)

  if (stop === 'market') return marketLines()

  if (stop === 'terminals') return terminalLines()

  return tabLines(theme)
}

export function shownTheme(cast: readonly Theme[], tab: Theme, state: TourState): Theme {
  if (state.stop === 'pin') return pinnedOf(cast, state.place)

  if (state.stop === 'preset') return presetOf(cast, state.preset)

  return tab
}
