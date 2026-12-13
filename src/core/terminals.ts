type Env = Record<string, string | undefined>

export type Fits = 'logo' | 'center'

interface Abilities {
  links: boolean
  previews: boolean
  bands: boolean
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
  selects?: true
  cursorText?: true
  tabs?: 'setcolors' | 'frame'
  progress?: Progress
}

interface Progress {
  since?: readonly [name: string, version: string]
  percent?: true
}

type Appearance = { appears: 'reports'; listens: true } | { appears?: 'hooks'; listens?: true }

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
  traits: Traits
  palette: Support
  picture: Support
}

const ROWS = {
  ghostty: {
    name: 'Ghostty',
    url: 'https://ghostty.org',
    wired: true,
    clues: [[{ set: 'GHOSTTY_RESOURCES_DIR' }], [{ equals: ['TERM_PROGRAM', 'ghostty'] }]],
    traits: {
      links: true,
      previews: true,
      bands: false,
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
    traits: {
      links: true,
      previews: true,
      bands: true,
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
      selects: true,
      tabs: 'setcolors',
      progress: { since: ['LC_TERMINAL_VERSION', '3.6.6'] },
    },
    palette: { mark: '✓' },
    picture: { mark: '✓', note: 'Needs iTerm2 3.7 or later.' },
  },
  kitty: {
    name: 'kitty',
    url: 'https://sw.kovidgoyal.net/kitty/',
    wired: true,
    clues: [[{ set: 'KITTY_WINDOW_ID' }]],
    traits: {
      links: true,
      previews: true,
      bands: false,
      files: true,
      moves: true,
      layers: true,
      paints: true,
      focus: true,
      holds: true,
      appears: 'hooks',
      fits: 'logo',
      selects: true,
      cursorText: true,
    },
    palette: { mark: '✓' },
    picture: { mark: '✓' },
  },
  wezterm: {
    name: 'WezTerm',
    url: 'https://wezterm.org',
    wired: true,
    clues: [[{ set: 'WEZTERM_PANE' }]],
    traits: {
      links: true,
      previews: true,
      bands: false,
      files: true,
      moves: true,
      layers: false,
      paints: true,
      focus: true,
      holds: true,
      appears: 'hooks',
      wipes: true,
      views: true,
      selects: true,
      progress: { since: ['TERM_PROGRAM_VERSION', '20250210'] },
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
      bands: false,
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
    traits: {
      links: true,
      previews: true,
      bands: true,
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
    traits: {
      links: false,
      previews: false,
      bands: false,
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
      bands: false,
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
    traits: {
      links: false,
      previews: true,
      bands: false,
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
    },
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
    traits: {
      links: true,
      previews: false,
      bands: false,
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
    traits: {
      links: true,
      previews: false,
      bands: false,
      files: true,
      moves: true,
      layers: true,
      paints: true,
      focus: true,
      holds: true,
      listens: true,
      switchResets: true,
      appears: 'reports',
      selects: true,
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
    traits: {
      links: true,
      previews: false,
      bands: false,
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
    traits: {
      links: true,
      previews: false,
      bands: false,
      files: true,
      moves: true,
      layers: true,
      paints: true,
      focus: true,
      holds: true,
      listens: true,
      switchResets: true,
    },
    palette: { mark: '✓' },
    picture: { mark: '✗' },
  },
  foot: {
    name: 'foot',
    url: 'https://codeberg.org/dnkl/foot',
    wired: true,
    clues: [[{ starts: ['TERM', 'foot'] }]],
    traits: {
      links: true,
      previews: false,
      bands: false,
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
  bands: false,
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
  bands: false,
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

export function detectTerminal(env: Env): Terminal {
  return (
    DETECTION.find((terminal) => cluesOf(terminal).some((all) => all.every((clue) => holds(env, clue)))) ?? 'unknown'
  )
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
