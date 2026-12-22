type Env = Record<string, string | undefined>

export type Fits = 'logo' | 'center'

interface Abilities {
  links: boolean
  previews: boolean
  crops?: true
  files: boolean
  moves: boolean
  layers: boolean
  paints: boolean
  focus: boolean
  holds: boolean
  profiles?: true
  switchResets?: true
  repaint?: readonly number[]
  hex?: true
  schemes?: true
  wipes?: true
  views?: true
  resetless?: true
  fits?: Fits
  pads?: true
  tabs?: 'setcolors' | 'frame'
  progress?: Progress
  bus?: true
}

interface Progress {
  percent?: true
}

type Tabled = 'links' | 'focus' | 'profiles' | 'switchResets' | 'holds' | 'fits'

type Optional = { [K in keyof Abilities]-?: undefined extends Abilities[K] ? K : never }[keyof Abilities]

export type Gated = Exclude<Optional, Tabled>

interface Version {
  name: string
  when?: readonly [name: string, value: string]
  packed?: true
}

type Appearance = { appears: 'reports'; listens: true } | { appears?: 'hooks' | 'os'; listens?: true }

export type Traits = Abilities & Appearance

export type Support =
  { mark: '✓'; from?: string; note?: string } | { mark: '△'; from?: string; note: string } | { mark: '✗' }

export type Feature = 'palette' | 'palettePerTab' | 'picture' | 'picturePerTab' | 'systemMode'

export type Clue =
  | { set: string }
  | { unset: string }
  | { equals: readonly [name: string, value: string] }
  | { starts: readonly [name: string, prefix: string] }

interface Row {
  name: string
  url: string
  wired: boolean
  clues: readonly (readonly Clue[])[]
  version?: Version
  engine?: string
  answersFrom?: string
  traits: Traits
  since?: readonly (readonly [trait: Gated, version: string])[]
  support: Record<Feature, Support>
}

const PORTAL_ONLY: Support = {
  mark: '△',
  note: 'On Linux, works if your desktop tells apps when it turns light or dark. On macOS and Windows, also set up a terminal that supports it, such as WezTerm, and keep it open.',
}

const SYSTEM_BESIDE: Support = {
  mark: '△',
  note: 'Also set up a terminal that supports it, such as WezTerm, and keep it open.',
}

