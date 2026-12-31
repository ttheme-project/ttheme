import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'
import { test } from 'node:test'
import { shellFiles, shellText } from '../../tests/shell.ts'
import type { PaletteEntry } from '../core/manifest.ts'
import { ambiguous, answering, detectTerminal, type Terminal, TERMINAL_KINDS, traitsOf } from '../core/terminals.ts'
import { ROOT } from '../root.ts'
import { cluesZsh, detectZsh } from './emit/detect.ts'
import { paletteOsc } from './osc.ts'
import { CLEAR, linkable, livePaint, SETTLE_MS } from './terminal.ts'

const root = ROOT
const read = (...path: string[]) => readFileSync(join(root, ...path), 'utf8')

const orla: PaletteEntry = {
  name: 'orla',
  background: '#0e2124',
  foreground: '#e0f4f2',
  cursor: '#39c5bb',
  selection: '#1b3b3e',
  ansi: Array.from({ length: 16 }, (_, i) => `#0000${i.toString(16).padStart(2, '0')}`),
  gate: [11.92, 8.03, 0, 11.92, 1.88],
  backdrop: { slot: 'cursor', color: '#7cc1d6', opacity: 0.2 },
}

const ENVS: Record<string, string>[] = [
  {},
  { GHOSTTY_RESOURCES_DIR: '/x' },
  { TERM_PROGRAM: 'ghostty' },
  { KITTY_WINDOW_ID: '1' },
  { WEZTERM_PANE: '0' },
  { ALACRITTY_WINDOW_ID: '2' },
  { ITERM_SESSION_ID: 'w0' },
  { TERM_PROGRAM: 'iTerm.app' },
  { TERM: 'foot-extra' },
  { TERM_PROGRAM: 'tecolot', TECOLOT_RESOURCES_DIR: '/x' },
  { TERM: 'xterm-ghostty', TERM_PROGRAM: 'ghostty', TECOLOT_RESOURCES_DIR: '/x' },
  { TERM_PROGRAM: 'WarpTerminal', GHOSTTY_RESOURCES_DIR: '/x' },
  { WT_SESSION: 'a-b' },
  { WT_SESSION: 'a-b', TERM_PROGRAM: 'vscode' },
  { TERM_PROGRAM: 'Apple_Terminal' },
  { GHOSTTY_RESOURCES_DIR: '/x', KITTY_WINDOW_ID: '1' },
  { GHOSTTY_RESOURCES_DIR: '/x', TERM_PROGRAM: 'ghostty', CMUX_SURFACE_ID: 's1' },
  { KITTY_WINDOW_ID: '1', WEZTERM_PANE: '0' },
  { WEZTERM_PANE: '0', TERM_PROGRAM: 'Kaku' },
  { TERM_PROGRAM: 'rio', GHOSTTY_RESOURCES_DIR: '/x' },
  { TERM_PROGRAM: 'contour', GHOSTTY_RESOURCES_DIR: '/x' },
  { TERM_PROGRAM: 'rex', GHOSTTY_RESOURCES_DIR: '/x', KITTY_WINDOW_ID: '1' },
  { TERM_PROGRAM: 'Orca', GHOSTTY_RESOURCES_DIR: '/x', KITTY_WINDOW_ID: '0' },
  { ITERM_SESSION_ID: 'w0', TERM_PROGRAM: 'tmux', TERM: 'foot' },
  { KONSOLE_VERSION: '260803' },
  { KONSOLE_VERSION: '260803', WT_SESSION: 'a-b' },
  { KONSOLE_VERSION: '260803', ITERM_SESSION_ID: 'w0' },
  { ALACRITTY_WINDOW_ID: '2', KONSOLE_VERSION: '260803' },
  { NVIM: '/tmp/nvim.sock', TERM_PROGRAM: 'ghostty', GHOSTTY_RESOURCES_DIR: '/x' },
  { VIM_TERMINAL: '901', KITTY_WINDOW_ID: '1' },
  { INSIDE_EMACS: 'vterm', ITERM_SESSION_ID: 'w0', TERM_PROGRAM: 'iTerm.app' },
  { TERM_PROGRAM: 'vscode', GHOSTTY_RESOURCES_DIR: '/x' },
  { WT_SESSION: 'a-b', TERM_PROGRAM: 'Hyper' },
]

