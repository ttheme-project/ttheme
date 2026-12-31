import { dlopen, FFIType } from 'bun:ffi'
import { Database } from 'bun:sqlite'
import { execFileSync } from 'node:child_process'
import {
  appendFileSync,
  chmodSync,
  lstatSync,
  lutimesSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs'
import { rm } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { loadCommons } from '../../src/cli/build.ts'
import { find, readPackaged } from '../../src/store/available.ts'
import { readInstalled, writeInstalled } from '../../src/store/installed.ts'
import { homesOf, ttCache, ttData } from '../../src/store/paths.ts'
import { withSetting } from '../../src/store/wiring.ts'
import { TERMINAL_DOMAIN } from '../../src/terminals/terminal-app.ts'
import { installTestPicture } from '../picture.ts'
import { COLS, footTerminfo, ITERM_SUITE, lingering, type Place, ROWS, warpPaths } from './model.ts'
import { BEHAVIOR, OWN, type Term, TERMS, WIRING, WT_PROFILE } from './terms.ts'

export const PALETTES = [
  'ttheme-project@ttheme/lucky-star/izumi-konata',
  'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo',
  'ttheme-project@ttheme/vocaloid/hatsune-miku',
  'ttheme-project@ttheme/evangelion/ayanami-rei',
]

export const PICTURED = [
  'ttheme-project@ttheme/lucky-star/izumi-konata',
  'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo',
]

export const STARTUP = 'ttheme-project@ttheme/lucky-star/izumi-konata'

const clonefile =
  process.platform === 'darwin'
    ? dlopen('libSystem.B.dylib', {
        clonefile: { args: [FFIType.cstring, FFIType.cstring, FFIType.u32], returns: FFIType.i32 },
      }).symbols.clonefile
    : undefined

let removals = 0
let commons: string | undefined

const SHIMS = {
  ps: [
    'owner="$HOME/.parity/ghostty.pid"',
    '[ -s "$owner" ] || exit 0',
    'read -r pid < "$owner"',
    'for arg; do :; done',
    '[ "$arg" = "$pid" ] && echo "1 ghostty" || echo "$pid zsh"',
  ].join('\n'),
  ssh: [
    's=$(stty -g)',
    'stty raw -echo',
    'printf "\\033[?1004hremote> "',
    'while [ "$(dd bs=1 count=1 2>/dev/null)" != q ]; do :; done',
    'printf "\\033[?1004l"',
    'stty "$s"',
  ].join('\n'),
  osascript: [
    'term="$HOME/.parity/terminal"',
    "enc() { printf '%s' \"$1\" | sed 's|/|--|g'; }",
    'case "$*" in',
    '  *terminal-app.js*)',
    '    printf "%s\\n" "$4" >> "$HOME/.parity/signals"',
    `    shift 3; exec '${process.execPath}' '${join(import.meta.dirname, 'apple.ts')}' "$@" ;;`,
    '  *AppleInterfaceThemeChangedNotification*)',
    '    parent=$PPID last=""',
    '    printf "%s\\n" "$$" > "$HOME/.parity/appearance-watcher"',
    '    while kill -0 "$parent" 2>/dev/null; do',
    '      if [ -f "$HOME/.parity/defaults/-g/AppleInterfaceStyle" ]; then now=dark; else now=light; fi',
    '      if [ "$now" != "$last" ]; then',
    '        last=$now',
    '        echo "$now"',
    '        printf "%s\\n" "$now" > "$HOME/.parity/appearance-told"',
    '      fi',
    '      sleep 0.05',
    '    done',
    '    exit 0 ;;',
    "  *'on run argv'*)",
    '    printf "default\\n" >> "$HOME/.parity/signals"',
    '    while [ "$1" = -e ]; do shift 2; done',
    '    [ -f "$term/loaded/$(enc "$2")" ] || { echo missing; exit 0; }',
    '    [ "$1" = default ] && printf \'%s\\n\' "$2" > "$term/default"',
    '    echo ok',
    '    exit 0 ;;',
    'esac',
    'front="$HOME/.parity/front"',
    'for ps in /bin/ps /usr/bin/ps; do [ -x "$ps" ] && break; done',
    'answer() { echo "1 $1 $("$ps" -o tpgid= -t "${1#/dev/}" 2>/dev/null | awk \'NR == 1 { print $1 }\')"; }',
    'case "$*" in',
    '  *getppid*)',
    '    parent=$PPID last=""',
    '    printf "%s\\n" "$$" > "$HOME/.parity/watcher"',
    '    while kill -0 "$parent" 2>/dev/null; do',
    '      if [ -s "$front" ]; then',
    '        read -r tty < "$front"',
    '        if [ "$tty" != "$last" ]; then',
    '          last=$tty at=$(date +%s.%N)',
    '          echo "$(answer "$tty") $at"',
    '          printf "%s\\n" "$tty" > "$HOME/.parity/told"',
    '        fi',
    '      fi',
    '      sleep 0.05',
    '    done',
    '    exit 0 ;;',
    'esac',
    '[ -s "$front" ] || { echo none; exit 0; }',
    'read -r tty < "$front"',
    'answer "$tty"',
  ].join('\n'),
  pkill:
    'case " $* " in *" -USR2 "*" ghostty "*) printf \'reload\\n\' >> "$HOME/.parity/reloads"; printf \'reload\\n\' >> "$HOME/.parity/signals" ;; esac\nexit 0',
  pgrep:
    'case " $* " in *" -x Terminal "*) [ -f "$HOME/.parity/terminal.running" ] && echo 4242 && exit 0 ;; esac\nexit 1',
  defaults: [
    'dir="$HOME/.parity/defaults/$2"',
    'case "$1" in',
    '  read) [ -f "$dir/$3" ] || exit 1; cat "$dir/$3" ;;',
    '  write) mkdir -p "$dir"; printf "%s\\n" "$5" > "$dir/$3" ;;',
    '  delete) rm -f "$dir/$3" ;;',
    'esac',
  ].join('\n'),
  gsettings: '[ "$*" = "get org.gnome.desktop.interface color-scheme" ] && cat "$HOME/.parity/color-scheme"',
  'dbus-send': [
    'running="$HOME/.parity/konsole.running"',
    '[ -f "$running" ] || exit 1',
    'case " $* " in',
    '  *" org.freedesktop.DBus.ListNames "*) printf \'   string "%s"\\n\' "$(cat "$running")" ;;',
    '  *" org.freedesktop.DBus.Introspectable.Introspect "*) printf \'<node name="1"/>\\n\' ;;',
    '  *".setDefaultProfile "*) printf "setDefaultProfile\\n" >> "$HOME/.parity/signals"; for a; do case "$a" in string:*) printf "%s\\n" "${a#string:}" > "$HOME/.parity/konsole.default" ;; esac; done ;;',
    '  *".defaultProfile "*) printf \'   string "%s"\\n\' "$(cat "$HOME/.parity/konsole.default" 2>/dev/null)" ;;',
    '  *" org.kde.konsole.Session.setProfile "*)',
    '    for a; do case "$a" in /Sessions/*) s=${a#/Sessions/} ;; string:*) n=${a#string:} ;; esac; done',
    '    printf "\\033]7171;%s;%s\\007" "$s" "$n" > /dev/tty; printf "setProfile\\n" >> "$HOME/.parity/signals"',
    '    echo "Error org.freedesktop.DBus.Error.AccessDenied: Security sensitive DBus API is disabled in the settings." >&2; exit 1 ;;',
    '  *" org.kde.konsole.Session.profile "*)',
    '    for a; do case "$a" in /Sessions/*) s=${a#/Sessions/} ;; esac; done',
    '    printf \'   string "%s"\\n\' "$(cat "$HOME/.parity/konsole.profile.$s" 2>/dev/null)" ;;',
    'esac',
  ].join('\n'),
} satisfies Record<string, string>

const RUNNING = [
  "const { mkdirSync, rmSync, writeFileSync } = require('node:fs')",
  "const { join } = require('node:path')",
  "const child = require('node:child_process')",
  "const dir = process.env.HOME && join(process.env.HOME, '.parity', 'running')",
  "const evals = (args) => Array.isArray(args) && args.some((arg) => arg === '-e' || arg === '--eval')",
  'const mark = (pid) => {',
  '  mkdirSync(dir, { recursive: true })',
  "  writeFileSync(join(dir, String(pid)), '')",
  '}',
  'if (dir) {',
  '  const spawn = child.spawn',
  '  child.spawn = function (command, args, ...rest) {',
  '    const made = spawn.call(this, command, args, ...rest)',
  '    if (evals(args) && made.pid) mark(made.pid)',
  '    return made',
  '  }',
  "  require('node:module').syncBuiltinESMExports()",
  '  if (evals(process.execArgv)) {',
  '    mark(process.pid)',
  "    process.on('exit', () => rmSync(join(dir, String(process.pid)), { force: true }))",
  '  }',
  '}',
  '',
].join('\n')

export function shims(work: string): string {
  const bin = join(work, 'bin')
  mkdirSync(bin, { recursive: true })

  const node = nodePath()
  const running = join(bin, 'parity-node.cjs')
  writeFileSync(running, RUNNING)

  const bodies = {
    ...SHIMS,
    node: [
      `[ -d "$HOME/.parity" ] && printf '%s\\n' "$2" >> "$HOME/.parity/cli"`,
      `NODE_OPTIONS="--require=\\"${running}\\"\${NODE_OPTIONS:+ $NODE_OPTIONS}" exec '${node}' "$@"`,
    ].join('\n'),
  }

  for (const [name, body] of Object.entries(bodies)) {
    const file = join(bin, name)
    writeFileSync(file, `#!/bin/sh\n${body}\n`)
    chmodSync(file, 0o755)
  }

  return bin
}

function need(command: string): string {
  const found = Bun.which(command)

  if (!found) {
    throw new Error(`parity needs ${command} on PATH`)
  }

  return found
}

let nodeReal: string | undefined

function nodePath(): string {
  nodeReal ??=
    Bun.spawnSync([need('node'), '-p', 'process.execPath'])
      .stdout.toString()
      .trim() || need('node')

  return nodeReal
}

function nodeDir(): string {
  return dirname(nodePath())
}

export type TabShell = 'zsh' | 'bash'

export function termsOf(shell: TabShell): readonly Term[] {
  const adapters = readdirSync(join(import.meta.dirname, '..', '..', 'shell', 'adapters'))

  return TERMS.filter((term) => adapters.includes(`${term}.${shell}`))
}

export function placeFor(work: string, term: Term, bin: string, slot: string, shell: TabShell = 'zsh'): Place {
  const root = join(work, `${term}-${slot}`)
  const home = join(root, 'home')
  const homes = homesOf({}, home)
  const { configHome } = homes

  const place: Place = {
    root,
    home,
    ...homes,
    wtHome: join(home, 'wt'),
    env: {},
  }

  const path = need(shell)
  place.env = {
    PATH: [
      bin,
      nodeDir(),
      dirname(path),
      dirname(need('zsh')),
      dirname(need('sqlite3')),
      dirname(need('tmux')),
      '/usr/bin',
      '/bin',
      '/usr/sbin',
      '/sbin',
    ].join(':'),
    HOME: home,
    ZDOTDIR: home,
    TTHEME_KEYACK: '1',
    XDG_CONFIG_HOME: configHome,
    XDG_STATE_HOME: place.stateHome,
    XDG_CACHE_HOME: place.cacheHome,
    XDG_DATA_HOME: place.dataHome,
    XDG_DATA_DIRS: join(home, '.nowhere'),
    TERM: 'xterm-256color',
    SHELL: path,
    LANG: process.platform === 'darwin' ? 'en_US.UTF-8' : 'C.UTF-8',
    USER: process.env.USER ?? 'parity',
    LOGNAME: process.env.USER ?? 'parity',
    TMPDIR: join(root, 'tmp'),
    TMUX_TMPDIR: work,
    TTHEME_ITERM_SUITE: ITERM_SUITE,
    TTHEME_AUTO_UPDATE: 'off',
    TTHEME_MARKETPLACE_LOOKUP: 'off',
    TTHEME_NAME_LOOKUP: 'off',
    TTHEME_KEYS: 'text',
  }

  return place
}

function write(file: string, content: string): void {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, content)
}

