import assert from 'node:assert/strict'
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, sep } from 'node:path'
import { test } from 'node:test'
import { modeOf } from '../../core/mode.ts'
import { setText } from '../../core/sets.ts'
import { readBundled, readMarketplaces } from '../../store/available.ts'
import type { Host } from '../../store/host.ts'
import type { Installed } from '../../store/installed.ts'
import { homesOf, ttCache, ttData, ttShell, ttState, ttTerminals } from '../../store/paths.ts'
import { makePreset, usePreset } from '../../store/presets.ts'
import { renamedState } from '../../store/rename.ts'
import { MANAGED, presetTemplate, withSetting } from '../../store/wiring.ts'
import { sync } from '../sync.ts'
import { applyUninstall, planUninstall } from '../uninstall.ts'
import { answeredBefore, startingMode, unanswered } from './ask.ts'
import { applyInit, layerNode } from './init.ts'
import {
  againManifest,
  type InitOptions,
  type InitPaths,
  installedState,
  planAgain,
  planInit,
  planUpgrade,
  renamesFor,
} from './plan.ts'

function bundleFixture() {
  const palette = (name: string, subject?: string) => ({
    name,
    ...(subject ? { subject } : {}),
    background: '#101010',
    foreground: '#f0f0f0',
    cursor: '#ff8800',
    selection: '#303030',
    backdrop: { slot: 'cursor', color: '#ff8800', opacity: 0.2 },
    ansi: Array.from({ length: 16 }, (_, i) => `#${i.toString(16).repeat(6)}`),
    gate: [21, 21, 0, 21, 21],
  })

  return {
    version: '0.0.0',
    gate: [],
    palettes: [palette('ttheme-project@ttheme/ember'), palette('ttheme-project@ttheme/juno', 'starfall/juno')],
  }
}

const commonsFixture = {
  works: [{ id: 'starfall', name: 'Starfall', characters: [{ id: 'juno', native: ['ジュノ'] }] }],
}

function paletteText(): string {
  return [
    '[colors]',
    'background = "#101010"',
    'foreground = "#f0f0f0"',
    'cursor = "#ff8800"',
    'selection_background = "#303030"',
    `ansi = [${Array.from({ length: 16 }, (_, i) => `"#${i.toString(16).repeat(6)}"`).join(', ')}]`,
    '',
  ].join('\n')
}

function withMarketplaces(paths: InitPaths): string {
  const dust = join(paths.home, 'dust')
  mkdirSync(join(dust, 'sets'), { recursive: true })
  writeFileSync(join(dust, 'ttheme-marketplace.toml'), 'name = "moss"\n\n[owner]\nname = "kai"\n')
  writeFileSync(join(dust, 'sets', 'original.toml'), setText([{ slug: 'fern', text: paletteText() }]))
  const cache = join(ttCache(paths.cacheHome), 'marketplaces')
  mkdirSync(cache, { recursive: true })
  writeFileSync(
    join(cache, 'alice--pastel.json'),
    JSON.stringify({
      files: {
        'ttheme-marketplace.toml': 'name = "pastel"\n\n[owner]\nname = "alice"\n',
        'sets/original.toml': setText([{ slug: 'dusk', text: paletteText() }]),
      },
    }),
  )

  return dust
}

function makeFixture(): InitPaths {
  const base = mkdtempSync(join(tmpdir(), 'ttheme-init-'))
  const root = join(base, 'repo')

  const files = {
    'bin/ttheme.js': 'cli',
    'bin/ttheme.js.map': 'map',
    'bin/package.json': '{"type":"module"}',
    'bin/resvg.wasm': 'wasm',
    'bin/mono-regular.ttf': 'regular',
    'bin/mono-bold.ttf': 'bold',
    'shell/ttheme.zsh': 'ttheme layer',
    'shell/ttheme.bash': 'ttheme bash layer',
    'shell/entry.zsh': 'ttheme entry',
    'shell/entry.bash': 'ttheme bash entry',
    'shell/entry.js': 'ttheme cli entry',
    'shell/preview.zsh': 'preview',
    'shell/preview.bash': 'bash preview',
    'shell/layer/state.zsh': 'layer state',
    'shell/preview/actions.zsh': 'preview actions',
    'shell/launch-tab.zsh': '#!/bin/zsh -f',
    'shell/launch-tab.bash': '#!/usr/bin/env bash',
    'shell/adapters/_osc.zsh': 'osc',
    'shell/adapters/kitty.zsh': 'kitty adapter',
    'dist/ghostty/themes/ember': 'ember theme',
    'dist/ghostty/themes/juno': 'juno theme',
    'dist/kitty/themes/ember.conf': 'ember kitty',
    'dist/kitty/themes/juno.conf': 'juno kitty',
    'dist/alacritty/themes/ember.toml': 'ember alacritty',
    'dist/alacritty/themes/juno.toml': 'juno alacritty',
    'dist/builtin.json': JSON.stringify(bundleFixture()),
    'skills/ttheme-palette/SKILL.md': '---\nname: ttheme-palette\n---\n',
  } satisfies Record<string, string>

  for (const [path, content] of Object.entries(files)) {
    mkdirSync(join(root, path, '..'), { recursive: true })
    writeFileSync(join(root, path), content)
  }

  const home = join(base, 'home')
  const homes = homesOf({}, home)
  mkdirSync(join(homes.configHome, 'ttheme'), { recursive: true })
  mkdirSync(ttCache(homes.cacheHome), { recursive: true })
  writeFileSync(join(ttCache(homes.cacheHome), 'commons.json'), JSON.stringify(commonsFixture))

  return { root, home, ...homes, zdotdir: home }
}

