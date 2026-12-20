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

export type Support = { mark: '✓' | '✗'; note?: string } | { mark: '△'; note: string }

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
  palette: Support
  picture: Support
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
    palette: { mark: '✓' },
    picture: { mark: '△', note: 'One picture for the whole app, set by the tab in front.' },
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
    palette: { mark: '✓' },
    picture: { mark: '✓', note: 'Needs iTerm2 3.7 or later.' },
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
    palette: { mark: '✓' },
    picture: { mark: '✓' },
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
    palette: { mark: '✓' },
    picture: { mark: '✓' },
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
    palette: { mark: '✓' },
    picture: { mark: '✗' },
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
    palette: {
      mark: '△',
      note: 'One theme for the whole app, set by the tab in front, and the split panes of a tab share it.',
    },
    picture: { mark: '△', note: 'One picture for the whole app, set by the tab in front.' },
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
    palette: { mark: '✓' },
    picture: {
      mark: '✓',
      note: 'A palette added or a picture pinned while Terminal runs shows its picture once Terminal restarts.',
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
    palette: { mark: '✓' },
    picture: { mark: '✗' },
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
    palette: {
      mark: '✓',
      note: 'From Konsole 26.08.3 a tab changes palette by switching profile over D-Bus: a hover in preview shows only the background, text and cursor, and a palette added or a mode switched while Konsole runs gets its ANSI colors once it restarts.',
    },
    picture: {
      mark: '✓',
      note: 'From Konsole 26.08.3 a changed picture shows once no tab wears its palette or Konsole restarts.',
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
    palette: { mark: '✓' },
    picture: { mark: '✗' },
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
    palette: {
      mark: '△',
      note: 'A tab on another palette keeps the background of the palette Contour started with.',
    },
    picture: { mark: '✗' },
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
    palette: { mark: '✓' },
    picture: { mark: '✗' },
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
    palette: { mark: '✓', note: 'Needs Orca 1.4.295 or later, which keeps the colors of a tab while it is hidden.' },
    picture: { mark: '✗' },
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
    palette: {
      mark: '△',
      note: 'New tabs open on it once a profile picks the themes "ttheme light" and "ttheme dark", and a new default or mode reaches them when Tecolot restarts, since it reads its themes once, when it starts.',
    },
    picture: { mark: '✗' },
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
    palette: {
      mark: '△',
      note: 'New windows open on it from foot 1.26, and a `foot --server` opens them on the palette it started with until it restarts.',
    },
    picture: { mark: '✗' },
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

const RANK = { '✓': 0, '△': 1, '✗': 2 }

function cell(support: Support): string {
  return support.note ? `${support.mark} ${support.note}` : support.mark
}

export function supportTable(): string {
  const rows = TERMINALS.toSorted(
    (a, b) =>
      RANK[a.picture.mark] - RANK[b.picture.mark] ||
      RANK[a.palette.mark] - RANK[b.palette.mark] ||
      a.name.toLowerCase().localeCompare(b.name.toLowerCase()),
  )

  return [
    '| | Palette | Picture |',
    '|---|---|---|',
    ...rows.map((row) => `| ${row.name} | ${cell(row.palette)} | ${cell(row.picture)} |`),
  ].join('\n')
}