test("a kitty started from a Ghostty tab keeps Ghostty's variables, so only its XTVERSION answer, asked because two terminals' clues hold, tells it apart", () => {
  const inherited = { TERM: 'xterm-kitty', TERM_PROGRAM: 'ghostty', GHOSTTY_RESOURCES_DIR: '/x', KITTY_WINDOW_ID: '1' }
  assert.equal(detectTerminal(inherited), 'ghostty')
  assert.equal(ambiguous(inherited), true)
  assert.equal(answering(inherited, 'kitty(0.49.2)'), 'kitty')
  assert.equal(answering(inherited, 'ghostty 1.4.1-main+039bf5cdc'), 'ghostty')
  assert.equal(answering(inherited, 'xterm.js(6.0.0)'), undefined)
  assert.equal(detectTerminal({ ...inherited, TTHEME_ADAPTER: 'kitty' }), 'kitty')
  assert.equal(ambiguous({ GHOSTTY_RESOURCES_DIR: '/x', TERM_PROGRAM: 'ghostty' }), false)
  assert.equal(ambiguous({ ...inherited, NVIM: '/tmp/nvim' }), false)
  assert.equal(ambiguous({ ...inherited, TMUX: '/tmp/tmux' }), false)
})

test("a Tecolot tab declared as xterm-ghostty says it is Ghostty but keeps TECOLOT_RESOURCES_DIR, and SwiftTerm's XTVERSION answer, its build joined with + and ending in a colon, tells it apart", () => {
  const declared = { TERM: 'xterm-ghostty', TERM_PROGRAM: 'ghostty', TECOLOT_RESOURCES_DIR: '/x' }
  assert.equal(ambiguous(declared), true)
  assert.equal(answering(declared, 'SwiftTerm+73aeaec57350:'), 'tecolot')
  assert.equal(answering(declared, 'SwiftTerm 1.2.3:'), 'tecolot')
  assert.equal(answering(declared, 'ghostty 1.3.1'), 'ghostty')
  assert.equal(answering(declared, 'SwiftTermX+1:'), undefined)
  assert.equal(ambiguous({ TERM_PROGRAM: 'tecolot', TECOLOT_RESOURCES_DIR: '/x' }), false)
})

test('an Alacritty or Terminal.app started from a Ghostty tab, which never says its name, is told by answering only the question sent after its name', () => {
  const alacritty = {
    TERM: 'alacritty',
    TERM_PROGRAM: 'ghostty',
    GHOSTTY_RESOURCES_DIR: '/x',
    ALACRITTY_WINDOW_ID: '1',
  }

  const apple = { TERM_PROGRAM: 'Apple_Terminal', GHOSTTY_RESOURCES_DIR: '/x' }
  const block = `source ${join(ROOT, 'shell/layer/state.zsh')}\n${cluesZsh().join('\n')}\n__tt_mute && print -rn -- $REPLY`

  for (const [env, row] of [
    [alacritty, 'alacritty'],
    [apple, 'terminal-app'],
    [{ ...alacritty, TERM_PROGRAM: 'Apple_Terminal' }, undefined],
    [{ TERM: 'xterm-kitty', TERM_PROGRAM: 'ghostty', GHOSTTY_RESOURCES_DIR: '/x', KITTY_WINDOW_ID: '1' }, undefined],
    [{ KONSOLE_VERSION: '260803', WT_SESSION: 'a-b' }, 'windows-terminal'],
  ] as const) {
    assert.equal(ambiguous(env), true)
    assert.equal(answering(env, ''), row)
    assert.equal(spawnSync('zsh', ['-f', '-c', block], { env, encoding: 'utf8' }).stdout, row ?? '')
  }

  assert.equal(ambiguous({ ...alacritty, STY: '1.pts-0.host' }), false)
})

