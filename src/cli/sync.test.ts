import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  statSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import { test } from 'node:test'
import { writeBundled } from '../../tests/bundled.ts'
import { pointXdg } from '../../tests/xdg.ts'
import { inMode, type Manifest, type PaletteEntry } from '../core/manifest.ts'
import { decodePng, encodeRgba } from '../core/png.ts'
import { owned } from '../core/theme.ts'
import { ROOT } from '../root.ts'
import { viewOf } from '../store/available.ts'
import type { Host } from '../store/host.ts'
import { type Installed, readInstalled, standingOf, startupPalette, writeInstalled } from '../store/installed.ts'
import { type Homes, homesOf, ttData, ttShell, ttState, ttTerminals } from '../store/paths.ts'
import { upsertAlacrittyImport } from '../terminals/alacritty.ts'
import { pointingOf } from '../terminals/common.ts'
import { removeContourDefault } from '../terminals/contour.ts'
import { warpPictureFile } from '../terminals/emit/warp.ts'
import { itermProfilesPath } from '../terminals/iterm2.ts'
import {
  warp,
  WARP_SYSTEM_DEFAULT,
  warpBackOf,
  warpBasePath,
  type WarpChannel,
  warpChannelOf,
  warpPlan,
  warpSettings,
  warpSystemOf,
  warpSystemValue,
  warpThemeOf,
  warpThemes,
  warpThemeValue,
} from '../terminals/warp.ts'
import { wezterm, weztermBlock } from '../terminals/wezterm.ts'
import { wtFragmentPath } from '../terminals/windows-terminal.ts'
import {
  commit,
  forget,
  pointDefaults,
  refreshPictures,
  release,
  resolve,
  sync,
  wiringNotes,
  wiringPlan,
  withBases,
} from './sync.ts'

function entry(name: string, partial: Partial<PaletteEntry> = {}): PaletteEntry {
  return {
    name,
    background: '#11191c',
    foreground: '#e3e2e7',
    cursor: '#7cc1d6',
    selection: '#383b5b',
    ansi: Array.from({ length: 16 }, () => '#808080'),
    gate: [13.8, 6.8, 0.02, 10.4, 4.0],
    backdrop: { slot: 'cursor', color: '#7cc1d6', opacity: 0.2 },
    ...partial,
  }
}

const manifest: Manifest = {
  version: '0.1.0',
  gate: [],
  palettes: [
    entry('ttheme-project@ttheme/ember'),
    entry('ttheme-project@ttheme/orla'),
    entry('ttheme-project@ttheme/juno'),
  ],
  works: [],
}

function homesAt(configHome: string, home = configHome): Homes {
  return homesOf({ XDG_CONFIG_HOME: configHome }, home)
}

const nowhere = homesOf({}, '/nowhere')

function fixture(): string {
  return mkdtempSync(join(tmpdir(), 'ttheme-palettes-'))
}

test('resolve rejects a name no marketplace carries, and names the marketplace to add when none of its palettes is there', () => {
  assert.throws(() => resolve(manifest, ['ttheme-project@ttheme/orla', 'nobody']), /not in any marketplace: nobody/)
  assert.throws(() => resolve(manifest, ['alice@pastel/dusk']), /add alice@pastel first/)
  assert.throws(
    () => resolve(manifest, ['ttheme-project@ttheme/gone']),
    /not in any marketplace: ttheme-project@ttheme\/gone\nthe Browse tab/,
  )
})

test("resolve returns the marketplaces' order, not the order asked for", () => {
  assert.deepEqual(
    resolve(manifest, ['ttheme-project@ttheme/juno', 'ttheme-project@ttheme/orla']).map((p) => p.name),
    ['ttheme-project@ttheme/orla', 'ttheme-project@ttheme/juno'],
  )
})

test('sync writes a theme file per terminal and the zsh table', () => {
  const home = fixture()
  const homes = homesAt(home)

  const written = sync(homes, manifest, {
    terminals: ['ghostty', 'kitty'],
    palettes: ['ttheme-project@ttheme/ember', 'ttheme-project@ttheme/orla'],
  })

  assert.ok(existsSync(join(home, 'ghostty', 'themes', 'ttheme-ttheme-project--ttheme--orla.dark')))
  assert.ok(existsSync(join(home, 'kitty', 'themes', 'ttheme-ttheme-project--ttheme--orla.dark.conf')))
  assert.ok(existsSync(join(home, 'kitty', 'themes', 'ttheme-ttheme-project--ttheme--orla.light.conf')))
  assert.ok(existsSync(join(ttShell(homes.dataHome), 'palettes.zsh')))
  assert.ok(written.includes(join(home, 'ghostty', 'config')))
  assert.ok(written.includes(join(home, 'kitty', 'kitty.conf')))

  const table = readFileSync(join(ttShell(homes.dataHome), 'palettes.zsh'), 'utf8')
  assert.match(table, /TTHEME_ORDER=\(ttheme-project@ttheme\/ember ttheme-project@ttheme\/orla\)/)
  assert.match(table, /^typeset -ga TTHEME_TERMINALS=\(ghostty kitty\)$/m)
  assert.match(table, /^typeset -ga TTHEME_MARKETPLACES=\('ttheme-project@ttheme'\)$/m)
  assert.doesNotMatch(table, /juno/)
})

test("sync keeps Ghostty's themes folder to both modes of the listed palettes, and leaves the user's own themes", () => {
  const home = fixture()
  const homes = homesAt(home)
  const themes = join(home, 'ghostty', 'themes')
  mkdirSync(themes, { recursive: true })
  writeFileSync(join(themes, 'ttheme-ttheme-project--ttheme--orla'), 'older')
  writeFileSync(join(themes, 'Dracula'), 'mine')
  sync(homes, manifest, { terminals: ['ghostty'], palettes: ['ttheme-project@ttheme/orla'] })
  assert.deepEqual(readdirSync(themes).sort(), [
    'Dracula',
    'ttheme-ttheme-project--ttheme--orla.dark',
    'ttheme-ttheme-project--ttheme--orla.light',
  ])
})

test("sync forgets the appearance outside system, takes the system's again on the way back, and at every sync where no wired terminal reports it", () => {
  const home = fixture()
  const homes = homesAt(home)
  const file = join(ttState(homes.stateHome), 'appearance')
  const answering = (style: string | undefined): Host => ({ platform: 'darwin', env: {}, run: () => style })

  const wear = (mode: string, terminals: Installed['terminals'], style: string | undefined) => {
    writeFileSync(join(home, 'ttheme', 'config.zsh'), `: \${TTHEME_MODE:=${mode}}\n`)
    sync(homes, manifest, { terminals, palettes: ['ttheme-project@ttheme/orla'] }, undefined, answering(style))
  }

  const restore = pointXdg(home, homes)
  mkdirSync(join(home, 'ttheme'), { recursive: true })

  try {
    wear('system', ['ghostty'], 'Dark')
    assert.equal(readFileSync(file, 'utf8'), 'dark\n')
    wear('system', ['ghostty'], undefined)
    assert.equal(readFileSync(file, 'utf8'), 'dark\n')
    wear('dark', ['ghostty'], undefined)
    assert.ok(!existsSync(file))
    wear('system', ['ghostty'], undefined)
    assert.equal(readFileSync(file, 'utf8'), 'light\n')
    wear('system', ['alacritty'], 'Dark')
    assert.equal(readFileSync(file, 'utf8'), 'dark\n')
  } finally {
    restore()
  }
})

test('sync writes the zsh table in the mode its palettes were read in, when the appearance turns while it runs', () => {
  const home = fixture()
  const homes = homesAt(home)
  const file = join(ttState(homes.stateHome), 'appearance')
  const restore = pointXdg(home, homes)
  mkdirSync(join(home, 'ttheme'), { recursive: true })
  mkdirSync(dirname(file), { recursive: true })

  try {
    writeFileSync(join(home, 'ttheme', 'config.zsh'), ': ${TTHEME_MODE:=system}\n')
    writeFileSync(file, 'light\n')
    const view = viewOf(homes, manifest, false)
    writeFileSync(file, 'dark\n')
    const host: Host = { platform: 'darwin', env: {}, run: () => 'Dark' }
    sync(homes, manifest, { terminals: ['ghostty'], palettes: ['ttheme-project@ttheme/orla'] }, undefined, host, view)

    const table = readFileSync(join(ttShell(homes.dataHome), 'palettes.zsh'), 'utf8')
    const light = inMode(entry('ttheme-project@ttheme/orla'), 'light').background
    assert.match(table, /^typeset -g TTHEME_MODE_WORN=light TTHEME_MODE_SYSTEM=1$/m)
    assert.match(table, new RegExp(`^  ttheme-project@ttheme/orla +"${light} `, 'm'))
  } finally {
    restore()
  }
})

test('sync names every marketplace the install holds in the zsh table, by the name remove and update take', () => {
  const home = fixture()
  const homes = homesAt(home)
  const local = mkdtempSync(join(tmpdir(), 'ttheme-local-'))
  writeFileSync(join(local, 'ttheme-marketplace.toml'), 'name = "dust"\n\n[owner]\nname = "kai"\n')

  sync(homes, manifest, {
    terminals: ['ghostty'],
    palettes: ['ttheme-project@ttheme/orla'],
    marketplaces: ['ttheme-project/marketplace', local, 'ann/ttheme-pastel'],
  })

  const table = readFileSync(join(ttShell(homes.dataHome), 'palettes.zsh'), 'utf8')
  assert.match(table, /^typeset -ga TTHEME_MARKETPLACES=\('ttheme-project@ttheme' 'kai@dust' 'ann\/ttheme-pastel'\)$/m)
})

test('sync leaves palettes.zsh and its compiled copy alone when nothing it holds changed, and compiles the one it writes', () => {
  const home = fixture()
  const homes = homesAt(home)

  const state: Installed = {
    terminals: ['ghostty'],
    palettes: ['ttheme-project@ttheme/orla', 'ttheme-project@ttheme/juno'],
  }

  sync(homes, manifest, state)
  const table = join(ttShell(homes.dataHome), 'palettes.zsh')
  const compiled = statSync(`${table}.zwc`)
  const bytes = readFileSync(`${table}.zwc`)
  assert.ok(compiled.size > 0)
  utimesSync(table, new Date(0), new Date(0))
  sync(homes, manifest, state)
  assert.equal(statSync(table).mtimeMs, 0)
  assert.equal(statSync(`${table}.zwc`).ino, compiled.ino)
  assert.equal(statSync(`${table}.zwc`).mtimeMs, compiled.mtimeMs)
  sync(homes, manifest, { ...state, startup: 'ttheme-project@ttheme/juno' })
  assert.ok(statSync(table).mtimeMs > 0)
  assert.ok(!readFileSync(`${table}.zwc`).equals(bytes))
  assert.ok(statSync(`${table}.zwc`).mtimeMs >= statSync(table).mtimeMs)
})

test('sync moves palettes.zsh whenever it touches Windows Terminal settings, so open tabs repaint after the reset', () => {
  const configHome = fixture()
  const homes = homesAt(configHome)
  const wtHome = fixture()
  const settings = join(wtHome, 'Microsoft', 'Windows Terminal', 'settings.json')
  mkdirSync(join(settings, '..'), { recursive: true })
  writeFileSync(settings, '{}\n')

  const state: Installed = {
    terminals: ['windows-terminal'],
    palettes: ['ttheme-project@ttheme/orla'],
    wtHome,
    wtProfile: '{00000000-0000-0000-0000-000000000001}',
  }

  sync(homes, manifest, state)
  const table = join(ttShell(homes.dataHome), 'palettes.zsh')
  utimesSync(table, new Date(0), new Date(0))
  sync(homes, manifest, state)
  assert.equal(statSync(table).mtimeMs, 0)
  sync(homes, manifest, { ...state, wtProfile: '{00000000-0000-0000-0000-000000000002}' })
  assert.ok(statSync(table).mtimeMs > 0)
})