const ROWS = {
  ghostty: {
    name: 'Ghostty',
    url: 'https://ghostty.org',
    wired: true,
    clues: [[{ set: 'GHOSTTY_RESOURCES_DIR' }], [{ equals: ['TERM_PROGRAM', 'ghostty'] }]],
    version: { name: 'TERM_PROGRAM_VERSION', when: ['TERM_PROGRAM', 'ghostty'] },
    engine: 'ghostty',
    traits: {
      links: true,
      previews: true,
      crops: true,
      files: true,
      moves: true,
      layers: true,
      paints: true,
      focus: true,
      holds: true,
      listens: true,
      appears: 'reports',
      pads: true,
      progress: {},
    },
    support: {
      palette: { mark: '✓' },
      palettePerTab: { mark: '✓' },
      picture: { mark: '✓' },
      picturePerTab: {
        mark: '✓',
        note: 'Shows the picture of the tab in front. Splits and other windows share it.',
      },
      systemMode: { mark: '✓' },
    },
  },
  iterm2: {
    name: 'iTerm2',
    url: 'https://iterm2.com',
    wired: true,
    clues: [[{ set: 'ITERM_SESSION_ID' }], [{ equals: ['TERM_PROGRAM', 'iTerm.app'] }]],
    version: { name: 'LC_TERMINAL_VERSION', when: ['LC_TERMINAL', 'iTerm2'] },
    engine: 'iTerm2',
    traits: {
      links: true,
      previews: true,
      crops: true,
      files: true,
      moves: true,
      layers: true,
      paints: true,
      focus: true,
      holds: true,
      listens: true,
      profiles: true,
      appears: 'reports',
      repaint: [0, 1],
      fits: 'center',
      tabs: 'setcolors',
      progress: {},
    },
    since: [
      ['progress', '3.6.6'],
      ['crops', '3.7.7'],
    ],
    support: {
      palette: { mark: '✓' },
      palettePerTab: { mark: '✓' },
      picture: { mark: '✓', from: '3.7' },
      picturePerTab: { mark: '✓', from: '3.7' },
      systemMode: { mark: '✓' },
    },
  },
  kitty: {
    name: 'kitty',
    url: 'https://sw.kovidgoyal.net/kitty/',
    wired: true,
    clues: [[{ set: 'KITTY_WINDOW_ID' }]],
    engine: 'kitty',
    traits: {
      links: true,
      previews: true,
      crops: true,
      files: true,
      moves: true,
      layers: true,
      paints: true,
      focus: true,
      holds: true,
      appears: 'hooks',
      fits: 'logo',
      progress: {},
    },
    since: [['progress', '0.39.0']],
    support: {
      palette: { mark: '✓' },
      palettePerTab: { mark: '✓' },
      picture: { mark: '✓' },
      picturePerTab: { mark: '✓' },
      systemMode: { mark: '✓' },
    },
  },
  wezterm: {
    name: 'WezTerm',
    url: 'https://wezterm.org',
    wired: true,
    clues: [[{ set: 'WEZTERM_PANE' }]],
    version: { name: 'TERM_PROGRAM_VERSION', when: ['TERM_PROGRAM', 'WezTerm'] },
    engine: 'WezTerm',
    traits: {
      links: true,
      previews: true,
      crops: true,
      files: true,
      moves: true,
      layers: false,
      paints: true,
      focus: true,
      holds: true,
      appears: 'hooks',
      wipes: true,
      views: true,
      progress: {},
    },
    support: {
      palette: { mark: '✓' },
      palettePerTab: { mark: '✓' },
      picture: { mark: '✓' },
      picturePerTab: { mark: '✓' },
      systemMode: { mark: '✓' },
    },
  },
  alacritty: {
    name: 'Alacritty',
    url: 'https://alacritty.org',
    wired: true,
    clues: [[{ set: 'ALACRITTY_WINDOW_ID' }]],
    traits: {
      links: true,
      previews: false,
      crops: true,
      files: true,
      moves: true,
      layers: true,
      paints: true,
      focus: true,
      holds: true,
    },
    support: {
      palette: { mark: '✓' },
      palettePerTab: { mark: '✓' },
      picture: { mark: '✗' },
      picturePerTab: { mark: '✗' },
      systemMode: PORTAL_ONLY,
    },
  },
  warp: {
    name: 'Warp',
    url: 'https://www.warp.dev',
    wired: true,
    clues: [[{ equals: ['TERM_PROGRAM', 'WarpTerminal'] }]],
    version: { name: 'TERM_PROGRAM_VERSION', when: ['TERM_PROGRAM', 'WarpTerminal'] },
    engine: 'Warp',
    traits: {
      links: true,
      previews: true,
      files: false,
      moves: false,
      layers: false,
      paints: false,
      focus: false,
      holds: true,
      profiles: true,
    },
    support: {
      palette: { mark: '✓' },
      palettePerTab: {
        mark: '✓',
        note: 'Shows the palette of the tab in front. Splits and other windows share it. Needs `sqlite3` to switch with the tab.',
      },
      picture: { mark: '✓' },
      picturePerTab: {
        mark: '✓',
        note: 'Shows the picture of the tab in front. Splits and other windows share it. Needs `sqlite3` to switch with the tab.',
      },
      systemMode: PORTAL_ONLY,
    },
  },
  'terminal-app': {
    name: 'Terminal.app',
    url: 'https://support.apple.com/guide/terminal/welcome/mac',
    wired: true,
    clues: [[{ equals: ['TERM_PROGRAM', 'Apple_Terminal'] }]],
    version: { name: 'TERM_PROGRAM_VERSION', when: ['TERM_PROGRAM', 'Apple_Terminal'] },
    traits: {
      links: false,
      previews: false,
      crops: true,
      files: true,
      moves: true,
      layers: true,
      paints: true,
      focus: true,
      holds: true,
      profiles: true,
      resetless: true,
    },
    support: {
      palette: { mark: '✓' },
      palettePerTab: { mark: '✓' },
      picture: {
        mark: '✓',
        note: 'A palette you add or a picture you change shows its picture after a restart.',
      },
      picturePerTab: { mark: '✓' },
      systemMode: SYSTEM_BESIDE,
    },
  },
  'windows-terminal': {
    name: 'Windows Terminal',
    url: 'https://learn.microsoft.com/windows/terminal/',
    wired: true,
    clues: [[{ set: 'WT_SESSION' }, { unset: 'TERM_PROGRAM' }]],
    traits: {
      links: true,
      previews: false,
      crops: true,
      files: true,
      moves: true,
      layers: true,
      paints: true,
      focus: true,
      holds: false,
      tabs: 'frame',
      progress: {},
    },
    support: {
      palette: { mark: '✓' },
      palettePerTab: { mark: '✓' },
      picture: { mark: '✗' },
      picturePerTab: { mark: '✗' },
      systemMode: SYSTEM_BESIDE,
    },
  },
  konsole: {
    name: 'Konsole',
    url: 'https://apps.kde.org/konsole/',
    wired: true,
    clues: [[{ set: 'KONSOLE_VERSION' }]],
    version: { name: 'KONSOLE_VERSION', packed: true },
    engine: 'Konsole',
    answersFrom: '22.12.0',
    traits: {
      links: false,
      previews: true,
      crops: true,
      files: true,
      moves: true,
      layers: true,
      paints: true,
      focus: true,
      holds: true,
      profiles: true,
      repaint: [0, 1],
      hex: true,
      schemes: true,
      resetless: true,
      progress: { percent: true },
      bus: true,
    },
    since: [['bus', '26.8.3']],
    support: {
      palette: { mark: '✓' },
      palettePerTab: {
        mark: '△',
        from: '26.08.3',
        note: 'Preview shows only the background, text and cursor. A palette you add gets its ANSI colors after a restart.',
      },
      picture: {
        mark: '△',
        from: '26.08.3',
        note: 'A picture you change shows once no tab uses its palette, or after a restart.',
      },
      picturePerTab: { mark: '✓' },
      systemMode: {
        mark: '△',
        note: 'On Linux, works if your desktop tells apps when it turns light or dark. Since Konsole 26.08.3, ANSI colors change after a restart.',
      },
    },
  },
  rio: {
    name: 'Rio',
    url: 'https://rioterm.com',
    wired: true,
    clues: [[{ equals: ['TERM_PROGRAM', 'rio'] }]],
    version: { name: 'TERM_PROGRAM_VERSION', when: ['TERM_PROGRAM', 'rio'] },
    engine: 'Rio',
    traits: {
      links: true,
      previews: false,
      crops: true,
      files: true,
      moves: true,
      layers: true,
      paints: true,
      focus: true,
      holds: true,
      progress: {},
    },
    support: {
      palette: { mark: '✓' },
      palettePerTab: { mark: '✓' },
      picture: { mark: '✗' },
      picturePerTab: { mark: '✗' },
      systemMode: PORTAL_ONLY,
    },
  },
  contour: {
    name: 'Contour',
    url: 'https://contour-terminal.org',
    wired: true,
    clues: [[{ equals: ['TERM_PROGRAM', 'contour'] }]],
    version: { name: 'TERM_PROGRAM_VERSION', when: ['TERM_PROGRAM', 'contour'] },
    engine: 'contour',
    traits: {
      links: true,
      previews: false,
      crops: true,
      files: true,
      moves: true,
      layers: true,
      paints: true,
      focus: true,
      holds: true,
      listens: true,
      switchResets: true,
      appears: 'reports',
      progress: {},
    },
    support: {
      palette: { mark: '△', note: 'A new default palette shows its background after a restart.' },
      palettePerTab: {
        mark: '△',
        note: 'A tab on another palette keeps the default palette’s background.',
      },
      picture: { mark: '✗' },
      picturePerTab: { mark: '✗' },
      systemMode: { mark: '△', note: 'The background changes only after a restart.' },
    },
  },
  rex: {
    name: 'Rex',
    url: 'https://www.superlogical.com/rex',
    wired: false,
    clues: [[{ equals: ['TERM_PROGRAM', 'rex'] }]],
    version: { name: 'TERM_PROGRAM_VERSION', when: ['TERM_PROGRAM', 'rex'] },
    engine: 'rex',
    traits: {
      links: true,
      previews: false,
      crops: true,
      files: true,
      moves: true,
      layers: true,
      paints: true,
      focus: true,
      holds: true,
      listens: true,
      appears: 'reports',
    },
    support: {
      palette: { mark: '△', note: 'New tabs open in Rex’s own theme. Pick a palette in each tab.' },
      palettePerTab: { mark: '✓' },
      picture: { mark: '✗' },
      picturePerTab: { mark: '✗' },
      systemMode: { mark: '△', note: 'Also set up a terminal that supports it, such as WezTerm.' },
    },
  },
  orca: {
    name: 'Orca',
    url: 'https://orca.dev',
    wired: true,
    clues: [[{ equals: ['TERM_PROGRAM', 'Orca'] }]],
    version: { name: 'TERM_PROGRAM_VERSION', when: ['TERM_PROGRAM', 'Orca'] },
    engine: 'xterm.js',
    traits: {
      links: true,
      previews: false,
      crops: true,
      files: true,
      moves: true,
      layers: true,
      paints: true,
      focus: true,
      holds: true,
      listens: true,
      switchResets: true,
    },
    support: {
      palette: { mark: '✓', note: 'Pick `ttheme` as the terminal theme once, under Settings › Terminal.' },
      palettePerTab: {
        mark: '✓',
        from: '1.4.295',
      },
      picture: { mark: '✗' },
      picturePerTab: { mark: '✗' },
      systemMode: PORTAL_ONLY,
    },
  },
  tecolot: {
    name: 'Tecolot',
    url: 'https://tecolot.com',
    wired: true,
    clues: [[{ equals: ['TERM_PROGRAM', 'tecolot'] }], [{ set: 'TECOLOT_RESOURCES_DIR' }]],
    version: { name: 'TERM_PROGRAM_VERSION', when: ['TERM_PROGRAM', 'tecolot'] },
    engine: 'SwiftTerm',
    traits: {
      links: true,
      previews: false,
      crops: true,
      files: true,
      moves: true,
      layers: true,
      paints: true,
      focus: true,
      holds: true,
      switchResets: true,
      appears: 'os',
      progress: {},
    },
    support: {
      palette: {
        mark: '△',
        note: 'Pick `ttheme light` and `ttheme dark` once, under Settings › Profiles › Appearance. New tabs open in a new default palette after a restart.',
      },
      palettePerTab: { mark: '✓' },
      picture: { mark: '✗' },
      picturePerTab: { mark: '✗' },
      systemMode: { mark: '✓' },
    },
  },
  foot: {
    name: 'foot',
    url: 'https://codeberg.org/dnkl/foot',
    wired: true,
    clues: [[{ starts: ['TERM', 'foot'] }]],
    engine: 'foot',
    traits: {
      links: true,
      previews: false,
      crops: true,
      files: true,
      moves: true,
      layers: true,
      paints: true,
      focus: true,
      holds: true,
      listens: true,
      switchResets: true,
    },
    support: {
      palette: {
        mark: '✓',
        from: '1.26',
        note: 'With `foot --server`, restart the server after you change the default palette.',
      },
      palettePerTab: { mark: '✓', note: 'foot has no tabs, so each window has its own palette.' },
      picture: { mark: '✗' },
      picturePerTab: { mark: '✗' },
      systemMode: { mark: '△', note: 'On Linux, works if your desktop tells apps when it turns light or dark.' },
    },
  },
} as const satisfies Record<string, Row>