test('detectTerminal answers what the shell layer detects, for every terminal and their overlaps', () => {
  const block = `${detectZsh().join('\n')}\n__tt_detect`

  for (const env of ENVS) {
    const shell = spawnSync('zsh', ['-f', '-c', `${block}\nprint -rn -- $TTHEME_ADAPTER`], {
      env: { PATH: process.env.PATH, ...env },
      encoding: 'utf8',
    })

    assert.equal(shell.stdout, detectTerminal(env), JSON.stringify(env))
  }

  assert.equal(detectTerminal({ TERM_PROGRAM: 'WarpTerminal', GHOSTTY_RESOURCES_DIR: '/x' }), 'warp')
  assert.equal(detectTerminal({ WT_SESSION: 'a-b', TERM_PROGRAM: 'Hyper' }), 'unknown')
  assert.equal(
    detectTerminal({ NVIM: '/tmp/nvim.sock', TERM_PROGRAM: 'ghostty', GHOSTTY_RESOURCES_DIR: '/x' }),
    'editor',
  )
})

test('the shell adapters open find and repaint in part exactly where the traits say', () => {
  for (const shell of ['zsh', 'bash']) {
    const adapters = readdirSync(join(root, 'shell', 'adapters'))
      .filter((file) => !file.startsWith('_') && file.endsWith(`.${shell}`))
      .map((file) => file.slice(0, file.lastIndexOf('.')))

    for (const adapter of adapters) {
      assert.ok(
        TERMINAL_KINDS.some((terminal) => terminal === adapter),
        `shell/adapters/${adapter}.${shell} has no terminal`,
      )
    }

    const code = (adapter: string) => read('shell', 'adapters', `${adapter}.${shell}`)

    const having = (trait: (terminal: Terminal) => boolean) =>
      TERMINAL_KINDS.filter((terminal) => adapters.includes(terminal) && trait(terminal)).toSorted()

    assert.deepEqual(
      adapters
        .filter(
          (a) =>
            code(a).includes(`source "$TTHEME_CODE/adapters/_bg.${shell}"`) &&
            !/^__tt_pv_bg_findable\(\) \{ return 1;? \}$/m.test(code(a)),
        )
        .sort(),
      having((t) => traitsOf(t).previews),
      shell,
    )
    assert.deepEqual(
      adapters.filter((a) => /^__tt_pv_paint\(\)/m.test(code(a))).sort(),
      having((t) => traitsOf(t).repaint !== undefined && t !== 'konsole'),
      shell,
    )
  }
})

test('the bash layer has a file for each zsh file but those of the terminals only macOS has', () => {
  const mac = ['iterm2', 'tecolot', 'terminal-app']

  const named = (shell: string) =>
    ['.', 'layer', 'preview', 'adapters'].flatMap((dir) =>
      readdirSync(join(root, 'shell', dir))
        .filter((file) => file.endsWith(`.${shell}`))
        .map((file) => join(dir, file.slice(0, file.lastIndexOf('.')))),
    )

  assert.deepEqual(
    named('bash').toSorted(),
    named('zsh')
      .filter((file) => !mac.some((terminal) => file === join('adapters', terminal)))
      .toSorted(),
  )
})

test('the layer and preview source each of their parts once, stopping if it fails to load', () => {
  for (const [file, dir] of [
    ['ttheme.zsh', 'layer'],
    ['preview.zsh', 'preview'],
    ['ttheme.bash', 'layer'],
    ['preview.bash', 'preview'],
  ] as const) {
    const lines = readFileSync(join(ROOT, 'shell', file), 'utf8').split('\n')
    const parts = readdirSync(join(ROOT, 'shell', dir)).filter((part) => extname(part) === extname(file))

    for (const part of parts) {
      assert.deepEqual(
        lines.filter((line) => line.includes(`/${dir}/${part}`)).map((line) => line.trim()),
        [`source "$TTHEME_CODE/${dir}/${part}" || return 1`],
        `shell/${file} sources shell/${dir}/${part}`,
      )
    }
  }
})

test('the shared layer names no terminal, and an adapter names only itself', () => {
  const terminals = TERMINAL_KINDS.filter((t) => t !== 'unknown')
  const named = (text: string) => terminals.filter((t) => new RegExp(String.raw`(?<![\w-])${t}(?![\w-])`).test(text))

  for (const shell of ['zsh', 'bash']) {
    assert.deepEqual(named(shellText(`ttheme.${shell}`) + shellText(`preview.${shell}`)), [], shell)

    for (const shared of ['_osc', '_bg', '_startup']) {
      assert.deepEqual(named(read('shell', 'adapters', `${shared}.${shell}`)), [], `${shared}.${shell}`)
    }
  }

  for (const file of readdirSync(join(root, 'shell', 'adapters')).filter((f) => !f.startsWith('_'))) {
    const self = file.slice(0, file.lastIndexOf('.'))
    assert.deepEqual(
      named(read('shell', 'adapters', file)).filter((t) => t !== self),
      [],
      file,
    )
  }
})