test('sync ends the first line of the tables with the time it wrote them, which a bash tab compares, having no way to read a file time', () => {
  const home = fixture()
  const homes = homesAt(home)
  const state: Installed = { terminals: ['ghostty'], palettes: ['ttheme-project@ttheme/orla'] }

  const firsts = () =>
    ['palettes.zsh', 'start.zsh'].map(
      (file) => readFileSync(join(ttShell(homes.dataHome), file), 'utf8').split('\n')[0],
    )

  const before = Date.now()
  sync(homes, manifest, state)
  const [palettes, start] = firsts()
  assert.equal(palettes, start)
  const written = Number(/^# .* (\d+)$/.exec(start ?? '')?.[1])
  assert.ok(written >= before && written <= Date.now())
  sync(homes, manifest, state)
  assert.deepEqual(firsts(), [palettes, start])
})

test('sync writes an empty but valid table when nothing is installed', () => {
  const home = fixture()
  const homes = homesAt(home)
  sync(homes, manifest, { terminals: ['ghostty'], palettes: [] })
  const table = readFileSync(join(ttShell(homes.dataHome), 'palettes.zsh'), 'utf8')
  assert.match(table, /TTHEME_ORDER=\(\)/)
  assert.doesNotMatch(readFileSync(join(ttTerminals(homes.dataHome), 'ghostty.conf'), 'utf8'), /^theme = /m)
})

test('sync points the terminal at the startup palette once one is installed', () => {
  const home = fixture()
  const homes = homesAt(home)
  sync(homes, manifest, { terminals: ['ghostty'], palettes: ['ttheme-project@ttheme/orla'] })
  assert.match(
    readFileSync(join(ttTerminals(homes.dataHome), 'ghostty.conf'), 'utf8'),
    /^theme = ttheme-ttheme-project--ttheme--orla\.dark$/m,
  )
})

test('sync leaves the terminal theme alone while ttheme is off', () => {
  const home = fixture()
  const homes = homesAt(home)
  sync(homes, manifest, { terminals: ['ghostty', 'kitty'], off: true, palettes: ['ttheme-project@ttheme/orla'] })
  const config = readFileSync(join(ttTerminals(homes.dataHome), 'ghostty.conf'), 'utf8')
  assert.doesNotMatch(config, /^theme = /m)
  assert.match(config, /^config-file = \?\.\.\/backgrounds\/shown\.conf$/m)
  assert.doesNotMatch(readFileSync(join(ttTerminals(homes.dataHome), 'kitty.conf'), 'utf8'), /^include /m)
  assert.ok(existsSync(join(home, 'ghostty', 'themes', 'ttheme-ttheme-project--ttheme--orla.dark')))
})

test('sync wires WezTerm through a module its config runs, and creates the config when there is none', () => {
  const configHome = fixture()
  const home = fixture()
  const homes = homesAt(configHome, home)
  sync(homes, manifest, { terminals: ['wezterm'], palettes: ['ttheme-project@ttheme/orla'] }, home)
  const module = join(ttTerminals(homes.dataHome), 'wezterm.lua')
  assert.ok(existsSync(join(configHome, 'wezterm', 'colors', 'ttheme-ttheme-project--ttheme--orla.dark.toml')))
  assert.ok(existsSync(join(configHome, 'wezterm', 'colors', 'ttheme-ttheme-project--ttheme--orla.light.toml')))
  assert.match(readFileSync(module, 'utf8'), /^local STARTUP = "ttheme-ttheme-project--ttheme--orla\.dark"$/m)
  assert.match(readFileSync(module, 'utf8'), /^ {2}\["ttheme-project@ttheme\/orla"\] = "#11191c",$/m)
  const config = readFileSync(join(configHome, 'wezterm', 'wezterm.lua'), 'utf8')
  assert.ok(config.endsWith(`-- ttheme begin\n${weztermBlock(module, home)}\n-- ttheme end\n\nreturn config\n`))
})

test('sync wires an existing wezterm.lua before its last return, and leaves one without it alone', () => {
  const configHome = fixture()
  const home = fixture()
  const homes = homesAt(configHome, home)
  const dotfile = join(home, '.wezterm.lua')
  writeFileSync(dotfile, 'local config = {}\nconfig.font_size = 13\nreturn config\n')
  sync(homes, manifest, { terminals: ['wezterm'], palettes: ['ttheme-project@ttheme/orla'] }, home)
  assert.match(
    readFileSync(dotfile, 'utf8'),
    /font_size = 13\n-- ttheme begin\n.*\n.*\n-- ttheme end\n\nreturn config\n$/,
  )
  assert.ok(!existsSync(join(configHome, 'wezterm', 'wezterm.lua')))

  writeFileSync(dotfile, 'return { font_size = 13 }\n')
  sync(homes, manifest, { terminals: ['wezterm'], palettes: ['ttheme-project@ttheme/orla'] }, home)
  assert.equal(readFileSync(dotfile, 'utf8'), 'return { font_size = 13 }\n')
})

test('unwiring WezTerm takes ttheme out of every config it wired, and never empties one that was there before ttheme', () => {
  const configHome = fixture()
  const home = fixture()
  const homes = homesAt(configHome, home)
  const state: Installed = { terminals: ['wezterm'], palettes: ['ttheme-project@ttheme/orla'] }
  const made = join(configHome, 'wezterm', 'wezterm.lua')
  const dotfile = join(home, '.wezterm.lua')
  const starter = "local wezterm = require 'wezterm'\nlocal config = wezterm.config_builder()\n\nreturn config\n"
  sync(homes, manifest, state, home)
  assert.match(readFileSync(made, 'utf8'), /^-- ttheme begin$/m)
  writeFileSync(dotfile, starter)
  sync(homes, manifest, state, home)
  assert.match(readFileSync(dotfile, 'utf8'), /^-- ttheme begin$/m)
  assert.deepEqual(wezterm.unwire({ ...homes, home }, state).edits, [
    { file: dotfile, content: starter },
    { file: made, content: '' },
  ])
})

test('sync wires the kaku.lua Kaku wrote through the WezTerm module, and makes no wezterm.lua beside it', () => {
  const configHome = fixture()
  const home = fixture()
  const homes = homesAt(configHome, home)
  const kaku = join(configHome, 'kaku', 'kaku.lua')

  const own =
    "local wezterm = require 'wezterm'\nlocal config = {}\nconfig.color_scheme = 'Kaku Dark'\n\nreturn config\n"

  mkdirSync(join(configHome, 'kaku'), { recursive: true })
  writeFileSync(kaku, own)
  sync(homes, manifest, { terminals: ['wezterm'], palettes: ['ttheme-project@ttheme/orla'] }, home)
  const module = join(ttTerminals(homes.dataHome), 'wezterm.lua')
  assert.equal(
    readFileSync(kaku, 'utf8'),
    `${own.replace('return config\n', '')}-- ttheme begin\n${weztermBlock(module, home)}\n-- ttheme end\n\nreturn config\n`,
  )
  assert.ok(!existsSync(join(configHome, 'wezterm', 'wezterm.lua')))

  sync(homes, manifest, { terminals: ['wezterm'], palettes: ['ttheme-project@ttheme/orla'] }, home)
  assert.ok(!existsSync(join(configHome, 'wezterm', 'wezterm.lua')))

  writeFileSync(join(configHome, 'wezterm', 'wezterm.lua'), 'local config = {}\nreturn config\n')
  sync(homes, manifest, { terminals: ['wezterm'], palettes: ['ttheme-project@ttheme/orla'] }, home)
  assert.ok(readFileSync(join(configHome, 'wezterm', 'wezterm.lua'), 'utf8').includes(weztermBlock(module, home)))
})

test('sync names one theme of its own at the top of Rio config, and keeps the user colors in it while off', () => {
  const configHome = fixture()
  const home = fixture()
  const homes = homesAt(configHome, home)
  const config = join(configHome, 'rio', 'config.toml')
  const own = join(configHome, 'rio', 'themes', 'ttheme.toml')
  mkdirSync(join(configHome, 'rio'), { recursive: true })
  writeFileSync(config, "[fonts]\nsize = 18\n\n[colors]\nbackground = '#101010'\n\n[window]\nopacity = 1.0\n")
  sync(
    homes,
    manifest,
    { terminals: ['rio'], palettes: ['ttheme-project@ttheme/orla'], startup: 'ttheme-project@ttheme/orla' },
    home,
  )
  assert.match(readFileSync(config, 'utf8'), /^# ttheme begin\n.*\ntheme = "ttheme"\n# ttheme end\n\n\[fonts\]/)
  assert.ok(existsSync(join(configHome, 'rio', 'themes', 'ttheme-ttheme-project--ttheme--orla.dark.toml')))
  assert.match(readFileSync(own, 'utf8'), /^background = '#11191c'$/m)

  sync(homes, manifest, { terminals: ['rio'], palettes: ['ttheme-project@ttheme/orla'], off: true }, home)
  assert.match(readFileSync(own, 'utf8'), /\n\[colors\]\nbackground = '#101010'\n$/)
  assert.equal(readFileSync(config, 'utf8').match(/^theme = /gm)?.length, 1)

  writeFileSync(config, 'theme = "dracula"\n')
  sync(
    homes,
    manifest,
    { terminals: ['rio'], palettes: ['ttheme-project@ttheme/orla'], startup: 'ttheme-project@ttheme/orla' },
    home,
  )
  assert.equal(readFileSync(config, 'utf8'), 'theme = "dracula"\n')
})

test('sync makes Contour open on a profile of its own over the default one, and gives the default back on uninstall', () => {
  const configHome = fixture()
  const home = fixture()
  const homes = homesAt(configHome, home)
  const dir = join(configHome, 'contour')
  const settings = join(dir, 'settings.yml')
  mkdirSync(dir, { recursive: true })
  writeFileSync(settings, 'default_profile: work\nreflow_on_resize: true\n')
  sync(
    homes,
    manifest,
    { terminals: ['contour'], palettes: ['ttheme-project@ttheme/orla'], startup: 'ttheme-project@ttheme/orla' },
    home,
  )
  const wired = readFileSync(settings, 'utf8')
  assert.match(
    wired,
    /^# ttheme begin\n.*\n# was: default_profile: work\ndefault_profile: ttheme\n# ttheme end\nreflow_on_resize: true\n$/,
  )
  assert.equal(wired.match(/^default_profile:/gm)?.length, 1)
  assert.equal(readFileSync(join(dir, 'profiles', 'ttheme.yml'), 'utf8').split('\n')[1], 'colors: ttheme.dark')
  assert.match(readFileSync(join(dir, 'colorschemes', 'ttheme.dark.yml'), 'utf8'), /^ {4}background: '#11191c'$/m)
  assert.ok(existsSync(join(dir, 'colorschemes', 'ttheme-ttheme-project--ttheme--orla.dark.yml')))

  sync(homes, manifest, { terminals: ['contour'], palettes: ['ttheme-project@ttheme/orla'], off: true }, home)
  assert.equal(readFileSync(join(dir, 'profiles', 'ttheme.yml'), 'utf8').split('\n')[1], '{}')
  assert.equal(readFileSync(settings, 'utf8'), wired)
  assert.equal(removeContourDefault(wired), 'default_profile: work\nreflow_on_resize: true\n')
})

test('sync gives Orca one plugin whose terminal theme is the startup palette, loads it only into an Orca of this home, keeps it while off, and takes it out when unwired', () => {
  const configHome = fixture()
  const home = fixture()
  const homes = homesAt(configHome, home)
  const runs: string[][] = []

  const answering = (answer: string | undefined): Host => ({
    platform: 'darwin',
    env: { ORCA_CLI_COMMAND: 'orca' },
    run: (command, args) => {
      if (command !== 'orca') {
        return undefined
      }

      runs.push([command, ...args])

      return answer
    },
  })

  const host = answering('{}')

  const two: Manifest = {
    ...manifest,
    palettes: [entry('ttheme-project@ttheme/orla'), entry('ttheme-project@ttheme/juno', { background: '#202830' })],
  }

  const plugin = join(ttTerminals(homes.dataHome), 'orca')

  const theme = () =>
    JSON.parse(readFileSync(join(plugin, 'themes', 'ttheme.json'), 'utf8')) as {
      mode: string
      terminal: Record<string, string>
    }

  const state: Installed = {
    terminals: ['orca'],
    palettes: ['ttheme-project@ttheme/orla', 'ttheme-project@ttheme/juno'],
    startup: 'ttheme-project@ttheme/orla',
  }

  sync(homes, two, state, home, host)

  const listed = JSON.parse(readFileSync(join(plugin, 'orca-plugin.json'), 'utf8')) as {
    contributes: { terminalThemes: unknown }
  }

  assert.deepEqual(listed.contributes.terminalThemes, [{ id: 'ttheme', title: 'ttheme', path: 'themes/ttheme.json' }])
  assert.equal(theme().mode, 'dark')
  assert.equal(theme().terminal.background, '#11191c')
  assert.equal(theme().terminal.brightWhite, '#808080')
  assert.deepEqual(runs, [])

  mkdirSync(join(home, 'Library', 'Application Support', 'orca'), { recursive: true })
  sync(homes, two, { ...state, startup: 'ttheme-project@ttheme/juno' }, home, host)
  assert.equal(theme().terminal.background, '#202830')
  assert.deepEqual(runs, [['orca', 'plugin', 'dev', 'load', plugin, '--json']])

  sync(homes, two, { ...state, startup: 'ttheme-project@ttheme/juno' }, home, host)
  sync(homes, two, { ...state, off: true }, home, host)
  assert.equal(theme().terminal.background, '#202830')
  assert.equal(runs.length, 1)

  assert.match(release(homes, state, ['orca'], answering(undefined), home).join('\n'), /Development folders/)
  commit(homes, two, state, { ...state, terminals: [] }, false, host, home)
  assert.deepEqual(runs.at(-1), ['orca', 'plugin', 'dev', 'unload', plugin, '--json'])
  assert.ok(!existsSync(plugin))
})

test("sync gives Tecolot a theme for Light Mode and one for Dark Mode, both the startup palette in the mode set or each in its own mode under system, and one theme per palette and mode among its user themes, in the Preview's folder where only that one is there, keeps them while off and takes them out when unwired", () => {
  const configHome = fixture()
  const home = fixture()
  const homes = homesAt(configHome, home)
  const host: Host = { platform: 'darwin', env: {}, run: () => 'Dark' }
  const support = (id: string) => join(home, 'Library', 'Application Support', id, 'Themes')

  const state: Installed = {
    terminals: ['tecolot'],
    palettes: ['ttheme-project@ttheme/orla'],
    startup: 'ttheme-project@ttheme/orla',
  }

  const light = inMode(entry('ttheme-project@ttheme/orla'), 'light').background

  const read = (dir: string, file: string) =>
    JSON.parse(readFileSync(join(dir, file), 'utf8')) as { version: number; theme: Record<string, string | string[]> }

  mkdirSync(support('com.tirania.Tecolot.preview'), { recursive: true })
  sync(homes, manifest, state, home, host)
  const preview = support('com.tirania.Tecolot.preview')
  assert.equal(read(preview, 'ttheme.dark.json').version, 1)
  assert.equal(read(preview, 'ttheme.light.json').theme.name, 'ttheme light')
  assert.equal(read(preview, 'ttheme.dark.json').theme.name, 'ttheme dark')
  assert.equal(read(preview, 'ttheme.light.json').theme.background, '#11191c')
  assert.equal(read(preview, 'ttheme.dark.json').theme.background, '#11191c')
  assert.equal(read(preview, 'ttheme.dark.json').theme.cursorText, '#11191c')
  assert.equal(read(preview, 'ttheme.dark.json').theme.ansi?.length, 16)
  assert.equal(
    read(preview, `${owned('ttheme-project@ttheme/orla')}.dark.json`).theme.name,
    'ttheme: ttheme-project@ttheme/orla (dark)',
  )
  assert.ok(!existsSync(support('com.tirania.Tecolot')))

  mkdirSync(join(configHome, 'ttheme'), { recursive: true })
  writeFileSync(join(configHome, 'ttheme', 'config.zsh'), ': ${TTHEME_MODE:=system}\n')
  sync(homes, manifest, state, home, host)
  assert.equal(read(preview, 'ttheme.light.json').theme.background, light)
  assert.equal(read(preview, 'ttheme.dark.json').theme.background, '#11191c')

  writeFileSync(join(configHome, 'ttheme', 'config.zsh'), ': ${TTHEME_MODE:=light}\n')
  sync(homes, manifest, state, home, host)
  assert.equal(read(preview, 'ttheme.dark.json').theme.background, light)

  mkdirSync(support('com.tirania.Tecolot'), { recursive: true })
  sync(homes, manifest, { ...state, off: true }, home, host)
  const stable = support('com.tirania.Tecolot')
  assert.ok(!existsSync(join(stable, 'ttheme.light.json')))
  sync(homes, manifest, state, home, host)
  sync(homes, manifest, { ...state, off: true }, home, host)
  assert.equal(read(stable, 'ttheme.light.json').theme.background, light)

  commit(homes, manifest, state, { ...state, terminals: [] }, false, host, home)
  assert.ok(!existsSync(join(stable, 'ttheme.light.json')))
  assert.ok(!existsSync(join(stable, 'ttheme.dark.json')))
})

test("sync keeps the themes a Tecolot profile picked before ttheme's, puts them in ttheme light and ttheme dark while off, hands the shell their colors, and names them when unwired", () => {
  const configHome = fixture()
  const home = fixture()
  const homes = homesAt(configHome, home)
  const host: Host = { platform: 'darwin', env: {}, run: () => 'Dark' }
  const dir = join(home, 'Library', 'Application Support', 'com.tirania.Tecolot')
  const id = '00000000-0000-0000-0000-000000000001'
  const start = join(ttShell(homes.dataHome), 'start.zsh')

  const state: Installed = {
    terminals: ['tecolot'],
    palettes: ['ttheme-project@ttheme/orla'],
    startup: 'ttheme-project@ttheme/orla',
  }

  const pick = (light: string, dark: string) =>
    writeFileSync(
      join(dir, 'Profiles', `${id}.json`),
      JSON.stringify({ version: 1, profile: { id, themeName: light, darkThemeName: dark } }),
    )

  const theme = (name: string, background: string) =>
    JSON.stringify({
      version: 1,
      theme: { name, ansi: Array.from({ length: 16 }, () => '#808080'), foreground: '#e3e2e7', background },
    })

  const read = (file: string) =>
    JSON.parse(readFileSync(join(dir, 'Themes', file), 'utf8')) as { theme: Record<string, string> }

  mkdirSync(join(dir, 'Profiles'), { recursive: true })
  mkdirSync(join(dir, 'Themes'), { recursive: true })
  writeFileSync(join(dir, 'store.json'), JSON.stringify({ version: 1, defaultProfileID: id }))
  writeFileSync(join(dir, 'Themes', 'paper.json'), theme('Paper', '#fafafa'))
  writeFileSync(join(dir, 'Themes', 'ink.json'), theme('Ink', '#101010'))
  pick('Paper', 'Ink')
  sync(homes, manifest, state, home, host)
  assert.equal(read('ttheme.light.json').theme.background, '#11191c')
  assert.match(
    readFileSync(start, 'utf8'),
    /^typeset -g TTHEME_TECOLOT_OWN_LIGHT='#fafafa #e3e2e7 #e3e2e7 #e3e2e7 #808080 /m,
  )
  assert.match(readFileSync(start, 'utf8'), /^typeset -g TTHEME_TECOLOT_OWN_DARK='#101010 /m)

  pick('ttheme light', 'ttheme dark')
  sync(homes, manifest, { ...state, off: true }, home, host)
  assert.equal(read('ttheme.light.json').theme.name, 'ttheme light')
  assert.equal(read('ttheme.light.json').theme.background, '#fafafa')
  assert.equal(read('ttheme.dark.json').theme.background, '#101010')

  assert.match(
    release(homes, state, ['tecolot'], host, home).join('\n'),
    /pick "Paper" for Light Mode and "Ink" for Dark Mode again/,
  )

  commit(homes, manifest, state, { ...state, terminals: [] }, false, host, home)
  assert.ok(!existsSync(join(dir, 'Themes', 'ttheme.dark.json')))
  assert.ok(!existsSync(join(ttTerminals(homes.dataHome), 'tecolot.dark.json')))
})

test('sync wires foot from the end of foot.ini, keeps the one foot read from XDG_CONFIG_DIRS, hands the shell the colors foot would show without ttheme, skips a foot before 1.26, and unwiring takes it all out', () => {
  const configHome = fixture()
  const home = fixture()
  const system = fixture()
  const homes = homesAt(configHome, home)
  const config = join(configHome, 'foot', 'foot.ini')
  const own = join(ttTerminals(homes.dataHome), 'foot.ini')
  const start = join(ttShell(homes.dataHome), 'start.zsh')
  mkdirSync(join(system, 'foot'), { recursive: true })
  writeFileSync(join(system, 'foot', 'theme.ini'), '[colors-light]\nforeground = eeeeee\n')
  writeFileSync(
    join(system, 'foot', 'foot.ini'),
    `font=monospace:size=11\ninclude=${join(system, 'foot', 'theme.ini')}\n[colors-dark]\nbackground=102030\ncursor=000000 ff0000 # red\n`,
  )

  const at = (version: string): Host => ({
    platform: 'linux',
    env: { XDG_CONFIG_DIRS: `/nowhere:${system}` },
    run: (command) => (command === 'foot' ? `foot version: ${version} +pgo +ime` : undefined),
  })

  const state: Installed = {
    terminals: ['foot'],
    palettes: ['ttheme-project@ttheme/orla'],
    startup: 'ttheme-project@ttheme/orla',
  }

  sync(homes, manifest, state, home, at('1.28.0'))
  const wired = readFileSync(config, 'utf8')
  assert.match(
    wired,
    new RegExp(
      `^# ttheme begin\n.*\n\\[main\\]\ninclude=${join(system, 'foot', 'foot.ini')}\ninclude=~/${relative(home, own)}\n# ttheme end\n$`,
    ),
  )
  assert.equal(readFileSync(own, 'utf8').match(/^background=11191c$/gm)?.length, 2)
  assert.equal(readFileSync(own, 'utf8').match(/^cursor=11191c 7cc1d6$/gm)?.length, 2)
  assert.match(readFileSync(own, 'utf8'), /^\[colors-dark\]$[\s\S]*^\[colors-light\]$/m)
  assert.ok(existsSync(join(configHome, 'foot', 'themes', 'ttheme-ttheme-project--ttheme--orla.ini')))
  assert.match(readFileSync(start, 'utf8'), /^typeset -g TTHEME_FOOT_WIRED='1'$/m)
  assert.match(readFileSync(start, 'utf8'), /^typeset -g TTHEME_FOOT_OWN_DARK='#102030 #ffffff #ff0000 - #242424 /m)
  assert.match(readFileSync(start, 'utf8'), /^typeset -g TTHEME_FOOT_OWN_LIGHT='#242424 #eeeeee - - /m)

  sync(
    homes,
    manifest,
    { terminals: ['foot'], palettes: ['ttheme-project@ttheme/orla'], off: true },
    home,
    at('1.28.0'),
  )
  assert.equal(readFileSync(config, 'utf8'), wired)
  assert.equal(readFileSync(own, 'utf8').trim().split('\n').length, 1)

  const old = fixture()
  const oldHome = fixture()
  const oldHomes = homesAt(old, oldHome)
  sync(oldHomes, manifest, state, oldHome, at('1.25.0'))
  assert.ok(!existsSync(join(old, 'foot', 'foot.ini')))
  assert.ok(!existsSync(join(ttTerminals(oldHomes.dataHome), 'foot.ini')))
  assert.match(
    wiringNotes(oldHomes, state, oldHome, at('1.25.0')).join('\n'),
    /foot 1\.25\.0 is too old: ttheme needs foot 1\.26/,
  )
  assert.deepEqual(
    wiringPlan(oldHomes, state, oldHome, at('1.25.0')).filter((line) => line.includes('foot')),
    [],
  )
  assert.match(
    readFileSync(join(ttShell(oldHomes.dataHome), 'start.zsh'), 'utf8'),
    /^typeset -g TTHEME_FOOT_WIRED=''$/m,
  )

  commit(homes, manifest, state, { ...state, terminals: [] }, false, at('1.28.0'), home)
  assert.ok(!existsSync(config))
  assert.ok(!existsSync(own))
})

test('sync drops an alacritty.toml that held only the ttheme block and hid the config Alacritty would read without it', () => {
  const home = fixture()
  const homes = homesOf({}, home)
  const { configHome } = homes
  const shadow = join(configHome, 'alacritty', 'alacritty.toml')
  const only = upsertAlacrittyImport('', '~/.config/ttheme/alacritty.toml') ?? ''
  mkdirSync(join(configHome, 'alacritty'), { recursive: true })
  writeFileSync(shadow, only)
  writeFileSync(join(home, '.alacritty.toml'), '[font]\nsize = 14\n')
  const state: Installed = { terminals: ['alacritty'], palettes: ['ttheme-project@ttheme/orla'] }
  assert.ok(wiringNotes(homes, state, home).some((note) => note.startsWith('~/.config/alacritty/alacritty.toml held')))
  sync(homes, manifest, state, home)
  assert.ok(!existsSync(shadow))
  assert.match(readFileSync(join(home, '.alacritty.toml'), 'utf8'), /^\[font\]\nsize = 14\n\n# ttheme begin\n/)

  const yaml = join(configHome, 'alacritty', 'alacritty.yml')
  writeFileSync(shadow, only)
  writeFileSync(yaml, 'font:\n  size: 14\n')
  sync(homes, manifest, state, home)
  assert.ok(!existsSync(shadow))
  assert.equal(readFileSync(yaml, 'utf8'), 'font:\n  size: 14\n')

  const fresh = fixture()
  sync(homesOf({}, fresh), manifest, state, fresh)
  sync(homesOf({}, fresh), manifest, state, fresh)
  assert.match(readFileSync(join(fresh, '.config', 'alacritty', 'alacritty.toml'), 'utf8'), /^# ttheme begin\n/)
})

test('sync gives Windows Terminal a fragment that dresses the zsh profile, and nudges it to reload', () => {
  const configHome = fixture()
  const homes = homesAt(configHome)
  const wtHome = fixture()
  const settings = join(wtHome, 'Packages', 'Microsoft.WindowsTerminal_8wekyb3d8bbwe', 'LocalState', 'settings.json')
  mkdirSync(join(settings, '..'), { recursive: true })
  writeFileSync(settings, '{\n  // mine\n  "defaultProfile": "{2c4de342-38b7-51cf-b940-2309a097f518}",\n}\n')
  utimesSync(settings, new Date(0), new Date(0))
  sync(homes, manifest, { terminals: ['windows-terminal'], palettes: ['ttheme-project@ttheme/orla'], wtHome })
  const fragment = JSON.parse(readFileSync(wtFragmentPath(wtHome), 'utf8'))
  assert.deepEqual(fragment.profiles, [
    {
      updates: '{2c4de342-38b7-51cf-b940-2309a097f518}',
      colorScheme: 'ttheme-ttheme-project--ttheme--orla',
      tabColor: fragment.schemes[0].cursorColor,
    },
  ])
  assert.equal(fragment.schemes[0].name, 'ttheme-ttheme-project--ttheme--orla')
  assert.equal(fragment.schemes[0].brightPurple, '#808080')
  assert.ok(statSync(settings).mtimeMs > 0)

  sync(homes, manifest, {
    terminals: ['windows-terminal'],
    palettes: ['ttheme-project@ttheme/orla'],
    off: true,
    wtHome,
    wtProfile: '{00000000-0000-0000-0000-000000000001}',
  })
  assert.equal(JSON.parse(readFileSync(wtFragmentPath(wtHome), 'utf8')).profiles, undefined)
})

test('sync drops Warp themes into its themes folder and wires nothing else', () => {
  const configHome = fixture()
  const home = fixture()
  const homes = homesAt(configHome, home)
  const written = sync(homes, manifest, { terminals: ['warp'], palettes: ['ttheme-project@ttheme/orla'] }, home)
  const plain = plainTheme(home, 'ttheme-project@ttheme/orla')
  const [light] = warpFiles(home, 'ttheme-project@ttheme/orla', 'light')
  const theme = readFileSync(join(warpThemes(home), plain), 'utf8')
  assert.match(theme, /^name: "ttheme-project@ttheme\/orla, dark"$/m)
  assert.match(theme, /^background: "#11191c"$/m)
  assert.match(theme, /^details: darker$/m)
  assert.ok(light)
  const other = readFileSync(join(warpThemes(home), light), 'utf8')
  assert.match(other, /^name: "ttheme-project@ttheme\/orla, light"$/m)
  assert.match(other, /^details: lighter$/m)
  assert.deepEqual(written, [
    join(warpThemes(home), plain),
    join(warpThemes(home), light),
    join(ttShell(homes.dataHome), 'palettes.zsh'),
    join(ttShell(homes.dataHome), 'start.zsh'),
  ])
})

test('sync puts the startup palette on Warp through its settings file, and gives the old theme back while off', () => {
  const configHome = fixture()
  const home = fixture()
  const homes = homesAt(configHome, home)
  sync(
    homes,
    manifest,
    { terminals: ['warp'], palettes: ['ttheme-project@ttheme/orla', 'ttheme-project@ttheme/juno'] },
    home,
  )
  const settings = warpSettings(home, configHome)
  mkdirSync(join(settings, '..'), { recursive: true })
  const mine = '[appearance]\n\n[appearance.themes]\ntheme = "Dracula"\n\n[appearance.vertical_tabs]\nenabled = true\n'
  writeFileSync(settings, mine)
  sync(
    homes,
    manifest,
    { terminals: ['warp'], palettes: ['ttheme-project@ttheme/orla', 'ttheme-project@ttheme/juno'] },
    home,
  )
  assert.match(
    readFileSync(settings, 'utf8'),
    new RegExp(
      `^\\[appearance\\.themes\\]\\ntheme = \\{ custom = \\{ name = "ttheme-project@ttheme/orla, dark", path = "${RegExp.escape(plainTheme(home, 'ttheme-project@ttheme/orla'))}" \\} \\}\\n\\n\\[appearance\\.vertical_tabs\\]`,
      'm',
    ),
  )
  sync(
    homes,
    manifest,
    {
      terminals: ['warp'],
      palettes: ['ttheme-project@ttheme/orla', 'ttheme-project@ttheme/juno'],
      startup: 'ttheme-project@ttheme/juno',
    },
    home,
  )
  assert.match(readFileSync(settings, 'utf8'), /name = "ttheme-project@ttheme\/juno, dark"/)
  sync(homes, manifest, { terminals: ['warp'], palettes: ['ttheme-project@ttheme/orla'], off: true }, home)
  assert.equal(readFileSync(settings, 'utf8'), mine)
})

test('ttheme off gives back the theme and the system themes picked in Warp while ttheme wore a palette', () => {
  const configHome = fixture()
  const home = fixture()
  const homes = homesAt(configHome, home)

  const state: Installed = {
    terminals: ['warp'],
    palettes: ['ttheme-project@ttheme/orla', 'ttheme-project@ttheme/juno'],
  }

  sync(homes, manifest, state, home)
  const settings = warpSettings(home, configHome)
  mkdirSync(dirname(settings), { recursive: true })

  const before =
    '[appearance.themes]\nsystem_theme = true\nselected_system_themes = { light = "light", dark = "dracula" }\n'

  writeFileSync(settings, `${before}theme = "Dracula"\n`)
  sync(homes, manifest, state, home)
  const picked = '[appearance.themes]\nsystem_theme = true\nselected_system_themes = { light = "nord", dark = "koi" }\n'
  writeFileSync(settings, `${picked}theme = "koi"\n`)
  sync(homes, manifest, state, home)
  assert.match(readFileSync(settings, 'utf8'), /^theme = \{ custom = \{ name = "ttheme-project@ttheme\/orla, dark"/m)
  sync(homes, manifest, { ...state, off: true }, home)
  assert.equal(readFileSync(settings, 'utf8'), `${picked}theme = "koi"\n`)
})

test("sync turns Warp's minimum contrast off while ttheme is on unless the user set it, and ttheme off and uninstall put it back", () => {
  const configHome = fixture()
  const home = fixture()
  const homes = homesAt(configHome, home)
  const state: Installed = { terminals: ['warp'], palettes: ['ttheme-project@ttheme/orla'] }
  sync(homes, manifest, state, home)
  const settings = warpSettings(home, configHome)
  mkdirSync(dirname(settings), { recursive: true })
  const mine = '[appearance.text]\nfont_size = 13\n\n[appearance.themes]\ntheme = "koi"\n'
  writeFileSync(settings, mine)
  sync(homes, manifest, state, home)
  assert.match(
    readFileSync(settings, 'utf8'),
    /^\[appearance\.text\]\nenforce_minimum_contrast = "never"\nfont_size = 13\n/,
  )
  sync(homes, manifest, { ...state, off: true }, home)
  assert.equal(readFileSync(settings, 'utf8'), mine)
  sync(homes, manifest, state, home)
  assert.equal(warp.unwire({ ...homes, home }, state).edits[0]?.content, mine)
  const set = '[appearance.themes]\ntheme = "koi"\n\n[appearance.text]\nenforce_minimum_contrast = "always"\n'
  writeFileSync(settings, set)
  sync(homes, manifest, state, home)
  assert.match(readFileSync(settings, 'utf8'), /^enforce_minimum_contrast = "always"$/m)
  sync(homes, manifest, { ...state, off: true }, home)
  assert.equal(readFileSync(settings, 'utf8'), set)
})

test('sync keeps Warp on the palette of the painted tab that ran the command, unless that palette went or ttheme went off', () => {
  const configHome = fixture()
  const home = fixture()
  const homes = homesAt(configHome, home)

  const state: Installed = {
    terminals: ['warp'],
    palettes: ['ttheme-project@ttheme/orla', 'ttheme-project@ttheme/juno'],
    startup: 'ttheme-project@ttheme/orla',
  }

  sync(homes, manifest, state, home)
  const settings = warpSettings(home, configHome)
  mkdirSync(join(settings, '..'), { recursive: true })
  const juno = warpThemeValue('ttheme-project@ttheme/juno, dark', plainTheme(home, 'ttheme-project@ttheme/juno'))
  writeFileSync(settings, `[appearance.themes]\ntheme = ${juno}\n`)
  process.env.TTHEME_WARP_WEARS = 'ttheme-project@ttheme/juno'

  try {
    sync(homes, manifest, state, home)
    assert.match(readFileSync(settings, 'utf8'), /name = "ttheme-project@ttheme\/juno, dark"/)
    sync(homes, manifest, { ...state, palettes: ['ttheme-project@ttheme/orla'] }, home)
    assert.match(readFileSync(settings, 'utf8'), /name = "ttheme-project@ttheme\/orla, dark"/)
    writeFileSync(settings, `[appearance.themes]\ntheme = ${juno}\n`)
    sync(homes, manifest, { ...state, off: true }, home)
    assert.match(readFileSync(settings, 'utf8'), /name = "ttheme-project@ttheme\/juno, dark"/)
    delete process.env.TTHEME_WARP_WEARS
    sync(homes, manifest, { ...state, off: true }, home)
    assert.match(readFileSync(settings, 'utf8'), /^theme = "dark"$/m)
  } finally {
    delete process.env.TTHEME_WARP_WEARS
  }
})

test('a Warp theme written late lands when nothing came after it, and gives way to a sync that did, such as ttheme off', async () => {
  const mine = '[appearance.themes]\ntheme = "Dracula"\n'

  const [kept, undone] = [0, 1].map(() => {
    const configHome = fixture()
    const home = fixture()
    const homes = homesAt(configHome, home)
    const settings = warpSettings(home, configHome)
    mkdirSync(join(settings, '..'), { recursive: true })
    writeFileSync(settings, mine)
    sync(homes, manifest, { terminals: ['warp'], palettes: ['ttheme-project@ttheme/orla'] }, home)
    assert.equal(readFileSync(settings, 'utf8'), mine)

    return { ...homes, home, settings }
  }) as [{ home: string; settings: string } & Homes, { home: string; settings: string } & Homes]

  sync(undone, manifest, { terminals: ['warp'], palettes: ['ttheme-project@ttheme/orla'], off: true }, undone.home)
  const until = Date.now() + 4000

  while (
    !/name = "ttheme-project@ttheme\/orla, dark"/.test(readFileSync(kept.settings, 'utf8')) &&
    Date.now() < until
  ) {
    await new Promise((resolve) => setTimeout(resolve, 50))
  }

  await new Promise((resolve) => setTimeout(resolve, 300))
  assert.match(readFileSync(kept.settings, 'utf8'), /name = "ttheme-project@ttheme\/orla, dark"/)
  assert.equal(readFileSync(undone.settings, 'utf8'), mine)
})

test("ttheme off that cannot write Warp's settings keeps the theme it replaced, so the next off still gives it back", () => {
  const configHome = fixture()
  const home = fixture()
  const homes = homesAt(configHome, home)
  const state: Installed = { terminals: ['warp'], palettes: ['ttheme-project@ttheme/orla'] }
  sync(homes, manifest, state, home)
  const settings = warpSettings(home, configHome)
  mkdirSync(dirname(settings), { recursive: true })

  const mine =
    '[appearance.themes]\nsystem_theme = true\nselected_system_themes = { light = "nord", dark = "koi" }\ntheme = "koi"\n'

  writeFileSync(settings, mine)
  sync(homes, manifest, state, home)
  assert.equal(readFileSync(warpBasePath(homes.stateHome), 'utf8'), '"koi"')
  chmodSync(dirname(settings), 0o555)

  try {
    assert.throws(() => sync(homes, manifest, { ...state, off: true }, home))
  } finally {
    chmodSync(dirname(settings), 0o755)
  }

  assert.equal(readFileSync(warpBasePath(homes.stateHome), 'utf8'), '"koi"')
  sync(homes, manifest, { ...state, off: true }, home)
  assert.equal(readFileSync(settings, 'utf8'), mine)
  assert.ok(!existsSync(warpBasePath(homes.stateHome)))
})

test("a Warp change is decided whole: taking over keeps the user's values aside, and giving back drops them", () => {
  const orla = warpThemeValue('ttheme-project@ttheme/orla, dark', `${owned('ttheme-project@ttheme/orla')}.dark.yaml`)

  const mine =
    '[appearance.themes]\nsystem_theme = true\nselected_system_themes = { light = "nord", dark = "koi" }\ntheme = "koi"\n'

  const taken = warpPlan(mine, {}, orla, 'off')
  assert.deepEqual(taken.side, { base: '"koi"', system: '{ light = "nord", dark = "koi" }', contrast: 'table' })
  assert.equal(warpThemeOf(taken.settings), orla)
  assert.equal(warpSystemOf(taken.settings), warpSystemValue(orla))
  assert.match(taken.settings, /^\[appearance\.text\]\nenforce_minimum_contrast = "never"$/m)
  assert.deepEqual(warpPlan(taken.settings, taken.side, orla, 'off'), taken)
  assert.equal(warpBackOf(taken.settings, taken.side), '"koi"')
  assert.deepEqual(warpPlan(taken.settings, taken.side, '"koi"', 'back'), { settings: mine, side: {} })
  assert.equal(warpBackOf(taken.settings, {}), '"dark"')
  assert.equal(warpBackOf(mine, { base: '"koi"' }), undefined)
  assert.deepEqual(warpPlan(mine, { base: '"nord"' }, undefined, 'back'), { settings: mine, side: {} })
  const set = '[appearance.text]\nenforce_minimum_contrast = "always"\n\n[appearance.themes]\ntheme = "koi"\n'
  assert.deepEqual(warpPlan(set, { contrast: 'key' }, orla, 'off').side, { base: '"koi"' })
  assert.deepEqual(warpPlan(set, { contrast: 'key' }, orla).side, { base: '"koi"', contrast: 'key' })
})

test('a linked Warp settings file is written through its link, which an identical link then replaces so Warp hears every write', async () => {
  const configHome = fixture()
  const home = fixture()
  const homes = homesAt(configHome, home)
  const settings = warpSettings(home, configHome)
  const real = join(home, 'dotfiles', 'warp.toml')
  const mine = '[appearance.themes]\ntheme = "Dracula"\n'
  mkdirSync(dirname(real), { recursive: true })
  mkdirSync(dirname(settings), { recursive: true })
  writeFileSync(real, mine)
  const text = relative(dirname(settings), real)
  symlinkSync(text, settings)
  let link = lstatSync(settings).ino

  const relinked = () => {
    const was = link
    link = lstatSync(settings).ino

    return readlinkSync(settings) === text && link !== was
  }

  sync(
    homes,
    manifest,
    { terminals: ['warp'], palettes: ['ttheme-project@ttheme/orla', 'ttheme-project@ttheme/juno'] },
    home,
  )
  const until = Date.now() + 4000

  while (!/name = "ttheme-project@ttheme\/orla, dark"/.test(readFileSync(real, 'utf8')) && Date.now() < until) {
    await new Promise((resolve) => setTimeout(resolve, 50))
  }

  await new Promise((resolve) => setTimeout(resolve, 100))
  assert.match(readFileSync(real, 'utf8'), /name = "ttheme-project@ttheme\/orla, dark"/)
  assert.ok(relinked())
  sync(
    homes,
    manifest,
    {
      terminals: ['warp'],
      palettes: ['ttheme-project@ttheme/orla', 'ttheme-project@ttheme/juno'],
      startup: 'ttheme-project@ttheme/juno',
    },
    home,
  )
  assert.match(readFileSync(real, 'utf8'), /name = "ttheme-project@ttheme\/juno, dark"/)
  assert.ok(relinked())
  sync(
    homes,
    manifest,
    { terminals: ['warp'], palettes: ['ttheme-project@ttheme/orla', 'ttheme-project@ttheme/juno'], off: true },
    home,
  )
  assert.equal(readFileSync(real, 'utf8'), mine)
  assert.ok(relinked())
})

test('a linked Warp settings file in a folder ttheme cannot write still takes the theme, and the sync goes on', () => {
  const configHome = fixture()
  const home = fixture()
  const homes = homesAt(configHome, home)
  const settings = warpSettings(home, configHome)
  const real = join(home, 'dotfiles', 'warp.toml')
  mkdirSync(dirname(real), { recursive: true })
  mkdirSync(dirname(settings), { recursive: true })
  writeFileSync(real, '[appearance.themes]\ntheme = "Dracula"\n')
  symlinkSync(real, settings)

  const state: Installed = {
    terminals: ['warp'],
    palettes: ['ttheme-project@ttheme/orla', 'ttheme-project@ttheme/juno'],
    startup: 'ttheme-project@ttheme/orla',
  }

  sync(homes, manifest, state, home)
  sync(homes, manifest, state, home)
  chmodSync(dirname(settings), 0o555)

  try {
    const written = sync(homes, manifest, { ...state, startup: 'ttheme-project@ttheme/juno' }, home)
    assert.match(readFileSync(real, 'utf8'), /name = "ttheme-project@ttheme\/juno, dark"/)
    assert.ok(written.includes(join(ttShell(homes.dataHome), 'palettes.zsh')))
  } finally {
    chmodSync(dirname(settings), 0o755)
  }
})

test('sync adds the Warp theme table when there is none, gives Warp its default back while off, and leaves Warp alone without a settings file', () => {
  const configHome = fixture()
  const home = fixture()
  const homes = homesAt(configHome, home)
  sync(homes, manifest, { terminals: ['warp'], palettes: ['ttheme-project@ttheme/orla'] }, home)
  assert.ok(!existsSync(warpSettings(home, configHome)))
  const settings = warpSettings(home, configHome)
  mkdirSync(join(settings, '..'), { recursive: true })
  writeFileSync(settings, '[general]\ndefault_session_mode = "agent"\n')
  sync(homes, manifest, { terminals: ['warp'], palettes: ['ttheme-project@ttheme/orla'] }, home)
  assert.match(
    readFileSync(settings, 'utf8'),
    /^default_session_mode = "agent"\n\n\[appearance\.themes\]\ntheme = \{ custom/m,
  )
  sync(homes, manifest, { terminals: ['warp'], palettes: ['ttheme-project@ttheme/orla'], off: true }, home)
  assert.match(readFileSync(settings, 'utf8'), /^theme = "dark"$/m)
})

test("sync puts the palette in both of Warp's system slots while Warp follows the system, and gives the user's back while off", () => {
  const configHome = fixture()
  const home = fixture()
  const homes = homesAt(configHome, home)
  const state: Installed = { terminals: ['warp'], palettes: ['ttheme-project@ttheme/orla'] }
  sync(homes, manifest, state, home)
  const settings = warpSettings(home, configHome)
  mkdirSync(dirname(settings), { recursive: true })

  const mine =
    '[appearance.themes]\nsystem_theme = true\nselected_system_themes = { light = "solarized_light", dark = "dracula" }\ntheme = "koi"\n'

  writeFileSync(settings, mine)
  sync(homes, manifest, state, home)
  const orla = warpThemeValue('ttheme-project@ttheme/orla, dark', plainTheme(home, 'ttheme-project@ttheme/orla'))
  const worn = readFileSync(settings, 'utf8')
  assert.equal(warpThemeOf(worn), orla)
  assert.equal(warpSystemOf(worn), warpSystemValue(orla))
  sync(homes, manifest, { ...state, off: true }, home)
  assert.equal(readFileSync(settings, 'utf8'), mine)
  writeFileSync(settings, '[appearance.themes]\nsystem_theme = true\n')
  sync(homes, manifest, state, home)
  assert.equal(warpSystemOf(readFileSync(settings, 'utf8')), warpSystemValue(orla))
  sync(homes, manifest, { ...state, off: true }, home)
  assert.equal(warpSystemOf(readFileSync(settings, 'utf8')), WARP_SYSTEM_DEFAULT)
})

test("init says when Warp's Settings sync would carry ttheme's palettes to the account's other devices", () => {
  const configHome = fixture()
  const home = fixture()
  const homes = homesAt(configHome, home)
  const state: Installed = { terminals: ['warp'], palettes: ['ttheme-project@ttheme/orla'] }
  const settings = warpSettings(home, configHome)
  mkdirSync(dirname(settings), { recursive: true })
  const synced = () => wiringNotes(homes, state, home).filter((note) => note.includes('Settings sync on'))
  writeFileSync(settings, '[account]\nis_settings_sync_enabled = false\n')
  assert.deepEqual(synced(), [])
  writeFileSync(settings, '[appearance.themes]\ntheme = "koi"\n\n[account]\nis_settings_sync_enabled = true\n')
  assert.equal(synced().length, 1)
})

test('a Warp tab names its channel by its app, else by the channel its version carries, else stable', () => {
  assert.equal(warpChannelOf({ __CFBundleIdentifier: 'dev.warp.Warp-Preview' }), 'preview')
  assert.equal(warpChannelOf({ __CFBundleIdentifier: 'dev.warp.WarpOss' }), 'oss')
  assert.equal(
    warpChannelOf({
      __CFBundleIdentifier: 'dev.warp.Warp-Stable',
      TERM_PROGRAM_VERSION: 'v0.2026.10.21.08.25.stable_02',
    }),
    'stable',
  )
  assert.equal(
    warpChannelOf({
      __CFBundleIdentifier: 'com.mitchellh.ghostty',
      TERM_PROGRAM_VERSION: 'v0.2026.10.20.08.25.preview_00',
    }),
    'preview',
  )
  assert.equal(warpChannelOf({ TERM_PROGRAM_VERSION: 'v0.2026.06.09.19.54.dev_00' }), 'dev')
  assert.equal(warpChannelOf({}), 'stable')
})

test('sync wears the startup palette in every Warp channel it finds, each through its own settings, and writes a themes folder they share once', () => {
  const configHome = fixture()
  const home = fixture()
  const homes = homesAt(configHome, home)
  const state: Installed = { terminals: ['warp'], palettes: ['ttheme-project@ttheme/orla'] }
  mkdirSync(dirname(warpThemes(home, 'preview')), { recursive: true })
  sync(homes, manifest, state, home)
  assert.ok(!existsSync(dirname(warpThemes(home))))
  const preview = warpSettings(home, configHome, 'preview')
  mkdirSync(dirname(preview), { recursive: true })
  writeFileSync(preview, '[appearance.themes]\ntheme = "koi"\n')
  sync(homes, manifest, state, home)
  assert.equal(
    warpThemeOf(readFileSync(preview, 'utf8')),
    warpThemeValue('ttheme-project@ttheme/orla, dark', plainTheme(home, 'ttheme-project@ttheme/orla', 'preview')),
  )
  sync(homes, manifest, { ...state, off: true }, home)
  assert.equal(readFileSync(preview, 'utf8'), '[appearance.themes]\ntheme = "koi"\n')

  const linked = fixture()
  mkdirSync(warpThemes(linked), { recursive: true })
  mkdirSync(dirname(warpThemes(linked, 'preview')), { recursive: true })
  symlinkSync(warpThemes(linked), warpThemes(linked, 'preview'))
  const written = sync(homes, manifest, state, linked)
  assert.ok(written.every((file) => !file.startsWith(warpThemes(linked, 'preview'))))
  const both = (['stable', 'preview'] as const).map((channel) => warpSettings(linked, configHome, channel))

  for (const file of both) {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, '[appearance.themes]\ntheme = "koi"\n')
  }

  sync(homes, manifest, state, linked)
  const orla = warpThemeValue('ttheme-project@ttheme/orla, dark', plainTheme(linked, 'ttheme-project@ttheme/orla'))
  assert.deepEqual(
    both.map((file) => warpThemeOf(readFileSync(file, 'utf8'))),
    [orla, orla],
  )
})

function pictured(homes: Homes, opacity: number): void {
  const dir = join(ttData(homes.dataHome), 'backgrounds')
  mkdirSync(dir, { recursive: true })
  writeFileSync(
    join(dir, 'ttheme-project--ttheme--orla.conf'),
    `background-image = ttheme-project--ttheme--orla@fill-40.png\nbackground-image-opacity = ${opacity}\n`,
  )
  writeFileSync(
    join(dir, 'ttheme-project--ttheme--orla@fill-40.png'),
    encodeRgba({ width: 2, height: 1, data: new Uint8Array([255, 255, 255, 255, 255, 255, 255, 0]) }),
  )
}

function warpFiles(home: string, name: string, mode = 'dark', channel: WarpChannel = 'stable'): string[] {
  return readdirSync(warpThemes(home, channel)).filter((file) =>
    new RegExp(`^${owned(name)}\\.${mode}\\.[0-9a-f]{8}\\.yaml$`).test(file),
  )
}

function picturedThemes(home: string): string[] {
  return warpFiles(home, 'ttheme-project@ttheme/orla').filter((file) =>
    readFileSync(join(warpThemes(home), file), 'utf8').includes('background_image'),
  )
}

function plainTheme(home: string, name: string, channel: WarpChannel = 'stable'): string {
  const [plain] = warpFiles(home, name, 'dark', channel).filter(
    (file) => !readFileSync(join(warpThemes(home, channel), file), 'utf8').includes('background_image'),
  )

  return plain ?? `no plain theme for ${name}`
}

test("sync keeps a palette's pictured Warp theme newer than its plain one, even where both were written at once", () => {
  const configHome = fixture()
  const home = fixture()
  const homes = homesAt(configHome, home)
  const orla = 'ttheme-project@ttheme/orla'
  const state: Installed = { terminals: ['warp'], palettes: [orla] }
  pictured(homes, 0.2)
  sync(homes, manifest, state, home)
  const at = new Date('2026-01-01T00:00:00Z')

  for (const mode of ['dark', 'light']) {
    for (const file of warpFiles(home, orla, mode)) {
      utimesSync(join(warpThemes(home), file), at, at)
    }
  }

  sync(homes, manifest, state, home)

  for (const mode of ['dark', 'light']) {
    const files = warpFiles(home, orla, mode).map((file) => join(warpThemes(home), file))

    const [shown, plain] = [true, false].map((want) =>
      files.find((file) => readFileSync(file, 'utf8').includes('background_image') === want),
    )

    assert.ok(shown && plain, mode)
    assert.ok(statSync(shown).mtimeMs > statSync(plain).mtimeMs, mode)
  }
})

test("sync gives a palette's Warp theme its picture under a name of its own, and Warp wears that one", () => {
  const configHome = fixture()
  const home = fixture()
  const homes = homesAt(configHome, home)
  pictured(homes, 0.2)

  const state: Installed = {
    terminals: ['warp'],
    palettes: ['ttheme-project@ttheme/orla', 'ttheme-project@ttheme/juno'],
  }

  sync(homes, manifest, state, home)
  const themes = warpThemes(home)
  const first = picturedThemes(home)
  assert.equal(first.length, 1)
  const theme = readFileSync(join(themes, first[0] as string), 'utf8')
  const flat = /^ {2}path: "(.+)"$/m.exec(theme)?.[1] ?? ''
  assert.match(flat, new RegExp(`^${RegExp.escape(themes)}/ttheme-ttheme-project--ttheme--orla\\.[0-9a-f]{8}\\.png$`))
  assert.match(theme, /^name: "ttheme-project@ttheme\/orla, dark, picture"$/m)
  assert.match(theme, /^background_image:\n {2}path: ".+"\n {2}opacity: 20$/m)
  assert.deepEqual([...decodePng(readFileSync(flat)).data], [255, 255, 255, 255, 17, 25, 28, 255])
  assert.doesNotMatch(
    readFileSync(join(themes, plainTheme(home, 'ttheme-project@ttheme/orla')), 'utf8'),
    /background_image/,
  )
  assert.deepEqual(warpFiles(home, 'ttheme-project@ttheme/juno'), [plainTheme(home, 'ttheme-project@ttheme/juno')])
  const settings = warpSettings(home, configHome)
  mkdirSync(join(settings, '..'), { recursive: true })
  writeFileSync(settings, '[appearance.themes]\ntheme = "Dracula"\n')
  sync(homes, manifest, state, home)
  assert.match(readFileSync(settings, 'utf8'), new RegExp(`path = "${RegExp.escape(first[0] as string)}"`))
  pictured(homes, 0.5)
  sync(homes, manifest, state, home)
  assert.match(readFileSync(settings, 'utf8'), new RegExp(`path = "${RegExp.escape(first[0] as string)}"`))
  sync(homes, manifest, state, home)
  sync(homes, manifest, state, home)
  const now = picturedThemes(home)
  assert.deepEqual(now.length, 1)
  assert.notEqual(now[0], first[0])
  assert.match(readFileSync(settings, 'utf8'), new RegExp(`path = "${RegExp.escape(now[0] as string)}"`))
  const again = readFileSync(join(themes, now[0] as string), 'utf8')
  assert.match(again, new RegExp(`^ {2}path: "${RegExp.escape(flat)}"\\n {2}opacity: 50$`, 'm'))
  const light = inMode(entry('ttheme-project@ttheme/orla'), 'light').background
  const image = join(ttData(homes.dataHome), 'backgrounds', 'ttheme-project--ttheme--orla@fill-40.png')
  const ahead = warpPictureFile('ttheme-project@ttheme/orla', image, light)

  assert.deepEqual(
    readdirSync(themes)
      .filter((file) => file.endsWith('.png'))
      .sort(),
    [flat.slice(themes.length + 1), ahead].sort(),
  )

  const [r, g, b] = [1, 3, 5].map((at) => Number.parseInt(light.slice(at, at + 2), 16))
  assert.deepEqual([...decodePng(readFileSync(join(themes, ahead))).data], [255, 255, 255, 255, r, g, b, 255])
})

test("sync drops the Warp theme a preview left behind once its process is gone and Warp's settings name another, with the picture only it named", () => {
  const configHome = fixture()
  const home = fixture()
  const homes = homesAt(configHome, home)
  const state: Installed = { terminals: ['warp'], palettes: ['ttheme-project@ttheme/orla'] }
  sync(homes, manifest, state, home)
  const themes = warpThemes(home)
  const gone = spawnSync(process.execPath, ['-e', '']).pid
  const view = (maker: number, n: number) => `${owned('ttheme-project@ttheme/orla')}.view-${maker}-${n}.yaml`
  const picture = (version: string) => `${owned('ttheme-project@ttheme/orla')}.${version}.png`

  const leave = (file: string, png: string) => {
    writeFileSync(join(themes, png), '')
    writeFileSync(
      join(themes, file),
      `name: "ttheme-project@ttheme/orla, dark, picture"\nbackground_image:\n  path: "${join(themes, png)}"\n  opacity: 20\n`,
    )
  }

  leave(view(process.pid, 1), picture('0000000a'))
  leave(view(gone, 1), picture('0000000b'))
  leave(view(gone, 2), picture('0000000c'))
  const settings = warpSettings(home, configHome)
  mkdirSync(join(settings, '..'), { recursive: true })
  writeFileSync(
    settings,
    `[appearance.themes]\ntheme = ${warpThemeValue('ttheme-project@ttheme/orla, dark, picture', view(gone, 2))}\n`,
  )

  const left = () =>
    readdirSync(themes)
      .filter((file) => file.includes('.view-') || /\.0000000[abc]\.png$/.test(file))
      .sort()

  sync(homes, manifest, state, home)
  assert.deepEqual(
    left(),
    [view(process.pid, 1), view(gone, 2), picture('0000000a'), picture('0000000c')].sort(),
    'the view of a process still running stays, and so does the one the settings named',
  )
  assert.doesNotMatch(readFileSync(settings, 'utf8'), /\.view-/)
  sync(homes, manifest, state, home)
  assert.deepEqual(left(), [view(process.pid, 1), picture('0000000a')].sort())
})

test('Warp wears the plain theme of a palette whose picture cannot be read', () => {
  const configHome = fixture()
  const home = fixture()
  const homes = homesAt(configHome, home)
  const dir = join(ttData(homes.dataHome), 'backgrounds')
  mkdirSync(dir, { recursive: true })
  writeFileSync(
    join(dir, 'ttheme-project--ttheme--juno.conf'),
    'background-image = ttheme-project--ttheme--juno@fill-40.png\n',
  )
  const settings = warpSettings(home, configHome)
  mkdirSync(join(settings, '..'), { recursive: true })
  writeFileSync(settings, '[appearance.themes]\ntheme = "Dracula"\n')

  const state: Installed = {
    terminals: ['warp'],
    palettes: ['ttheme-project@ttheme/orla', 'ttheme-project@ttheme/juno'],
    startup: 'ttheme-project@ttheme/juno',
  }

  sync(homes, manifest, state, home)
  sync(homes, manifest, state, home)
  assert.match(
    readFileSync(settings, 'utf8'),
    new RegExp(
      `name = "ttheme-project@ttheme/juno, dark", path = "${RegExp.escape(plainTheme(home, 'ttheme-project@ttheme/juno'))}"`,
    ),
  )
  assert.deepEqual(warpFiles(home, 'ttheme-project@ttheme/juno'), [plainTheme(home, 'ttheme-project@ttheme/juno')])
})

test('a picture changed anywhere moves Warp to the new pictured theme only while Warp wears that palette', () => {
  const configHome = fixture()
  const home = fixture()
  const homes = homesAt(configHome, home)
  pictured(homes, 0.2)

  const state: Installed = {
    terminals: ['warp'],
    palettes: ['ttheme-project@ttheme/orla', 'ttheme-project@ttheme/juno'],
  }

  writeBundled(homes, { builtin: manifest, commons: { works: [] } })
  writeInstalled(homes, state)
  sync(homes, manifest, state, home)
  const settings = warpSettings(home, configHome)
  mkdirSync(join(settings, '..'), { recursive: true })
  const mine = '[appearance.themes]\ntheme = "Dracula"\n'
  writeFileSync(settings, mine)
  pictured(homes, 0.4)
  refreshPictures(homes, home)
  refreshPictures(homes, home)
  assert.equal(readFileSync(settings, 'utf8'), mine)
  writeFileSync(
    settings,
    `[appearance.themes]\ntheme = ${warpThemeValue('ttheme-project@ttheme/juno, dark', plainTheme(home, 'ttheme-project@ttheme/juno'))}\n`,
  )
  pictured(homes, 0.3)
  refreshPictures(homes, home)
  refreshPictures(homes, home)
  assert.match(
    readFileSync(settings, 'utf8'),
    new RegExp(`path = "${RegExp.escape(plainTheme(home, 'ttheme-project@ttheme/juno'))}"`),
  )
  const gone = `[appearance.themes]\ntheme = ${warpThemeValue('bram', 'ttheme-bram.0123abcd.yaml')}\n`
  writeFileSync(settings, gone)
  refreshPictures(homes, home)
  assert.equal(readFileSync(settings, 'utf8'), gone)
  writeFileSync(
    settings,
    `[appearance.themes]\ntheme = ${warpThemeValue('ttheme-project@ttheme/orla, dark', plainTheme(home, 'ttheme-project@ttheme/orla'))}\n`,
  )
  refreshPictures(homes, home)
  const now = picturedThemes(home)
  assert.equal(now.length, 1)
  assert.match(
    readFileSync(settings, 'utf8'),
    new RegExp(`name = "ttheme-project@ttheme/orla, dark, picture", path = "${RegExp.escape(now[0] as string)}"`),
  )
  assert.match(readFileSync(join(warpThemes(home), now[0] as string), 'utf8'), /^ {2}opacity: 30$/m)
})

test('the shell names a laid Warp picture as the CLI does, so preview draws straight into the file a save shows', () => {
  const layer = readFileSync(join(ROOT, 'shell', 'adapters', 'warp.zsh'), 'utf8')
  const from = layer.indexOf('__tt_warp_laid() {')
  const laid = layer.slice(from, layer.indexOf('\n}\n', from) + 2)

  const cases: [string, string, string][] = [
    ['wren', '/Users/ivo/.config/ttheme/backgrounds/wren.6fc048f5@115-center-right-2912x2040.png', '#211513'],
    [
      'kumquat@marketplace/orla',
      '/home/사용자/.config/ttheme/backgrounds/kumquat--marketplace--orla.0a1b2c3d@fill-40.png',
      '#2A1B3C',
    ],
  ]

  const shell = spawnSync(
    'zsh',
    [
      '-f',
      '-c',
      `typeset -A TTHEME_PALETTE; TTHEME_WARP_THEMES=/t\n${laid}\nwhile read -r pal bg img; do TTHEME_PALETTE[$pal]="$bg #ffffff"; __tt_warp_laid $pal $img; print -r -- $REPLY; done`,
    ],
    { input: `${cases.map(([pal, image, bg]) => `${pal} ${bg} ${image}`).join('\n')}\n`, encoding: 'utf8' },
  )

  assert.deepEqual(
    shell.stdout.trimEnd().split('\n'),
    cases.map(([pal, image, bg]) => `/t/${warpPictureFile(pal, image, bg)}`),
  )
})

interface ItermProfile {
  Name: string
  Guid: string
  'Dynamic Profile Parent GUID'?: string
  'Use Separate Colors for Light and Dark Mode'?: boolean
  'Harmonize 256 Colors'?: boolean
  'Background Image Location'?: string
  'Background Image Mode'?: number
  'Background Color'?: Record<string, string | number>
  Blend?: number
}

test('sync writes an iTerm2 profile per installed palette, in P3 with one color set for both modes', () => {
  const configHome = fixture()
  const home = fixture()
  const homes = homesAt(configHome, home)
  const profiles = itermProfilesPath(home)

  const read = () => {
    const doc: { Profiles: ItermProfile[] } = JSON.parse(readFileSync(profiles, 'utf8'))

    return doc.Profiles
  }

  sync(
    homes,
    manifest,
    {
      terminals: ['iterm2'],
      startup: 'ttheme-project@ttheme/juno',
      itermBase: 'BASE',
      palettes: ['ttheme-project@ttheme/orla', 'ttheme-project@ttheme/juno'],
    },
    home,
  )
  const written = read()
  const orla = written[1]
  assert.ok(orla)
  assert.ok(written.every((p) => p['Dynamic Profile Parent GUID'] === 'BASE'))
  assert.deepEqual(
    written.map((p) => [p.Name, p.Guid]),
    [
      ['ttheme: default', 'ttheme-default'],
      ['ttheme: ttheme-project@ttheme/orla', 'ttheme-ttheme-project--ttheme--orla'],
      ['ttheme: ttheme-project@ttheme/juno', 'ttheme-ttheme-project--ttheme--juno'],
    ],
  )
  assert.deepEqual({ ...written[0], Name: 0, Guid: 0 }, { ...written[2], Name: 0, Guid: 0 })
  assert.match(
    readFileSync(join(ttShell(homes.dataHome), 'palettes.zsh'), 'utf8'),
    /^typeset -g TTHEME_STARTUP=ttheme-project@ttheme\/juno$/m,
  )
  assert.equal(orla['Use Separate Colors for Light and Dark Mode'], false)
  assert.equal('Harmonize 256 Colors' in orla, false)
  assert.equal(orla['Background Image Location'], '')
  assert.deepEqual(orla['Background Color'], {
    'Alpha Component': 1,
    'Blue Component': 0x1c / 255,
    'Color Space': 'P3',
    'Green Component': 0x19 / 255,
    'Red Component': 0x11 / 255,
  })
  sync(
    homes,
    manifest,
    { terminals: ['iterm2'], off: true, itermBase: 'BASE', palettes: ['ttheme-project@ttheme/orla'] },
    home,
  )
  assert.deepEqual(
    read().map((p) => p.Name),
    ['ttheme: default', 'ttheme: ttheme-project@ttheme/orla'],
  )
  assert.deepEqual(read()[0], {
    Name: 'ttheme: default',
    Guid: 'ttheme-default',
    'Dynamic Profile Parent GUID': 'BASE',
    'Background Image Location': '',
  })
  sync(homes, manifest, { terminals: ['iterm2'], off: true, palettes: ['ttheme-project@ttheme/orla'] }, home)
  assert.deepEqual(
    read().map((p) => p.Name),
    ['ttheme: ttheme-project@ttheme/orla'],
  )
  assert.ok(!existsSync(join(configHome, 'iterm2')))
})

test('palettes.zsh tells the iTerm2 adapter whether iTerm2 lets a control sequence switch the profile, and where the profiles are', () => {
  const configHome = fixture()
  const home = fixture()
  const homes = homesAt(configHome, home)
  const table = () => readFileSync(join(ttShell(homes.dataHome), 'palettes.zsh'), 'utf8')

  const prefs = (value: string | undefined): Host => ({
    platform: 'darwin',
    env: { TTHEME_ITERM_SUITE: 'suite' },
    run: (command, args) =>
      command === 'defaults' && args.join(' ') === 'read suite PreventEscapeSequenceFromChangingProfile'
        ? value
        : undefined,
  })

  sync(homes, manifest, { terminals: ['iterm2'], palettes: ['ttheme-project@ttheme/orla'] }, home, prefs('0'))
  assert.match(table(), /^typeset -g TTHEME_ITERM_SWITCH='1'$/m)
  assert.ok(table().includes(`\ntypeset -g TTHEME_ITERM_PROFILES='${itermProfilesPath(home)}'\n`))

  for (const value of ['1', undefined]) {
    sync(homes, manifest, { terminals: ['iterm2'], palettes: ['ttheme-project@ttheme/orla'] }, home, prefs(value))
    assert.match(table(), /^typeset -g TTHEME_ITERM_SWITCH=''$/m)
  }
})

test("sync gives a palette's iTerm2 profile its picture, tuning and off switch", () => {
  const configHome = fixture()
  const home = fixture()
  const homes = homesAt(configHome, home)
  const dir = join(ttData(homes.dataHome), 'backgrounds')
  mkdirSync(dir, { recursive: true })
  writeFileSync(
    join(dir, 'ttheme-project--ttheme--orla.conf'),
    'background-image = ttheme-project--ttheme--orla@fill-40.png\nbackground-image-fit = cover\nbackground-image-opacity = 0.2\nconfig-file = ?ttheme-project--ttheme--orla.tune.conf\n',
  )
  writeFileSync(
    join(dir, 'ttheme-project--ttheme--orla.tune.conf'),
    'background-image = ~/orla@60-center.png\nbackground-image-fit = contain\n',
  )
  writeFileSync(
    join(dir, 'ttheme-project--ttheme--juno.conf'),
    `background-image = ${join(dir, 'ttheme-project--ttheme--juno.png')}\nconfig-file = ?ttheme-project--ttheme--juno.off.conf\n`,
  )
  writeFileSync(join(dir, 'ttheme-project--ttheme--juno.off.conf'), 'background-image =\n')
  sync(
    homes,
    manifest,
    { terminals: ['iterm2'], palettes: ['ttheme-project@ttheme/orla', 'ttheme-project@ttheme/juno'] },
    home,
  )

  const pick = ({ Name, ...p }: ItermProfile) => [
    Name,
    p['Background Image Location'],
    p['Background Image Mode'],
    p.Blend,
  ]

  const doc: { Profiles: ItermProfile[] } = JSON.parse(readFileSync(itermProfilesPath(home), 'utf8'))

  assert.deepEqual(doc.Profiles.map(pick), [
    ['ttheme: default', join(home, 'orla@60-center.png'), 3, 0.2],
    ['ttheme: ttheme-project@ttheme/orla', join(home, 'orla@60-center.png'), 3, 0.2],
    ['ttheme: ttheme-project@ttheme/juno', '', undefined, undefined],
  ])
})

test('startupPalette keeps an explicit choice and falls to the first otherwise', () => {
  assert.equal(
    startupPalette({
      terminals: [],
      startup: 'ttheme-project@ttheme/juno',
      palettes: ['ttheme-project@ttheme/orla', 'ttheme-project@ttheme/juno'],
    }),
    'ttheme-project@ttheme/juno',
  )
  assert.equal(
    startupPalette({ terminals: [], startup: 'ttheme-project@ttheme/gone', palettes: ['ttheme-project@ttheme/orla'] }),
    'ttheme-project@ttheme/orla',
  )
  assert.equal(startupPalette({ terminals: [], palettes: [] }), undefined)
})

test('forget removes only the named palettes', () => {
  const home = fixture()
  const homes = homesAt(home)
  sync(homes, manifest, {
    terminals: ['ghostty'],
    palettes: ['ttheme-project@ttheme/ember', 'ttheme-project@ttheme/orla', 'ttheme-project@ttheme/juno'],
  })
  const removed = forget(homes, manifest, ['ghostty'], ['ttheme-project@ttheme/juno'])
  assert.deepEqual(removed, [
    join(home, 'ghostty', 'themes', 'ttheme-ttheme-project--ttheme--juno.dark'),
    join(home, 'ghostty', 'themes', 'ttheme-ttheme-project--ttheme--juno.light'),
  ])
  assert.ok(existsSync(join(home, 'ghostty', 'themes', 'ttheme-ttheme-project--ttheme--orla.dark')))
  assert.ok(!existsSync(join(home, 'ghostty', 'themes', 'ttheme-ttheme-project--ttheme--juno.dark')))
})

function defaultsAt(initial: string | undefined) {
  let value = initial
  const writes: string[] = []

  const host: Host = {
    platform: 'darwin',
    env: {},
    run: (command, args) => {
      if (command === 'defaults' && args[0] === 'read') {
        return value
      }

      if (command === 'defaults' && args[0] === 'write') {
        value = args[4]
        writes.push(args[4] ?? '')

        return ''
      }

      return undefined
    },
  }

  return { host, writes }
}

test('iTerm2 takes ttheme: default as its default profile, keeps it while off and gives the one it replaced back once nothing is installed', () => {
  const { host, writes } = defaultsAt('USER')
  const state = withBases(nowhere, { terminals: ['iterm2'], palettes: ['ttheme-project@ttheme/orla'] }, host)
  assert.equal(state.itermBase, 'USER')
  assert.ok(pointDefaults(nowhere, state, true, host).has('iterm2'))
  assert.ok(!pointDefaults(nowhere, state, true, host).has('iterm2'))
  assert.equal(withBases(nowhere, state, host).itermBase, 'USER')
  assert.ok(!pointDefaults(nowhere, { ...state, off: true }, false, host).has('iterm2'))
  assert.ok(pointDefaults(nowhere, { ...state, palettes: [] }, false, host).has('iterm2'))
  assert.deepEqual(writes, ['ttheme-default', 'USER'])
})

test('a default profile is taken when asked or already ours, given back when ours and nothing is worn, and kept otherwise', () => {
  assert.equal(pointingOf('ttheme-project@ttheme/orla', true, false), 'take')
  assert.equal(pointingOf('ttheme-project@ttheme/orla', false, true), 'take')
  assert.equal(pointingOf('ttheme-project@ttheme/orla', false, false), 'keep')
  assert.equal(pointingOf(undefined, true, true), 'give')
  assert.equal(pointingOf(undefined, false, true), 'give')
  assert.equal(pointingOf(undefined, true, false), 'keep')
})

test('an install stands empty, off or on, and wears its startup palette only while on', () => {
  const state: Installed = {
    terminals: [],
    startup: 'ttheme-project@ttheme/juno',
    palettes: ['ttheme-project@ttheme/orla', 'ttheme-project@ttheme/juno'],
  }

  assert.deepEqual(standingOf(state), { is: 'on', startup: 'ttheme-project@ttheme/juno' })
  assert.deepEqual(standingOf({ ...state, off: true }), { is: 'off', startup: 'ttheme-project@ttheme/juno' })
  assert.deepEqual(standingOf({ ...state, startup: 'ttheme-project@ttheme/gone' }), {
    is: 'on',
    startup: 'ttheme-project@ttheme/orla',
  })
  assert.deepEqual(standingOf({ ...state, off: true, palettes: [] }), { is: 'empty' })
})

test('a terminal dropped from the install gets its default profile back and loses the files ttheme wrote for it', () => {
  const configHome = fixture()
  const home = fixture()
  const homes = homesAt(configHome, home)
  const { host, writes } = defaultsAt('USER')
  const both: Installed = { terminals: ['iterm2', 'ghostty'], palettes: ['ttheme-project@ttheme/orla'] }
  commit(homes, manifest, undefined, both, true, host, home)
  const taken = readInstalled(homes)
  assert.equal(taken.itermBase, 'USER')
  assert.ok(existsSync(itermProfilesPath(home)))
  commit(homes, manifest, taken, { ...taken, terminals: ['ghostty'] }, false, host, home)
  assert.deepEqual(writes, ['ttheme-default', 'USER'])
  assert.ok(!existsSync(itermProfilesPath(home)))
  assert.deepEqual(readInstalled(homes).terminals, ['ghostty'])
  assert.ok(existsSync(join(configHome, 'ghostty', 'themes', 'ttheme-ttheme-project--ttheme--orla.dark')))
})

test('iTerm2 keeps its default profile when nothing is worn, it is not wired, or the user picked one ttheme did not take', () => {
  const { host, writes } = defaultsAt('USER')
  assert.equal(pointDefaults(nowhere, { terminals: ['iterm2'], palettes: [] }, false, host).size, 0)
  assert.equal(
    pointDefaults(nowhere, { terminals: ['ghostty'], palettes: ['ttheme-project@ttheme/orla'] }, true, host).size,
    0,
  )
  assert.equal(
    pointDefaults(nowhere, { terminals: ['iterm2'], palettes: ['ttheme-project@ttheme/orla'] }, false, host).size,
    0,
  )
  assert.equal(
    withBases(
      nowhere,
      { terminals: ['iterm2'], palettes: ['ttheme-project@ttheme/orla'] },
      defaultsAt('ttheme-ttheme-project--ttheme--orla').host,
    ).itermBase,
    undefined,
  )
  assert.deepEqual(writes, [])
})

test('a palette that leaves its marketplace keeps working from the copy the last sync kept', () => {
  const home = fixture()
  const homes = homesAt(home)
  sync(homes, manifest, {
    terminals: ['ghostty'],
    palettes: ['ttheme-project@ttheme/orla', 'ttheme-project@ttheme/juno'],
  })

  const without: Manifest = {
    ...manifest,
    palettes: manifest.palettes.filter((p) => p.name !== 'ttheme-project@ttheme/juno'),
  }

  sync(homes, without, {
    terminals: ['ghostty'],
    palettes: ['ttheme-project@ttheme/orla', 'ttheme-project@ttheme/juno'],
  })
  assert.match(
    readFileSync(join(ttShell(homes.dataHome), 'palettes.zsh'), 'utf8'),
    /TTHEME_ORDER=\(ttheme-project@ttheme\/juno ttheme-project@ttheme\/orla\)/,
  )
})

test("a marketplace's palette gets theme files and a startup line with -- for the @ and the /", () => {
  const home = fixture()
  const homes = homesAt(home)

  const shared: Manifest = {
    ...manifest,
    palettes: [...manifest.palettes, entry('kai@dust/pip', { upstream: { palette: 'ttheme-project@ttheme/orla' } })],
  }

  sync(homes, shared, { terminals: ['ghostty', 'kitty'], palettes: ['kai@dust/pip'] })
  assert.ok(existsSync(join(home, 'ghostty', 'themes', 'ttheme-kai--dust--pip.dark')))
  assert.ok(existsSync(join(home, 'kitty', 'themes', 'ttheme-kai--dust--pip.dark.conf')))
  assert.match(
    readFileSync(join(ttTerminals(homes.dataHome), 'ghostty.conf'), 'utf8'),
    /^theme = ttheme-kai--dust--pip\.dark$/m,
  )
  assert.match(readFileSync(join(ttShell(homes.dataHome), 'palettes.zsh'), 'utf8'), /TTHEME_ORDER=\(kai@dust\/pip\)/)
})

test('installed.json keeps every field it holds through a write and a read', () => {
  const home = fixture()
  const homes = homesAt(home)

  const state: Required<Installed> = {
    terminals: ['ghostty', 'iterm2', 'windows-terminal'],
    author: 'kai',
    startup: 'ttheme-project@ttheme/orla',
    off: true,
    itermBase: 'A1B2C3',
    konsoleBase: 'Mine.profile',
    terminalBase: 'Clear Dark',
    wtHome: '/mnt/c/Users/kai/AppData/Local',
    wtProfile: '{61c54bbd-c2c6-5271-96e7-009a87ff44bf}',
    marketplaces: ['ttheme-project/marketplace', 'alice/pastel#v1'],
    updates: { 'alice/pastel#v1': true, ttheme: false },
    colorsMoved: true,
    skills: ['agents', 'claude'],
    runner: 'bunx',
    answered: ['terminals', 'mode', 'palettes', 'skills'],
    palettes: ['ttheme-project@ttheme/orla', 'alice@pastel/dusk'],
  }

  writeInstalled(homes, state)
  assert.deepEqual(readInstalled(homes), state)
})

test('a pinned picture keeps its look in the zsh table while Pictures is off, so the tab gets that picture back', () => {
  const home = fixture()
  const homes = homesAt(home)
  const name = 'ttheme-project@ttheme/orla'
  const dir = join(ttData(homes.dataHome), 'backgrounds')
  mkdirSync(dir, { recursive: true })
  mkdirSync(join(home, 'ttheme'), { recursive: true })

  writeFileSync(
    join(dir, 'ttheme-project--ttheme--orla.b2.png'),
    encodeRgba({ width: 2, height: 1, data: new Uint8Array([255, 255, 255, 255, 255, 255, 255, 0]) }),
  )

  const picture = {
    key: 'b2',
    stem: 'ttheme-project--ttheme--orla.b2',
    fill: 'ttheme-project--ttheme--orla.b2.png',
    opacity: 0.3,
  }

  writeFileSync(
    join(dir, 'images.json'),
    JSON.stringify({ version: 1, palettes: { [name]: { active: 'b2', pictures: [picture] } } }),
  )

  writeFileSync(join(home, 'ttheme', 'pins'), `/work  ${name}:b2\n`)
  const state: Installed = { terminals: ['ghostty'], palettes: [name] }

  const looks = () =>
    /^typeset -gA TTHEME_LOOK=\(\n(.*)\n\)$/m.exec(
      readFileSync(join(ttShell(homes.dataHome), 'start.zsh'), 'utf8'),
    )?.[1] ?? ''

  sync(homes, manifest, state)
  assert.match(looks(), /^ {2}ttheme-project@ttheme\/orla:b2 /)

  writeFileSync(join(home, 'ttheme', 'config.zsh'), ': ${TTHEME_BG:=off}\n')
  sync(homes, manifest, state)
  assert.match(looks(), /^ {2}ttheme-project@ttheme\/orla:b2 /)
})