async function run(place: Place, argv: string[], extra: Record<string, string> = {}): Promise<string> {
  const proc = Bun.spawn(argv, {
    cwd: place.root,
    env: { ...place.env, ...extra },
    stdin: 'ignore',
    stdout: 'pipe',
    stderr: 'pipe',
  })

  const [out, err, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])

  if (code !== 0) {
    throw new Error(`${argv.join(' ')} failed: ${err}${out}`)
  }

  return out
}

async function copyTree(place: Place, from: string, to: string): Promise<void> {
  if (clonefile?.(Buffer.from(`${from}\0`), Buffer.from(`${to}\0`), 0) !== 0) {
    await run(place, ['cp', '-a', from, to])
  }
}

export function cli(place: Place, ...args: string[]): Promise<string> {
  return run(place, ['node', join(ttData(place.dataHome), 'current', 'ttheme.js'), ...args])
}

const OWN_SCHEME = [
  ['Background', '11'],
  ['Foreground', '10'],
  ...Array.from({ length: 8 }, (_, i) => [`Color${i}`, `4;${i}`]),
  ...Array.from({ length: 8 }, (_, i) => [`Color${i}Intense`, `4;${i + 8}`]),
]
  .map(([group, code]) => {
    const color = OWN.get(code as string) as string
    const rgb = [1, 3, 5].map((i) => Number.parseInt(color.slice(i, i + 2), 16)).join(',')

    return `[${group}]\nColor=${rgb}\n`
  })
  .join('\n')