test('Konsole is restored in #rrggbb, the only spelling its OSC 10 and 11 read', () => {
  const live = livePaint({ KONSOLE_VERSION: '260803' }, true)
  assert.ok(live)
  assert.deepEqual(live.slots, [0, 1])
  assert.equal(
    live.restore(
      new Map([
        ['11', 'rgb:2323/2626/2727'],
        ['10', 'rgb:fcfc/fcfc/fcfc'],
      ]),
    ),
    '\x1b]11;#232627\x1b\\\x1b]10;#fcfcfc\x1b\\\x1b]19;#fcfcfc\x1b\\\x1b]21;cursor_text=#232627\x1b\\',
  )
})

test('a palette is worn by its profile, with its colors, in a wired Konsole, and not at all in an unwired one', () => {
  const live = livePaint({ KONSOLE_VERSION: '260803' }, true)
  assert.ok(live)
  assert.equal(
    live.wear(orla, ['konsole']),
    '\x1b]11;#0e2124\x1b\\\x1b]10;#e0f4f2\x1b\\\x1b]50;CustomCursorColor=#39c5bb\x07',
  )
  assert.equal(live.wear(orla, ['ghostty']), undefined)
  assert.ok(livePaint({ GHOSTTY_RESOURCES_DIR: '/x' }, true)?.wear(orla, [])?.includes('\x1b]4;15;'))
})

test('a live repaint goes nowhere the shell layer keeps its colors off', () => {
  assert.equal(livePaint({ GHOSTTY_RESOURCES_DIR: '/x' }, false), undefined)
  assert.equal(livePaint({ GHOSTTY_RESOURCES_DIR: '/x', NO_COLOR: '1' }, true), undefined)
  assert.equal(livePaint({ GHOSTTY_RESOURCES_DIR: '/x', TMUX: '/tmp/tmux-501/default,1,0' }, true), undefined)
  assert.equal(livePaint({ TERM_PROGRAM: 'WarpTerminal' }, true), undefined)
})

test('iTerm2 is repainted in its background and foreground at once and in the rest once the cursor settles, a few colors at a time, each OSC color being a profile change', async () => {
  const written: string[] = []
  const live = livePaint({ ITERM_SESSION_ID: 'w0' }, true, (text) => written.push(text))
  assert.ok(live)
  const texts = { selects: true, cursorText: true, tabs: 'setcolors' } as const
  const select = '\x1b]19;#e0f4f2\x1b\\'
  assert.equal(
    live.paint({ ...orla, background: '#000000' }),
    `\x1b]11;#000000\x1b\\\x1b]10;#e0f4f2\x1b\\${select}\x1b]21;cursor_text=#000000\x1b\\`,
  )
  assert.equal(live.paint(orla), `\x1b]11;#0e2124\x1b\\\x1b]10;#e0f4f2\x1b\\${select}\x1b]21;cursor_text=#0e2124\x1b\\`)
  await new Promise((resolve) => setTimeout(resolve, SETTLE_MS + 300))
  assert.deepEqual(
    written.map((text) => text.split('\x1b\\').length - 1),
    [4, 4, 4, 4, 2],
  )
  const rest = Array.from({ length: 18 }, (_, i) => i + 2)
  assert.equal(
    written.join(''),
    [0, 4, 8, 12, 16].map((at) => paletteOsc(orla, rest.slice(at, at + 4), texts)).join(''),
  )

  const saved = new Map([
    ['11', 'rgb:1111/1111/1111'],
    ['10', 'rgb:eeee/eeee/eeee'],
  ])

  assert.ok(
    live.restore(saved).startsWith('\x1b]11;rgb:1111/1111/1111\x1b\\\x1b]10;rgb:eeee/eeee/eeee\x1b\\\x1b]112\x1b\\'),
  )
  assert.ok(live.restore(saved).includes('\x1b]104;15\x1b\\'))
  assert.ok(
    live
      .restore(saved)
      .endsWith('\x1b]19;rgb:eeee/eeee/eeee\x1b\\\x1b]21;cursor_text=#111111\x1b\\\x1b]1337;SetColors=tab=default\x07'),
  )
})