export type Known = keyof typeof ROWS

export type Wired = { [K in Known]: (typeof ROWS)[K] extends { wired: true } ? K : never }[Known]

export type Terminal = Known | 'editor' | 'unknown'

export function isKnown(name: string): name is Known {
  return Object.hasOwn(ROWS, name)
}

export function isWired(name: string): name is Wired {
  return isKnown(name) && ROWS[name].wired
}

export function isTerminal(name: string): name is Terminal {
  return isKnown(name) || name === 'editor' || name === 'unknown'
}

export const KNOWN: readonly Known[] = Object.keys(ROWS).filter(isKnown)

export const WIRED: readonly Wired[] = KNOWN.filter(isWired)

export const TERMINALS: readonly (Row & { id: Known })[] = KNOWN.map((id) => ({ id, ...ROWS[id] }))

export const TERMINAL_KINDS: readonly Terminal[] = [...KNOWN, 'editor', 'unknown']

export function terminalName(id: Known): string {
  return ROWS[id].name
}

const EDITOR: Traits = {
  links: false,
  previews: false,
  crops: true,
  files: true,
  moves: true,
  layers: true,
  paints: false,
  focus: false,
  holds: true,
}

const UNKNOWN: Traits = {
  links: false,
  previews: false,
  crops: true,
  files: true,
  moves: true,
  layers: true,
  paints: true,
  focus: false,
  holds: true,
}