function options(partial: Partial<InitOptions> = {}): InitOptions {
  return { terminals: ['ghostty'], palettes: [], ...partial }
}

test('planInit places the runtime layer and touches only .zshrc', () => {
  const paths = makeFixture()
  const plan = planInit(options({ terminals: ['ghostty', 'kitty'] }), paths)
  const tthemeDir = ttData(paths.dataHome)

  assert.deepEqual(
    plan.copies.map((c) => c.to),
    ['ttheme.zsh', 'ttheme.bash', 'ttheme.js', 'launch-tab.zsh', 'launch-tab.bash'].map((file) =>
      join(tthemeDir, file),
    ),
  )

  for (const expected of [
    'ttheme.js',
    'package.json',
    'builtin.json',
    'ttheme.zsh',
    'ttheme.bash',
    'preview.zsh',
    'preview.bash',
    join('layer', 'state.zsh'),
    join('preview', 'actions.zsh'),
    join('adapters', '_osc.zsh'),
  ]) {
    assert.ok(
      plan.code.some((c) => c.to === expected),
      `missing code file ${expected}`,
    )
  }

  assert.deepEqual(
    plan.edits.map((e) => e.file),
    [join(paths.home, '.zshrc')],
  )
})

test('planInit copies no theme files', () => {
  const paths = makeFixture()
  const plan = planInit(options({ terminals: ['ghostty', 'kitty'] }), paths)
  assert.ok(!plan.copies.some((c) => c.to.includes(`${sep}themes${sep}`)))
})

test('applyInit leaves a fresh install with an empty table and no terminal theme', () => {
  const paths = makeFixture()
  applyInit(planInit(options({ terminals: ['ghostty'] }), paths))
  const table = readFileSync(join(ttShell(paths.dataHome), 'palettes.zsh'), 'utf8')
  assert.match(table, /TTHEME_ORDER=\(\)/)
  const ghostty = readFileSync(join(paths.configHome, 'ghostty', 'config'), 'utf8')
  assert.doesNotMatch(ghostty, /^theme = /m)
  assert.deepEqual(JSON.parse(readFileSync(join(paths.configHome, 'ttheme', 'installed.json'), 'utf8')).palettes, [])
  const bundled = readBundled(paths)
  assert.deepEqual(
    bundled.builtin.palettes.map((e) => e.name),
    ['ttheme-project@ttheme/ember', 'ttheme-project@ttheme/juno'],
  )
  assert.deepEqual(
    bundled.commons.works.map((w) => w.id),
    ['starfall'],
  )
})