test('an iTerm2 repaint that never settled restores the background and foreground alone, and nothing it meant to send arrives after', async () => {
  const written: string[] = []
  const live = livePaint({ ITERM_SESSION_ID: 'w0' }, true, (text) => written.push(text))
  assert.ok(live)
  live.paint(orla)
  assert.equal(
    live.restore(new Map([['11', 'rgb:1111/1111/1111']])),
    '\x1b]11;rgb:1111/1111/1111\x1b\\\x1b]110\x1b\\\x1b]119\x1b\\\x1b]21;cursor_text=#111111\x1b\\',
  )
  await new Promise((resolve) => setTimeout(resolve, SETTLE_MS + 300))
  assert.deepEqual(written, [])
})

test('iTerm2 is put back on the profile the tab wore when the shell switches profiles and the tab is not dyed, its colors reset first, since iTerm2 keeps what a reset goes back to across a switch', () => {
  const tab = { ITERM_SESSION_ID: 'w0', TTHEME_ITERM_SWITCH: '1', TTHEME_ITERM_DYED: '0' }
  const reset = '\x1b]111\x1b\\\x1b]110\x1b\\\x1b]119\x1b\\\x1b]21;cursor_text\x1b\\'
  assert.equal(
    livePaint({ ...tab, TTHEME_ITERM_SHOWN: 'wren' }, true)?.restore(new Map()),
    `\x1b[?2026h${reset}\x1b]1337;SetProfile=ttheme: wren\x07\x1b[?2026l`,
  )
  assert.equal(
    livePaint({ ...tab, TTHEME_ITERM_SHOWN: 'default' }, true)?.restore(new Map()),
    `\x1b[?2026h${reset}\x1b]1337;SetProfile=ttheme: default\x07\x1b[?2026l`,
  )

  for (const env of [
    { ...tab, TTHEME_ITERM_SHOWN: '' },
    { ...tab, TTHEME_ITERM_SHOWN: 'wren', TTHEME_ITERM_DYED: '1' },
    { ...tab, TTHEME_ITERM_SHOWN: 'wren', TTHEME_ITERM_SWITCH: '' },
  ]) {
    assert.equal(livePaint(env, true)?.restore(new Map()), reset)
  }
})

test('a tab that never painted is given back by resets, never by the colors it answers, which foot gives as #000000 for a cursor or selection its theme leaves out', async () => {
  for (const env of [{ TERM: 'foot' }, { ITERM_SESSION_ID: 'w0' }, { GHOSTTY_RESOURCES_DIR: '/x' }]) {
    const live = livePaint(env, true, () => {})
    assert.ok(live)
    const saved = await live.saved()
    assert.equal(saved.size, 0)
    live.paint(orla)
    const restore = live.restore(saved)
    assert.ok(restore.includes('\x1b]111\x1b\\'))
    assert.ok(!restore.includes('\x1b]12;') && !restore.includes('\x1b]17;'))
    live.stop?.()
  }
})

test('a restore puts back every color a repaint sent, resetting the ones the terminal never reported', () => {
  const live = livePaint({ GHOSTTY_RESOURCES_DIR: '/x' }, true)
  assert.ok(live)
  assert.equal(live.slots.length, 20)
  const restore = live.restore(new Map([['11', 'rgb:1111/1111/1111']]))
  assert.ok(restore.startsWith('\x1b]11;rgb:1111/1111/1111\x1b\\\x1b]110\x1b\\\x1b]112\x1b\\\x1b]117\x1b\\'))
  assert.ok(restore.endsWith('\x1b]104;15\x1b\\\x1b]119\x1b\\\x1b]21;cursor_text=#111111\x1b\\'))
})