export function traitsOf(terminal: Terminal): Traits {
  return terminal === 'editor' ? EDITOR : terminal === 'unknown' ? UNKNOWN : ROWS[terminal].traits
}

function numbers(version: string): number[] {
  const parts: number[] = []

  for (const part of version.split(/[.-]/)) {
    if (!/^\d+$/.test(part)) {
      break
    }

    parts.push(Number(part))
  }

  return parts
}

export function atLeast(version: string, since: string): boolean {
  const have = numbers(version)
  const want = numbers(since)

  if (have.length === 0) {
    return false
  }

  for (const [at, need] of want.entries()) {
    const got = have[at] ?? 0

    if (got !== need) {
      return got > need
    }
  }

  return true
}

const ROW: Readonly<Record<Known, Row>> = ROWS

export function versionSource(terminal: Known): Version | undefined {
  return ROW[terminal].version
}

export function sinceOf(terminal: Known): readonly (readonly [trait: Gated, version: string])[] {
  return ROW[terminal].since ?? []
}

export function packedVersion(version: string): string {
  const [year = 0, month = 0, patch = 0] = numbers(version)

  return String(year * 10000 + month * 100 + patch)
}

export function asksVersion(terminal: Terminal): boolean {
  return isKnown(terminal) && ROW[terminal].engine !== undefined && ROW[terminal].version === undefined
}