const bare = (code: string) => (OWN.get(code) as string).slice(1)

const OWN_FOOT = ['colors-dark', 'colors-light']
  .map((section) =>
    [
      `[${section}]`,
      `background=${bare('11')}`,
      `foreground=${bare('10')}`,
      `cursor=${bare('11')} ${bare('12')}`,
      `selection-background=${bare('17')}`,
      ...Array.from({ length: 8 }, (_, i) => `regular${i}=${bare(`4;${i}`)}`),
      ...Array.from({ length: 8 }, (_, i) => `bright${i}=${bare(`4;${i + 8}`)}`),
      '',
    ].join('\n'),
  )
  .join('\n')

function prepare(place: Place, term: Term): void {
  write(join(place.home, '.zshenv'), 'unsetopt global_rcs\n')
  mkdirSync(join(place.home, '.parity'), { recursive: true })
  mkdirSync(join(place.root, 'tmp'), { recursive: true })
  write(join(place.home, '.parity', 'defaults', ITERM_SUITE, 'Default Bookmark Guid'), 'own\n')
  write(join(place.home, '.parity', 'defaults', ITERM_SUITE, 'PreventEscapeSequenceFromChangingProfile'), '0\n')
  write(join(place.home, '.parity', 'defaults', '-g', 'AppleInterfaceStyle'), 'Dark\n')
  write(join(place.home, '.parity', 'color-scheme'), "'prefer-dark'\n")
  write(join(place.home, '.parity', 'tmux.conf'), TMUX_CONF)

  if (term === 'terminal-app') {
    write(join(place.home, '.parity', 'defaults', TERMINAL_DOMAIN, 'Default Window Settings'), 'Own\n')
    write(join(place.home, '.parity', 'defaults', TERMINAL_DOMAIN, 'Startup Window Settings'), 'Own\n')
    write(join(place.stateHome, 'ttheme', 'terminal-app.window'), `${(COLS * 8) / 2}x${(ROWS * 17) / 2}\n`)
  }

  if (term === 'konsole') {
    write(join(place.dataHome, 'konsole', 'Own.colorscheme'), OWN_SCHEME)
    write(join(place.dataHome, 'konsole', 'Own.profile'), '[Appearance]\nColorScheme=Own\n\n[General]\nName=Own\n')
    write(join(place.configHome, 'konsolerc'), '[Desktop Entry]\nDefaultProfile=Own.profile\n')
  }

  if (term === 'tecolot') {
    const tecolot = join(place.home, 'Library', 'Application Support', 'com.tirania.Tecolot')
    const id = '00000000-0000-0000-0000-000000000001'
    write(join(tecolot, 'store.json'), `${JSON.stringify({ version: 1, defaultProfileID: id })}\n`)
    write(
      join(tecolot, 'Profiles', `${id}.json`),
      `${JSON.stringify({ version: 1, profile: { id, name: 'Default', themeName: 'Own Light', darkThemeName: 'Own Dark' } })}\n`,
    )

    for (const name of ['Own Light', 'Own Dark']) {
      const theme = {
        name,
        ansi: Array.from({ length: 16 }, (_, i) => OWN.get(`4;${i}`)),
        foreground: OWN.get('10'),
        background: OWN.get('11'),
        cursor: OWN.get('12'),
        selectionBackground: OWN.get('17'),
      }

      write(
        join(tecolot, 'Themes', `${name.toLowerCase().replace(' ', '-')}.json`),
        `${JSON.stringify({ version: 1, theme })}\n`,
      )
    }
  }

  if (term === 'foot') {
    write(join(place.configHome, 'foot', 'foot.ini'), OWN_FOOT)
    const source = execFileSync('infocmp', ['-x', 'xterm-256color'], { encoding: 'utf8' })
    mkdirSync(footTerminfo(place), { recursive: true })
    execFileSync('tic', ['-x', '-o', footTerminfo(place), '-'], {
      input: source.replace(/^xterm-256color\|[^,\n]*,/m, 'foot|foot in the parity harness,'),
    })
  }

  if (term === 'warp') {
    const warp = warpPaths(place)
    write(warp.settings, '[appearance.themes]\ntheme = "dark"\n')
    mkdirSync(warp.themes, { recursive: true })
    mkdirSync(dirname(warp.db), { recursive: true })
    const db = new Database(warp.db)
    db.run('pragma journal_mode = wal')
    db.run('create table app (id integer primary key, active_window_id integer)')
    db.run('create table windows (id integer primary key, active_tab_index integer)')
    db.run('create table tabs (id integer primary key, window_id integer)')
    db.run('create table pane_nodes (id integer primary key, tab_id integer, is_leaf integer)')
    db.run('create table pane_leaves (pane_node_id integer, is_focused integer)')
    db.run('create table terminal_panes (id integer primary key, uuid blob)')
    db.run('insert into app (id, active_window_id) values (1, 1)')
    db.run('insert into windows (id, active_tab_index) values (1, 0)')
    db.close()
  }

  if (term === 'windows-terminal') {
    write(
      join(place.wtHome, 'Microsoft', 'Windows Terminal', 'settings.json'),
      `${JSON.stringify({ defaultProfile: WT_PROFILE, profiles: { list: [{ guid: WT_PROFILE, name: 'zsh' }] } }, null, 2)}\n`,
    )
  }
}