test('applyInit creates the layout, marks the launchers executable and wires configs', () => {
  const paths = makeFixture()
  const plan = planInit(options(), paths)
  applyInit(plan)

  for (const launcher of ['launch-tab.zsh', 'launch-tab.bash']) {
    assert.ok(statSync(join(ttData(paths.dataHome), launcher)).mode & 0o100, `${launcher} is not executable`)
  }

  const ghostty = readFileSync(join(paths.configHome, 'ghostty', 'config'), 'utf8')
  assert.match(ghostty, /# ttheme begin/)
  assert.match(ghostty, /^config-file = \?~\/\.local\/share\/ttheme\/terminals\/ghostty\.conf$/m)
  const zshrc = readFileSync(join(paths.home, '.zshrc'), 'utf8')
  assert.match(zshrc, /source .*ttheme\.zsh/)
  assert.ok(!zshrc.includes('export TTHEME_'))
})

test('applyInit seeds config.zsh once and keeps user edits on rerun', () => {
  const paths = makeFixture()
  applyInit(planInit(options(), paths))
  const configPath = join(paths.configHome, 'ttheme', 'config.zsh')
  const first = readFileSync(configPath, 'utf8')
  assert.match(first, /^# : \$\{TTHEME_TAB_PALETTE:=off\}$/m)
  assert.match(first, /^# : \$\{TTHEME_ANNOUNCE:=1\}$/m)
  writeFileSync(
    configPath,
    first
      .replace(/^# : \$\{TTHEME_TAB_PALETTE[^\n]*$/m, ': ${TTHEME_TAB_PALETTE:=seq}')
      .replace(/^# : \$\{TTHEME_FX[^\n]*$/m, ': ${TTHEME_FX:=glitch}'),
  )
  applyInit(planInit(options(), paths))
  const second = readFileSync(configPath, 'utf8')
  assert.match(second, /^: \$\{TTHEME_TAB_PALETTE:=seq\}$/m)
  assert.match(second, /^: \$\{TTHEME_FX:=glitch\}$/m)
})

test('init wears the first palette and leaves the new-tab setting at its default', () => {
  const paths = makeFixture()
  const tab = /^(?:# )?: \$\{TTHEME_TAB_PALETTE:=(\w+)\}$/m
  applyInit(planInit(options({ palettes: ['ttheme-project@ttheme/ember', 'ttheme-project@ttheme/juno'] }), paths))
  assert.match(
    readFileSync(join(ttTerminals(paths.dataHome), 'ghostty.conf'), 'utf8'),
    /^theme = ttheme-ttheme-project--ttheme--ember\.dark$/m,
  )
  assert.equal(readFileSync(join(paths.configHome, 'ttheme', 'config.zsh'), 'utf8').match(tab)?.[1], 'off')
})

test('init writes the mode it was given, and every palette is worn in it from the first table', () => {
  const paths = makeFixture()
  const config = join(paths.configHome, 'ttheme', 'config.zsh')

  const worn = () => {
    const [, background, foreground] =
      /^ {2}ttheme-project@ttheme\/ember +"(#[0-9a-f]{6}) (#[0-9a-f]{6})/m.exec(
        readFileSync(join(ttShell(paths.dataHome), 'palettes.zsh'), 'utf8'),
      ) ?? []

    return modeOf({ background: background as string, foreground: foreground as string })
  }

  applyInit(planInit(options({ palettes: ['ttheme-project@ttheme/ember'] }), paths))
  assert.match(readFileSync(config, 'utf8'), /^# : \$\{TTHEME_MODE:=dark\}$/m)
  assert.equal(worn(), 'dark')
  applyInit(planInit(options({ palettes: ['ttheme-project@ttheme/ember'], mode: 'light' }), paths))
  assert.match(readFileSync(config, 'utf8'), /^: \$\{TTHEME_MODE:=light\}$/m)
  assert.equal(worn(), 'light')
  applyInit(planUpgrade(installedState(paths) as Installed, paths))
  assert.equal(worn(), 'light')
})

test('init asked for a mode while a preset is on writes it into that preset before the first table', () => {
  const paths = makeFixture()
  const ember = 'ttheme-project@ttheme/ember'

  const worn = () => {
    const [, background, foreground] =
      /^ {2}ttheme-project@ttheme\/ember +"(#[0-9a-f]{6}) (#[0-9a-f]{6})/m.exec(
        readFileSync(join(ttShell(paths.dataHome), 'palettes.zsh'), 'utf8'),
      ) ?? []

    return modeOf({ background: background as string, foreground: foreground as string })
  }

  applyInit(planInit(options({ palettes: [ember] }), paths))
  makePreset(paths, 'outside', { startup: ember }, presetTemplate())
  usePreset(paths, 'outside')
  applyInit(planInit(options({ palettes: [ember], mode: 'light' }), paths))

  assert.equal(worn(), 'light')
  assert.match(
    readFileSync(join(paths.configHome, 'ttheme', 'presets', 'outside', 'config.zsh'), 'utf8'),
    /^: \$\{TTHEME_MODE:=light\}$/m,
  )
  assert.match(readFileSync(join(paths.configHome, 'ttheme', 'config.zsh'), 'utf8'), /^# : \$\{TTHEME_MODE:=dark\}$/m)
})

test('setting it up again starts the mode question on the mode it had, a first init on system where a terminal follows the system or the portal names a side', () => {
  assert.equal(startingMode(['system', 'light', 'dark'], 'dark', true), 'dark')
  assert.equal(startingMode(['system', 'light', 'dark'], 'dark', false), 'system')
  assert.equal(startingMode(['light', 'dark'], 'light', false), 'light')
  assert.equal(startingMode(['light', 'dark'], 'system', true), undefined)
  assert.equal(startingMode(['system', 'light', 'dark'], 'dark', false, false), 'dark')
  assert.equal(startingMode(['system', 'light', 'dark'], 'system', true, false), 'system')
})

test('a first init has every question to ask, one run again only the ones left, and a setup from before answers were kept none', () => {
  const setUp: Installed = { terminals: ['ghostty'], palettes: ['ttheme-project@ttheme/ember'] }
  assert.deepEqual(unanswered(answeredBefore(undefined), ['claude']), ['terminals', 'mode', 'palettes', 'skills'])
  assert.deepEqual(unanswered(answeredBefore({ ...setUp, answered: ['terminals', 'mode'] }), []), ['palettes'])
  assert.deepEqual(unanswered(answeredBefore(setUp), ['claude']), [])
})

test('Ghostty opens new tabs through the launcher only while they rotate, and never over a command of the user', () => {
  const paths = makeFixture()
  const own = join(ttTerminals(paths.dataHome), 'ghostty.conf')
  const config = join(paths.configHome, 'ttheme', 'config.zsh')
  const mac: Host = { platform: 'darwin', env: { SHELL: '/bin/bash' }, run: () => 'ok' }
  const linux: Host = { ...mac, platform: 'linux' }
  applyInit(planInit(options(), paths), linux)
  assert.doesNotMatch(readFileSync(own, 'utf8'), /^command = /m)
  writeFileSync(config, withSetting(readFileSync(config, 'utf8'), 'TTHEME_TAB_PALETTE', 'seq'))
  applyInit(planInit(options(), paths), mac)
  assert.match(readFileSync(own, 'utf8'), /^command = .*launch-tab\.zsh\nshell-integration = zsh$/m)
  applyInit(planInit(options(), paths), linux)
  assert.match(readFileSync(own, 'utf8'), /^command = .*launch-tab\.bash\nshell-integration = bash$/m)
  applyInit(planInit(options(), paths), { ...linux, env: { SHELL: '/bin/zsh' } })
  assert.match(readFileSync(own, 'utf8'), /^command = .*launch-tab\.zsh\nshell-integration = zsh$/m)

  const alone: Host = {
    ...linux,
    env: { SHELL: '/usr/bin/fish' },
    run: (command) => (command === 'zsh' ? undefined : 'ok'),
  }

  applyInit(planInit(options(), paths), alone)
  assert.match(readFileSync(own, 'utf8'), /^command = .*launch-tab\.bash$/m)
  assert.doesNotMatch(readFileSync(own, 'utf8'), /^shell-integration = /m)
  writeFileSync(join(paths.configHome, 'ghostty', 'config.ghostty'), 'command = /opt/homebrew/bin/fish\n')
  applyInit(planInit(options(), paths), linux)
  assert.doesNotMatch(readFileSync(own, 'utf8'), /^command = /m)
})

test('bash reads a layer file of its own, fish gets the ttheme command through zsh, and uninstall takes both out', () => {
  const paths: InitPaths = { ...makeFixture(), shells: ['zsh', 'bash', 'fish'], platform: 'darwin' }
  writeFileSync(join(paths.home, '.bashrc'), 'alias ll="ls -l"\n')
  const plan = planInit(options(), paths)
  assert.deepEqual(
    plan.edits.map((e) => e.file),
    [join(paths.home, '.zshrc'), join(paths.home, '.bashrc'), join(paths.home, '.bash_profile')],
  )
  applyInit(plan)
  const fish = join(paths.configHome, 'fish', 'functions', 'ttheme.fish')
  assert.match(readFileSync(join(paths.home, '.bashrc'), 'utf8'), /^ {2}\. .*\/ttheme\/ttheme\.bash"$/m)
  assert.ok(readFileSync(fish, 'utf8').startsWith(`# ${MANAGED}\nfunction ttheme`))

  const uninstall = { home: paths.home, ...homesOf({}, paths.home), zdotdir: paths.zdotdir }

  applyUninstall(planUninstall(uninstall), uninstall, { platform: 'darwin', env: {}, run: () => undefined })
  assert.equal(readFileSync(join(paths.home, '.bashrc'), 'utf8'), 'alias ll="ls -l"\n')
  assert.ok(!existsSync(join(paths.home, '.bash_profile')))
  assert.ok(!existsSync(fish))
})

test('init on a Linux machine without zsh wires bash alone', () => {
  const paths: InitPaths = { ...makeFixture(), shells: ['bash', 'fish'], bashLayer: true, platform: 'linux' }
  writeFileSync(join(paths.home, '.bashrc'), 'alias ll="ls -l"\n')
  const plan = planInit(options(), paths)
  assert.deepEqual(
    plan.edits.map((e) => e.file),
    [join(paths.home, '.bashrc')],
  )
  assert.deepEqual(plan.writes, [])
  applyInit(plan)
  assert.ok(!existsSync(join(paths.home, '.zshrc')))
})

test('an upgrade replaces the block that ran ttheme through zsh in bash', () => {
  const paths: InitPaths = { ...makeFixture(), shells: ['zsh', 'bash'], bashLayer: true, platform: 'linux' }
  const bashrc = join(paths.home, '.bashrc')
  const old = `# ttheme begin\n# ${MANAGED}\nttheme() { zsh -c 'source x && ttheme "$@"' ttheme "$@"; }\n# ttheme end\n`
  writeFileSync(bashrc, `alias ll="ls -l"\n\n${old}`)
  applyInit(planInit(options(), paths))
  const wired = readFileSync(bashrc, 'utf8')
  writeFileSync(bashrc, `alias ll="ls -l"\n\n${old}`)
  const current = installedState(paths)
  assert.ok(current)
  applyInit(planUpgrade(current, paths))
  assert.equal(readFileSync(bashrc, 'utf8'), wired)
  assert.doesNotMatch(wired, /zsh -c/)
  assert.deepEqual(planUpgrade(current, paths).edits, [])
})

test("a fish function of the user's own named ttheme is left alone", () => {
  const paths = makeFixture()
  const fish = join(paths.configHome, 'fish', 'functions', 'ttheme.fish')
  mkdirSync(join(fish, '..'), { recursive: true })
  writeFileSync(fish, 'function ttheme\n  echo mine\nend\n')
  const plan = planInit(options(), { ...paths, shells: ['zsh', 'fish'] })
  assert.deepEqual(plan.writes, [])
  assert.ok(plan.notes.some((note) => note.includes('is a function of your own')))
  applyInit(plan)
  assert.equal(readFileSync(fish, 'utf8'), 'function ttheme\n  echo mine\nend\n')
})

test('applyInit is idempotent', () => {
  const paths = makeFixture()
  const plan = planInit(options(), paths)
  applyInit(plan)
  const before = plan.edits.map((e) => readFileSync(e.file, 'utf8'))
  applyInit(planInit(options(), paths))

  for (const [i, e] of plan.edits.entries()) {
    const after = readFileSync(e.file, 'utf8')
    assert.equal(after, before[i])
    assert.equal(after.split('# ttheme begin').length, 2, `duplicated block in ${e.file}`)
  }
})

test('applyInit preserves existing zshrc content', () => {
  const paths = makeFixture()
  writeFileSync(join(paths.home, '.zshrc'), 'alias ll="ls -l"\n')
  applyInit(planInit(options(), paths))
  const zshrc = readFileSync(join(paths.home, '.zshrc'), 'utf8')
  assert.ok(zshrc.startsWith('alias ll="ls -l"\n'))
  assert.match(zshrc, /# ttheme begin/)
})

test('init writes its own alacritty block but never edits an alacritty.toml that imports already', () => {
  const paths = makeFixture()
  const config = join(paths.configHome, 'alacritty', 'alacritty.toml')
  applyInit(planInit(options({ terminals: ['alacritty'] }), paths))
  assert.match(readFileSync(config, 'utf8'), /# ttheme begin/)

  mkdirSync(join(paths.configHome, 'alacritty'), { recursive: true })
  writeFileSync(config, '[general]\nimport = ["mine.toml"]\n')
  const foreign = planInit(options({ terminals: ['alacritty'] }), paths)
  assert.ok(foreign.notes.some((n) => n.includes('already imports files under [general]')))
  applyInit(foreign)
  assert.equal(readFileSync(config, 'utf8'), '[general]\nimport = ["mine.toml"]\n')
})

test('an upgrade keeps what is installed and only replaces the layer', () => {
  const paths = makeFixture()
  applyInit(planInit(options({ palettes: ['ttheme-project@ttheme/ember', 'ttheme-project@ttheme/juno'] }), paths))
  const installedPath = join(paths.configHome, 'ttheme', 'installed.json')
  const state = { ...JSON.parse(readFileSync(installedPath, 'utf8')), startup: 'ttheme-project@ttheme/juno', off: true }
  writeFileSync(installedPath, JSON.stringify(state))
  const configPath = join(paths.configHome, 'ttheme', 'config.zsh')
  writeFileSync(
    configPath,
    readFileSync(configPath, 'utf8').replace(/^# : \$\{TTHEME_FX[^\n]*$/m, ': ${TTHEME_FX:=glitch}'),
  )
  writeFileSync(join(paths.root, 'shell', 'ttheme.zsh'), 'ttheme layer, next version')
  const settings = readFileSync(configPath, 'utf8')
  const current = installedState(paths)
  assert.ok(current)
  applyInit(planUpgrade(current, paths))
  assert.deepEqual(installedState(paths), {
    terminals: ['ghostty'],
    startup: 'ttheme-project@ttheme/juno',
    off: true,
    palettes: ['ttheme-project@ttheme/ember', 'ttheme-project@ttheme/juno'],
  })
  assert.equal(readFileSync(configPath, 'utf8'), settings)
  assert.equal(
    readFileSync(join(ttData(paths.dataHome), 'current', 'ttheme.zsh'), 'utf8'),
    'ttheme layer, next version',
  )
})

test('an upgrade lets the new layer ask again whether Ghostty names the terminal in front', () => {
  const paths = makeFixture()
  applyInit(planInit(options({ palettes: ['ttheme-project@ttheme/juno'] }), paths))
  const stateDir = ttState(paths.stateHome)
  const blind = join(stateDir, 'ghostty', '.blind')
  mkdirSync(join(stateDir, 'ghostty'), { recursive: true })
  writeFileSync(blind, '1.3.2\n')
  writeFileSync(join(stateDir, 'ghostty', 'ttys001'), '1 juno juno /dev/ttys001\n')
  const current = installedState(paths)
  assert.ok(current)
  applyInit(planUpgrade(current, paths))
  assert.equal(existsSync(blind), false)
  assert.equal(existsSync(join(stateDir, 'ghostty', 'ttys001')), true)
})

test('an upgrade drops palettes no marketplace has any more, and a default among them', () => {
  const paths = makeFixture()

  const plan = planUpgrade(
    {
      terminals: ['ghostty'],
      startup: 'ttheme-project@ttheme/gone',
      palettes: ['ttheme-project@ttheme/juno', 'ttheme-project@ttheme/gone'],
    },
    paths,
  )

  assert.deepEqual(plan.installed, { terminals: ['ghostty'], palettes: ['ttheme-project@ttheme/juno'] })
  assert.match(plan.notes[0] ?? '', /^Dropped ttheme-project@ttheme\/gone/)
})

test('an upgrade moves a local palette whose set names its upstream by the old official name, though its old name is kept', () => {
  const paths = makeFixture()
  const dust = withMarketplaces(paths)
  writeFileSync(
    join(dust, 'sets', 'starfall.toml'),
    setText([
      { slug: 'reed', text: `subject = "starfall/juno"\nupstream.palette = "ttheme/juno"\n\n${paletteText()}` },
    ]),
  )
  mkdirSync(ttData(paths.dataHome), { recursive: true })
  writeFileSync(
    join(ttData(paths.dataHome), 'kept.json'),
    JSON.stringify({ palettes: [{ ...bundleFixture().palettes[0], name: 'kai@moss/reed' }] }),
  )

  const held: Installed = {
    terminals: ['ghostty'],
    marketplaces: ['ttheme', dust],
    palettes: ['ttheme/juno', 'kai@moss/reed'],
  }

  writeFileSync(join(paths.configHome, 'ttheme', 'installed.json'), JSON.stringify(held))

  const renames = renamesFor(held, paths)
  applyInit(planUpgrade(renamedState(held, renames), paths, renames))

  assert.deepEqual(installedState(paths)?.palettes, ['ttheme-project@ttheme/juno', 'kai@moss/starfall/reed'])
  assert.match(
    readFileSync(join(dust, 'sets', 'starfall.toml'), 'utf8'),
    /upstream\.palette = "ttheme-project@ttheme\/juno"/,
  )
})

test('there is no install to upgrade before the first init', () => {
  assert.equal(installedState(makeFixture()), undefined)
})

test('setting it up again keeps the marketplaces, their auto-update, the handle and what was installed from them', () => {
  const paths = makeFixture()
  applyInit(planInit(options({ palettes: ['ttheme-project@ttheme/juno'] }), paths))
  const dust = withMarketplaces(paths)
  const installedPath = join(paths.configHome, 'ttheme', 'installed.json')
  const marketplaces = ['ttheme-project/marketplace', 'alice/pastel#v1', dust]
  const palettes = ['ttheme-project@ttheme/juno', 'alice@pastel/dusk', 'kai@moss/fern']
  writeFileSync(
    installedPath,
    JSON.stringify({
      terminals: ['ghostty'],
      author: 'kai',
      startup: 'alice@pastel/dusk',
      marketplaces,
      updates: { 'alice/pastel#v1': true },
      palettes,
    }),
  )
  const state = installedState(paths)
  assert.ok(state)
  assert.deepEqual(
    againManifest(state, paths).palettes.map((e) => e.name),
    ['ttheme-project@ttheme/ember', ...palettes],
  )
  applyInit(planAgain(state, options({ terminals: ['ghostty', 'kitty'], palettes }), paths))
  assert.deepEqual(installedState(paths), {
    terminals: ['ghostty', 'kitty'],
    author: 'kai',
    startup: 'alice@pastel/dusk',
    marketplaces,
    updates: { 'alice/pastel#v1': true },
    palettes,
  })
  assert.match(
    readFileSync(join(ttTerminals(paths.dataHome), 'ghostty.conf'), 'utf8'),
    /^theme = ttheme-alice--pastel--dusk\.dark$/m,
  )
})

test('an upgrade keeps what came from marketplaces when the caches it finds are in a shape this ttheme does not read', () => {
  const paths = makeFixture()
  applyInit(planInit(options({ palettes: ['ttheme-project@ttheme/juno'] }), paths))
  const dust = withMarketplaces(paths)
  const home = join(paths.configHome, 'ttheme')
  const data = ttData(paths.dataHome)
  const palettes = ['ttheme-project@ttheme/juno', 'alice@pastel/dusk', 'kai@moss/fern']

  const state = {
    terminals: ['ghostty' as const],
    marketplaces: ['ttheme-project/marketplace', 'alice/pastel', dust],
    palettes,
  }

  writeFileSync(join(home, 'installed.json'), JSON.stringify(state))
  sync(paths, readMarketplaces(paths), state)
  writeFileSync(join(data, 'current', 'builtin.json'), JSON.stringify({ palettes: 'another shape' }))
  writeFileSync(
    join(ttCache(paths.cacheHome), 'marketplaces', 'alice--pastel.json'),
    JSON.stringify({ ...bundleFixture(), owner: 'alice', name: 'pastel' }),
  )
  assert.throws(() => readMarketplaces(paths, false), /no version, gate or palettes/)
  const current = installedState(paths)
  assert.ok(current)
  assert.deepEqual(planUpgrade(current, paths).installed.palettes, palettes)
})

function intoOldLayout(paths: InitPaths): void {
  const old = join(paths.configHome, 'ttheme')
  const data = ttData(paths.dataHome)

  for (const dir of [ttShell(paths.dataHome), ttTerminals(paths.dataHome)]) {
    for (const name of readdirSync(dir)) {
      renameSync(join(dir, name), join(old, name))
    }

    rmSync(dir, { recursive: true })
  }

  for (const name of ['ttheme.bash', 'launch-tab.bash']) {
    rmSync(join(data, name))
  }

  for (const name of readdirSync(data)) {
    renameSync(join(data, name), join(old, name))
  }

  for (const name of readdirSync(ttCache(paths.cacheHome))) {
    renameSync(join(ttCache(paths.cacheHome), name), join(old, name))
  }
}

test('an upgrade from the one-folder layout keeps what came from marketplaces and moves every file to its folder', () => {
  const paths = makeFixture()
  applyInit(planInit(options({ palettes: ['ttheme-project@ttheme/juno'] }), paths))
  const dust = withMarketplaces(paths)
  const palettes = ['ttheme-project@ttheme/juno', 'alice@pastel/dusk', 'kai@moss/fern']

  const state: Installed = {
    terminals: ['ghostty'],
    marketplaces: ['ttheme-project/marketplace', 'alice/pastel', dust],
    palettes,
    startup: 'alice@pastel/dusk',
  }

  writeFileSync(join(paths.configHome, 'ttheme', 'installed.json'), JSON.stringify(state))
  sync(paths, readMarketplaces(paths), state)
  intoOldLayout(paths)
  const current = installedState(paths)
  assert.ok(current)
  const plan = planUpgrade(current, paths)
  assert.deepEqual(plan.installed.palettes, palettes)
  assert.equal(plan.installed.startup, 'alice@pastel/dusk')
  applyInit(plan)
  assert.deepEqual(readdirSync(join(paths.configHome, 'ttheme')).sort(), ['config.zsh', 'installed.json'])
  assert.ok(existsSync(join(ttData(paths.dataHome), 'kept.json')))
  assert.ok(existsSync(join(ttShell(paths.dataHome), 'start.zsh')))
  assert.ok(existsSync(join(ttTerminals(paths.dataHome), 'ghostty.conf')))
  assert.ok(existsSync(join(ttCache(paths.cacheHome), 'marketplaces', 'alice--pastel.json')))
})

test('setting it up again offers no built-in palette once the built-in marketplace was removed', () => {
  const paths = makeFixture()
  withMarketplaces(paths)
  const state = { terminals: ['ghostty' as const], marketplaces: ['alice/pastel'], palettes: [] }
  writeFileSync(join(paths.configHome, 'ttheme', 'installed.json'), JSON.stringify(state))
  const manifest = againManifest(state, paths)
  assert.deepEqual(
    manifest.palettes.map((e) => e.name),
    ['alice@pastel/dusk'],
  )
})

test('setting it up again carries every setting it does not ask about again', () => {
  const paths = makeFixture()

  const state: Required<Installed> = {
    terminals: ['ghostty', 'windows-terminal'],
    author: 'kai',
    startup: 'ttheme-project@ttheme/juno',
    off: true,
    itermBase: 'A1B2C3',
    konsoleBase: 'Mine.profile',
    terminalBase: 'Clear Dark',
    wtHome: '/mnt/c/Users/kai/AppData/Local',
    wtProfile: '{61c54bbd-c2c6-5271-96e7-009a87ff44bf}',
    marketplaces: ['ttheme-project/marketplace', 'alice/pastel#v1'],
    updates: { 'alice/pastel#v1': true },
    colorsMoved: true,
    skills: ['agents', 'claude'],
    runner: 'bunx',
    answered: ['terminals', 'mode'],
    palettes: ['ttheme-project@ttheme/juno'],
  }

  const { installed } = planAgain(
    state,
    options({ terminals: ['kitty'], palettes: ['ttheme-project@ttheme/ember'] }),
    paths,
  )

  const asked: (keyof Installed)[] = [
    'terminals',
    'palettes',
    'off',
    'startup',
    'skills',
    'answered',
    'wtHome',
    'wtProfile',
  ]

  for (const key of Object.keys(state) as (keyof Installed)[]) {
    if (!asked.includes(key)) {
      assert.deepEqual(installed[key], state[key], key)
    }
  }

  assert.deepEqual(installed.terminals, ['kitty'])
  assert.equal(installed.startup, undefined)
  assert.equal(installed.wtHome, undefined)
})

test('init places the agent skill it is asked for, records it, writes it again on an update, and uninstall takes it out', () => {
  const paths = makeFixture()
  const skill = join(paths.home, '.agents', 'skills', 'ttheme-palette', 'SKILL.md')
  const linked = join(paths.home, '.claude', 'skills', 'ttheme-palette')

  applyInit(planInit(options({ skills: ['claude', 'agents'] }), paths))
  assert.deepEqual(installedState(paths)?.skills, ['agents', 'claude'])
  assert.ok(existsSync(skill))
  assert.ok(lstatSync(linked).isSymbolicLink())

  rmSync(skill)
  applyInit(planUpgrade(installedState(paths) as Installed, paths))
  assert.ok(existsSync(skill))

  const uninstall = { home: paths.home, ...homesOf({}, paths.home), zdotdir: paths.zdotdir }

  applyUninstall(planUninstall(uninstall), uninstall, { platform: 'darwin', env: {}, run: () => undefined })
  assert.ok(!existsSync(dirname(skill)))
  assert.throws(() => lstatSync(linked))
})

test('setting ttheme up again with fewer terminals and skills takes it out of the ones left off, and keeps the rest wired', () => {
  const paths = makeFixture()
  const kitty = join(paths.configHome, 'kitty', 'kitty.conf')
  const themes = join(paths.configHome, 'kitty', 'themes')
  const skill = join(paths.home, '.agents', 'skills', 'ttheme-palette')
  mkdirSync(dirname(kitty), { recursive: true })
  writeFileSync(kitty, 'font_size 13\n')
  mkdirSync(themes)
  writeFileSync(join(themes, 'Mine.conf'), 'background #000000\n')

  applyInit(
    planInit(
      options({ terminals: ['ghostty', 'kitty'], palettes: ['ttheme-project@ttheme/ember'], skills: ['agents'] }),
      paths,
    ),
  )
  assert.match(readFileSync(kitty, 'utf8'), /^# ttheme begin$/m)
  assert.ok(readdirSync(themes).some((file) => file.startsWith('ttheme-')))
  assert.ok(existsSync(skill))

  const state = installedState(paths)
  assert.ok(state)
  applyInit(planAgain(state, options({ terminals: ['ghostty'], palettes: ['ttheme-project@ttheme/ember'] }), paths))
  assert.equal(readFileSync(kitty, 'utf8'), 'font_size 13\n')
  assert.ok(!existsSync(`${kitty}.ttheme.bak`))
  assert.deepEqual(readdirSync(themes), ['Mine.conf'])
  assert.ok(!existsSync(skill))
  assert.deepEqual(installedState(paths), {
    terminals: ['ghostty'],
    startup: 'ttheme-project@ttheme/ember',
    palettes: ['ttheme-project@ttheme/ember'],
  })
  assert.match(readFileSync(join(paths.configHome, 'ghostty', 'config'), 'utf8'), /^# ttheme begin$/m)
  assert.ok(existsSync(join(paths.configHome, 'ghostty', 'themes', 'ttheme-ttheme-project--ttheme--ember.dark')))
})

test('init under Bun finds the Node.js the tab layer runs past the node bunx puts first on PATH, and none where Bun is alone', () => {
  const host = (found: string, answers: Record<string, string>): Host => ({
    platform: 'linux',
    env: {},
    run: (command) => (command === 'sh' ? found : Object.hasOwn(answers, command) ? answers[command] : undefined),
  })

  const bun = { node: '24.3.0', bun: '1.3.0' }

  const both = host('/tmp/bun-node/node\n/opt/node/bin/node', {
    '/tmp/bun-node/node': '',
    '/opt/node/bin/node': '22.12.0',
  })

  assert.equal(layerNode(both, bun), '22.12.0')
  assert.equal(layerNode(host('/tmp/bun-node/node', { '/tmp/bun-node/node': '' }), bun), undefined)
  assert.equal(layerNode(host('', {}), { node: '22.12.0' }), '22.12.0')
})