export function asksFor(terminal: Terminal, trait: Gated): boolean {
  return isKnown(terminal) && asksVersion(terminal) && sinceOf(terminal).some(([gated]) => gated === trait)
}

export function engineOf(terminal: Known): string | undefined {
  return ROW[terminal].engine
}

export function engineIn(reply: string): Known | undefined {
  return KNOWN.find((id) => {
    const engine = ROW[id].engine

    return engine !== undefined && reply.startsWith(engine) && /^(?:$|[( +:-])/.test(reply.slice(engine.length))
  })
}

function answered(terminal: Known, reply: string | undefined): string | undefined {
  const engine = ROW[terminal].engine
  const from = reply === undefined ? undefined : engineIn(reply)

  if (reply === undefined || engine === undefined || from === undefined || ROW[from].engine !== engine) {
    return undefined
  }

  return /^[( ]v?(\d[^)\s]*)/.exec(reply.slice(engine.length))?.[1]
}

function told(terminal: Known, env: Env): string | undefined {
  const source = ROW[terminal].version
  const value = source && (!source.when || env[source.when[0]] === source.when[1]) ? env[source.name] : undefined

  if (!value || !source?.packed) {
    return value || undefined
  }

  const parts = /^(\d{2})(\d{2})(\d{2})$/.exec(value)

  return parts ? `${parts[1]}.${parts[2]}.${Number(parts[3])}` : value
}

export function versionOf(terminal: Terminal, env: Env, reply?: string): string | undefined {
  return isKnown(terminal) ? (told(terminal, env) ?? answered(terminal, reply)) : undefined
}

export function traitsIn(terminal: Terminal, env: Env, reply?: string): Traits {
  const traits = traitsOf(terminal)

  if (!isKnown(terminal)) {
    return traits
  }

  const version = versionOf(terminal, env, reply) ?? ''
  const kept: Traits = { ...traits }

  for (const [trait, needs] of sinceOf(terminal)) {
    if (!atLeast(version, needs)) {
      delete kept[trait]
    }
  }

  return kept
}

export function traitsAt(env: Env): Traits {
  return traitsIn(detectTerminal(env), env)
}

export const EDITORS: readonly { name: string; clue: Clue }[] = [
  { name: 'nvim', clue: { set: 'NVIM' } },
  { name: 'vim', clue: { set: 'VIM_TERMINAL' } },
  { name: 'emacs', clue: { set: 'INSIDE_EMACS' } },
  { name: 'vscode', clue: { equals: ['TERM_PROGRAM', 'vscode'] } },
]

const DETECTION_ORDER = [
  'editor',
  'warp',
  'rio',
  'contour',
  'rex',
  'orca',
  'tecolot',
  'ghostty',
  'kitty',
  'wezterm',
  'alacritty',
  'konsole',
  'iterm2',
  'terminal-app',
  'windows-terminal',
  'foot',
] as const

type Undetected = Exclude<Known, (typeof DETECTION_ORDER)[number]>

export const DETECTION: readonly (Known | 'editor')[] = DETECTION_ORDER satisfies readonly ([Undetected] extends [never]
  ? Known | 'editor'
  : Undetected)[]

export function cluesOf(terminal: Known | 'editor'): readonly (readonly Clue[])[] {
  return terminal === 'editor' ? EDITORS.map((editor) => [editor.clue]) : ROWS[terminal].clues
}

export function outerOf(name: string): string | undefined {
  return name === 'TERM' ? 'TTHEME_OUTER_TERM' : undefined
}

function read(env: Env, name: string): string {
  const outer = outerOf(name)

  return (outer === undefined ? undefined : env[outer]) || env[name] || ''
}

export function holds(env: Env, clue: Clue): boolean {
  if ('set' in clue) {
    return read(env, clue.set) !== ''
  }

  if ('unset' in clue) {
    return read(env, clue.unset) === ''
  }

  if ('equals' in clue) {
    return read(env, clue.equals[0]) === clue.equals[1]
  }

  return read(env, clue.starts[0]).startsWith(clue.starts[1])
}

function cluesHold(env: Env, terminal: Known | 'editor'): boolean {
  return cluesOf(terminal).some((all) => all.every((clue) => holds(env, clue)))
}

export function detectTerminal(env: Env): Terminal {
  const told = env.TTHEME_ADAPTER

  return told && isTerminal(told) ? told : (DETECTION.find((terminal) => cluesHold(env, terminal)) ?? 'unknown')
}

export function ambiguous(env: Env): boolean {
  return (
    !env.TMUX &&
    !env.STY &&
    !cluesHold(env, 'editor') &&
    KNOWN.filter((terminal) => cluesHold(env, terminal)).length > 1
  )
}

export function answersFromOf(terminal: Known): string | undefined {
  return ROW[terminal].answersFrom
}

function silentHere(env: Env, terminal: Known): boolean {
  const from = ROW[terminal].answersFrom

  return from !== undefined && cluesHold(env, terminal) && !atLeast(told(terminal, env) ?? '', from)
}

function mute(env: Env): Known | undefined {
  if (KNOWN.some((terminal) => silentHere(env, terminal))) {
    return undefined
  }

  const rows = KNOWN.filter((terminal) => ROW[terminal].engine === undefined && cluesHold(env, terminal))

  return rows.length === 1 ? rows[0] : undefined
}

export function answering(env: Env, reply: string): Known | undefined {
  if (reply === '') {
    return mute(env)
  }

  const engine = engineIn(reply)

  return engine !== undefined && cluesHold(env, engine) ? engine : undefined
}

export function editorOf(env: Env): string | undefined {
  return EDITORS.find((editor) => holds(env, editor.clue))?.name
}