const TMUX_CONF = [
  'set -g status off',
  'set -sg escape-time 10',
  'set -g default-terminal screen-256color',
  'set -g destroy-unattached on',
  '',
].join('\n')

const ZSH_TAB = [
  "PROMPT='pt> '",
  "RPROMPT=''",
  'print -r -- $TTY >| $HOME/.parity/tty.$PT_TAB',
  '__pt_dump() { print -r -- "${TTHEME_SPEC}|${TTHEME_PAINTED}|${TTHEME_STARTUP}" >| $HOME/.parity/wears.$PT_TAB }',
  'zle -N __pt_dump',
  "bindkey '^[[5555~' __pt_dump",
  '',
].join('\n')

const BASH_TAB = [
  "PS1='pt> '",
  'tty >| "$HOME/.parity/tty.$PT_TAB"',
  '__pt_dump() { echo "$TTHEME_SPEC|$TTHEME_PAINTED|$TTHEME_STARTUP" >| "$HOME/.parity/wears.$PT_TAB"; }',
  `bind -x '"\\e[5555~": __pt_dump'`,
  '',
].join('\n')

export interface Fixture {
  term: Term
  place: Place
  snapshot: string
  wiring: boolean
  shell: TabShell
}

const AGED_S = 60

function aged(dir: string): void {
  for (const path of [dir, ...readdirSync(dir, { recursive: true, encoding: 'utf8' }).map((name) => join(dir, name))]) {
    const stat = lstatSync(path)
    lutimesSync(path, stat.atimeMs / 1000 - AGED_S, stat.mtimeMs / 1000 - AGED_S)
  }
}