test('every screen clear goes through CLEAR, which iTerm2 does not push into its scrollback', () => {
  assert.ok(!CLEAR.includes('\x1b[2J') && !CLEAR.includes('\x1b[H\x1b[J'))

  const sources = [
    ...readdirSync(join(root, 'src'), { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
      .map((file) => join('src', file)),
    ...shellFiles(),
  ]

  const clears = /(?:\\x1b|\\e|\\033)\[2J|(?:\\x1b|\\e|\\033)\[H(?:\\x1b|\\e|\\033)\[J/
  assert.deepEqual(
    sources.filter((file) => clears.test(read(file))),
    [],
  )
})

test('every function the shell calls on its own runs under zsh defaults, whatever options a .zshrc set', () => {
  const layer = [
    shellText('ttheme.zsh'),
    shellText('preview.zsh'),
    ...readdirSync(join(root, 'shell', 'adapters'))
      .filter((file) => file.endsWith('.zsh'))
      .map((file) => read('shell', 'adapters', file)),
  ].join('\n')

  const called = [
    'ttheme',
    ...[...layer.matchAll(/(?:add-zsh-hook [a-z]+|zle -N|add-zle-hook-widget [a-z-]+|compdef) (__tt_\w+)/g)].map(
      ([, name]) => name ?? '',
    ),
    ...[...layer.matchAll(/^\s*(TRAP[A-Z]+)\(\) \{/gm)].map(([, name]) => name ?? ''),
  ]

  assert.ok(called.length > 8)

  for (const name of new Set(called)) {
    const first = new RegExp(`^\\s*${name}\\(\\) \\{\\n\\s*(.*)$`, 'm').exec(layer)?.[1]
    assert.equal(first, 'emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}', name)
  }
})

test('a terminal shows pictures only where mise run compat never saw kitty graphics fail, places them again after every erase only where it saw EL take them, and layers them under cells only where it saw that work', () => {
  const [head = [], ...rows] = read('tests', 'compat', 'expect.tsv')
    .trim()
    .split('\n')
    .map((line) => line.split('\t'))

  const measured = (terminal: Terminal, id: string) => rows.find((row) => row[0] === id)?.[head.indexOf(terminal)]

  for (const terminal of TERMINAL_KINDS) {
    const { previews, crops, layers, wipes } = traitsOf(terminal)
    const el = measured(terminal, 'kitty-el')

    if (el === 'pass' || el === 'fail') {
      assert.equal(wipes === true, el === 'fail', `${terminal}: compat measured kitty-el ${el}`)
    }

    if (!previews) {
      continue
    }

    assert.notEqual(
      measured(terminal, 'kitty-graphics'),
      'fail',
      `${terminal} shows pictures, but compat measured kitty-graphics failing there`,
    )
    const under = measured(terminal, 'kitty-under-bg')

    if (under === 'pass' || under === 'fail') {
      assert.equal(layers, under === 'pass', `${terminal}: compat measured kitty-under-bg ${under}`)
    }

    const crop = measured(terminal, 'kitty-crop')

    if (crop === 'pass' || crop === 'fail') {
      assert.equal(!crops, crop === 'fail', `${terminal}: compat measured kitty-crop ${crop}`)
    }
  }
})

test('Konsole opens links only where the default profile, or a profile it inherits, allows escaped links', () => {
  const home = mkdtempSync(join(tmpdir(), 'ttheme-konsole-links-'))
  const data = join(home, 'share')

  const env = {
    KONSOLE_VERSION: '260803',
    XDG_CONFIG_HOME: home,
    XDG_DATA_HOME: data,
    XDG_DATA_DIRS: join(home, 'none'),
  }

  mkdirSync(join(data, 'konsole'), { recursive: true })
  writeFileSync(join(home, 'konsolerc'), '[Desktop Entry]\nDefaultProfile=ttheme-orla.profile\n')
  writeFileSync(
    join(data, 'konsole', 'ttheme-orla.profile'),
    '[Appearance]\nColorScheme=ttheme-orla\n\n[General]\nParent=Own.profile\n',
  )
  writeFileSync(join(data, 'konsole', 'Own.profile'), '[General]\nName=Own\n')
  assert.equal(linkable(env), false)
  writeFileSync(
    join(data, 'konsole', 'Own.profile'),
    '[General]\nName=Own\n\n[Interaction Options]\nAllowEscapedLinks=true\n',
  )
  assert.equal(linkable(env), true)
  writeFileSync(
    join(data, 'konsole', 'ttheme-orla.profile'),
    '[General]\nParent=Own.profile\n\n[Interaction Options]\nAllowEscapedLinks=false\n',
  )
  assert.equal(linkable(env), false)
})