export async function build(
  term: Term,
  work: string,
  bin: string,
  repo: string,
  slot: string,
  wiring: boolean,
  shell: TabShell = 'zsh',
): Promise<Fixture> {
  const place = placeFor(work, term, bin, slot, shell)
  rmSync(place.root, { recursive: true, force: true })
  mkdirSync(place.home, { recursive: true })
  prepare(place, term)

  if (shell === 'bash') {
    write(join(place.home, '.bashrc'), '')
    write(join(place.home, '.bash_profile'), '. ~/.bashrc\n')
  }

  await run(place, ['node', join(repo, 'bin', 'ttheme.js'), 'init', '--yes'], {
    GHOSTTY_RESOURCES_DIR: '/nonexistent/ghostty',
  })
  const settings = join(place.configHome, 'ttheme', 'config.zsh')
  write(settings, withSetting(readFileSync(settings, 'utf8'), 'TTHEME_MODE', 'dark'))
  const installed = readInstalled(place)
  const wired = wiring ? WIRING[term] : undefined

  writeInstalled(place, {
    ...installed,
    terminals: wired ? [wired] : [],
    ...(wired === 'windows-terminal' ? { wtHome: place.wtHome, wtProfile: WT_PROFILE } : {}),
  })

  if (wired !== 'ghostty') {
    rmSync(join(place.configHome, 'ghostty'), { recursive: true, force: true })
  }

  commons ??= JSON.stringify(loadCommons())
  write(join(ttCache(place.cacheHome), 'commons.json'), commons)
  await cli(place, 'add', ...PALETTES)
  const { palettes } = readPackaged(repo).builtin
  PICTURED.forEach((name, i) => {
    installTestPicture(place.dataHome, find(palettes, name), 1000 + i, { width: 800, height: 510 })
  })
  await cli(place, 'default', STARTUP)
  appendFileSync(
    join(place.home, `.${shell}rc`),
    `${shell === 'bash' ? BASH_TAB : ZSH_TAB}${BEHAVIOR[term].promptTrap ? '' : "trap '' URG\n"}`,
  )
  await run(place, [shell, '-i', '-c', 'exit'], { GHOSTTY_RESOURCES_DIR: '' })

  for (const end = performance.now() + 10000; lingering(place) && performance.now() < end;) {
    await Bun.sleep(20)
  }

  aged(place.home)
  const snapshot = join(place.root, 'snapshot')
  await copyTree(place, place.home, snapshot)

  return { term, place, snapshot, wiring, shell }
}

const naming = new WeakMap<Fixture, string[]>()

function filesNaming({ place, snapshot }: Fixture): string[] {
  return readdirSync(snapshot, { recursive: true, encoding: 'utf8' }).filter((file) => {
    const path = join(snapshot, file)

    return lstatSync(path).isFile() && readFileSync(path).includes(`${place.root}/`)
  })
}

export async function twin(first: Fixture, work: string, bin: string, repo: string, slot: string): Promise<Fixture> {
  const files = naming.get(first) ?? filesNaming(first)
  naming.set(first, files)

  if (files.some((file) => /\.[0-9a-f]{8}\.\w+$/.test(file))) {
    return build(first.term, work, bin, repo, slot, first.wiring, first.shell)
  }

  const place = placeFor(work, first.term, bin, slot, first.shell)
  const snapshot = join(place.root, 'snapshot')
  rmSync(place.root, { recursive: true, force: true })
  mkdirSync(join(place.root, 'tmp'), { recursive: true })
  await copyTree(place, first.snapshot, snapshot)

  for (const file of files) {
    const path = join(snapshot, file)
    const { mode, atimeMs, mtimeMs } = statSync(path)
    const text = readFileSync(path, 'latin1').replaceAll(`${first.place.root}/`, `${place.root}/`)
    chmodSync(path, 0o600)
    writeFileSync(path, text, { encoding: 'latin1', flag: 'r+' })
    chmodSync(path, mode)
    utimesSync(path, atimeMs / 1000, mtimeMs / 1000)
  }

  return { ...first, place, snapshot }
}

export async function reap(dir: string): Promise<void> {
  const literal = dir.replace(/[.[\\(){*+?|^$]/g, '\\$&')
  await Bun.spawn(['pkill', '-KILL', '-f', literal], { stdio: ['ignore', 'ignore', 'ignore'] }).exited
}

export async function restore(fixture: Fixture): Promise<void> {
  await reap(fixture.place.home)
  const gone = `${fixture.place.home}.gone-${++removals}`

  try {
    renameSync(fixture.place.home, gone)
  } catch {}

  const removal = rm(gone, { recursive: true, force: true })
  await copyTree(fixture.place, fixture.snapshot, fixture.place.home)
  await removal
}

const SOCKET_PATH_MAX = 103

export function workDir(): string {
  const longestSocket = `/ttheme-parity-XXXXXX/tmux-${process.getuid?.() ?? 0}/pt4194304`
  const own = realpathSync(process.env.TMPDIR ?? '/tmp')
  const base = own.length + longestSocket.length <= SOCKET_PATH_MAX ? own : realpathSync('/tmp')

  return mkdtempSync(join(base, 'ttheme-parity-'))
}
