import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import pkg from '../../../package.json' with { type: 'json' }
import type { Manifest } from '../../core/manifest.ts'
import type { Setting } from '../../core/mode.ts'
import type { Runner } from '../../core/runner.ts'
import type { Shell } from '../../core/shell.ts'
import { WIRED, type Wired } from '../../core/terminals.ts'
import { VERSION } from '../../core/version.ts'
import * as msg from '../../messages/install.ts'
import { SHOT_FONTS, SHOT_WASM } from '../../pictures/shot.ts'
import type { AgentHomes, SkillTarget } from '../../store/agent-skills.ts'
import { available, type Bundled, readMarketplaces, readPackaged } from '../../store/available.ts'
import { compileZsh } from '../../store/edits.ts'
import type { Host } from '../../store/host.ts'
import { type Installed, type Question, readInstalled, startupPalette } from '../../store/installed.ts'
import { heldAt, heldHomes } from '../../store/layout.ts'
import { type Homes, ttData, ttState } from '../../store/paths.ts'
import { activePreset, configPath, DEFAULT_PRESET } from '../../store/presets.ts'
import { renamedState, type Renames, renamesWith, rewriter } from '../../store/rename.ts'
import { fromTilde, marketplacesOf } from '../../store/sources.ts'
import { placeVersion, pointCurrent, pruneVersions } from '../../store/versions.ts'
import {
  bashBlock,
  BLOCK_BEGIN,
  configFile,
  presetTemplate,
  upsertBlock,
  withSetting,
  zshrcBlock,
} from '../../store/wiring.ts'
import { tilde } from '../../terminals/common.ts'
import { WIRINGS, wirings } from '../../terminals/index.ts'
import { bashCandidates, bashFiles, fishFunction, fishText, ownsFish } from '../../terminals/shells.ts'
import type { Setup } from '../../terminals/types.ts'
import { wiringNotes } from '../sync.ts'

export interface InitOptions {
  terminals: Wired[]
  palettes: string[]
  off?: boolean
  mode?: Setting
  skills?: SkillTarget[]
  answered?: Question[]
}

export interface InitPaths extends Setup {
  root: string
  zdotdir: string
  shells?: Shell[]
  bashLayer?: boolean
  platform?: NodeJS.Platform
  claudeHome?: string
  runner?: Runner
}

export interface InitPlan {
  home: string
  homes: Homes
  root: string
  agents: AgentHomes
  code: { from: string; to: string }[]
  copies: { from: string; to: string; executable?: boolean }[]
  edits: { file: string; block: string; about: string }[]
  writes: { file: string; content: string; about: string }[]
  settings: { file: string; content: string }
  forget: string[]
  bundled: Bundled
  installed: Installed
  notes: string[]
  renames?: Renames
}

function copyDir(from: string, to: string): InitPlan['code'] {
  return readdirSync(from).map((f) => ({ from: join(from, f), to: join(to, f) }))
}

const FLAT = ['ttheme.js.map', 'package.json', 'preview.zsh', 'preview.zsh.zwc', 'adapters', 'builtin.json']

export function manifestOf({ builtin, commons }: Bundled): Manifest {
  return { ...builtin, works: commons.works }
}

export function planInit(opts: InitOptions, paths: InitPaths): InitPlan {
  const data = ttData(paths.dataHome)

  const code: InitPlan['code'] = [
    { from: join(paths.root, 'bin', 'ttheme.js'), to: 'ttheme.js' },
    { from: join(paths.root, 'bin', 'ttheme.js.map'), to: 'ttheme.js.map' },
    { from: join(paths.root, 'bin', 'package.json'), to: 'package.json' },
    { from: join(paths.root, 'dist', 'builtin.json'), to: 'builtin.json' },
    ...[SHOT_WASM, ...SHOT_FONTS].map((file) => ({ from: join(paths.root, 'bin', file), to: file })),
    { from: join(paths.root, 'shell', 'ttheme.zsh'), to: 'ttheme.zsh' },
    { from: join(paths.root, 'shell', 'ttheme.bash'), to: 'ttheme.bash' },
    { from: join(paths.root, 'shell', 'preview.zsh'), to: 'preview.zsh' },
    { from: join(paths.root, 'shell', 'preview.bash'), to: 'preview.bash' },
    ...copyDir(join(paths.root, 'shell', 'layer'), 'layer'),
    ...copyDir(join(paths.root, 'shell', 'preview'), 'preview'),
    ...copyDir(join(paths.root, 'shell', 'adapters'), 'adapters'),
  ]

  const copies: InitPlan['copies'] = [
    { from: join(paths.root, 'shell', 'entry.zsh'), to: join(data, 'ttheme.zsh') },
    { from: join(paths.root, 'shell', 'entry.bash'), to: join(data, 'ttheme.bash') },
    { from: join(paths.root, 'shell', 'entry.js'), to: join(data, 'ttheme.js'), executable: true },
    { from: join(paths.root, 'shell', 'launch-tab.zsh'), to: join(data, 'launch-tab.zsh'), executable: true },
    { from: join(paths.root, 'shell', 'launch-tab.bash'), to: join(data, 'launch-tab.bash'), executable: true },
  ]

  const shells = paths.shells ?? ['zsh']
  const zsh = shells.includes('zsh')
  const through = shells.filter((shell) => shell === 'fish' || (shell === 'bash' && !paths.bashLayer))

  const edits: InitPlan['edits'] = [
    ...(zsh
      ? [{ file: join(paths.zdotdir, '.zshrc'), block: zshrcBlock(), about: msg.aboutSource('ttheme.zsh') }]
      : []),
    ...(shells.includes('bash')
      ? bashFiles(paths.home, paths.platform ?? process.platform).map((file) => ({
          file,
          block: bashBlock(),
          about: msg.aboutSource('ttheme.bash'),
        }))
      : []),
  ]

  const fish = fishFunction(paths.configHome)
  const ours = !existsSync(fish) || ownsFish(readFileSync(fish, 'utf8'))

  const preset = activePreset(paths)
  const own = preset === DEFAULT_PRESET ? undefined : configPath(paths, preset)

  const writes: InitPlan['writes'] = [
    ...(shells.includes('fish') && zsh && ours ? [{ file: fish, content: fishText(), about: msg.aboutCommand() }] : []),
    ...(own && opts.mode !== undefined
      ? [
          {
            file: own,
            content: withSetting(
              existsSync(own) ? readFileSync(own, 'utf8') : presetTemplate(),
              'TTHEME_MODE',
              opts.mode,
            ),
            about: msg.aboutPresetMode(preset),
          },
        ]
      : []),
  ]

  const config = configPath(paths, DEFAULT_PRESET)
  const seeded = configFile(existsSync(config) ? readFileSync(config, 'utf8') : '')

  const settings = {
    file: config,
    content: opts.mode === undefined || own ? seeded : withSetting(seeded, 'TTHEME_MODE', opts.mode),
  }

  const installed: Installed = {
    terminals: opts.terminals,
    palettes: opts.palettes,
    ...Object.fromEntries(
      wirings(opts.terminals).flatMap((wiring) =>
        Object.entries(wiring.installs?.(paths) ?? {}).filter(([, value]) => value !== undefined),
      ),
    ),
    ...(opts.off ? { off: true as const } : {}),
    ...(opts.skills && opts.skills.length > 0 ? { skills: opts.skills } : {}),
    ...(paths.runner ? { runner: paths.runner } : {}),
    ...(opts.answered && opts.answered.length > 0 ? { answered: opts.answered } : {}),
  }

  const notes = [
    ...wiringNotes(paths, installed, paths.home),
    ...(shells.includes('fish') && !ours ? [msg.fishOwn(tilde(fish, paths.home))] : []),
    ...(shells.includes('fish') && !zsh ? [msg.fishWithoutZsh()] : []),
    ...(zsh && through.length > 0 ? [msg.otherShells(through)] : []),
  ]

  const forget = [join(ttState(paths.stateHome), 'ghostty', '.blind')]
  const also = staleEdits(paths).filter((edit) => !edits.some((e) => e.file === edit.file))
  const rewrites = staleWrites(paths).filter((write) => !writes.some((w) => w.file === write.file))

  return {
    home: paths.home,
    homes: {
      configHome: paths.configHome,
      dataHome: paths.dataHome,
      stateHome: paths.stateHome,
      cacheHome: paths.cacheHome,
    },
    root: paths.root,
    agents: { home: paths.home, claude: paths.claudeHome ?? join(paths.home, '.claude') },
    code,
    copies,
    edits: [...edits, ...also],
    writes: [...writes, ...rewrites],
    settings,
    forget,
    bundled: readPackaged(paths.root, paths.cacheHome),
    installed,
    notes,
  }
}

export function installedState(homes: Homes): Installed | undefined {
  try {
    return readInstalled(homes)
  } catch {
    return undefined
  }
}

function currentView(homes: Homes, bundled: Bundled, sources: string[], renames?: Renames): Manifest {
  try {
    return available(homes, readMarketplaces(homes, false, bundled, sources), false, renames && rewriter(renames))
  } catch {
    return { ...manifestOf(bundled), palettes: [] }
  }
}

export function sourcesOf(state: Installed, home: string): string[] {
  return marketplacesOf(state.marketplaces).map((source) => fromTilde(source, home))
}

export function renamesFor(state: Installed, paths: InitPaths): Renames {
  const homes = heldHomes(paths)
  const sources = sourcesOf(renamedState(state, new Map()), paths.home)

  try {
    return renamesWith(
      readMarketplaces(homes, false, readPackaged(paths.root, paths.cacheHome), sources).palettes,
      homes.configHome,
    )
  } catch {
    return new Map()
  }
}

export function againManifest(state: Installed, paths: InitPaths, renames?: Renames): Manifest {
  const bundled = readPackaged(paths.root, paths.cacheHome)
  const current = currentView(heldHomes(paths), bundled, sourcesOf(state, paths.home), renames)

  return { ...manifestOf(bundled), works: current.works, palettes: current.palettes }
}

export function keptStartup(state: Installed, palettes: string[]): string | undefined {
  const was = startupPalette(state)

  return was && palettes.includes(was) ? was : undefined
}

export function planAgain(state: Installed, opts: InitOptions, paths: InitPaths): InitPlan {
  const plan = planInit(opts, paths)
  const startup = keptStartup(state, opts.palettes)

  const asked = new Set<string>([
    'terminals',
    'palettes',
    'off',
    'startup',
    'skills',
    'answered',
    ...WIRED.flatMap((id) => Object.keys(WIRINGS[id].installs?.(paths) ?? {})),
  ])

  const kept = Object.fromEntries(Object.entries(state).filter(([key]) => !asked.has(key)))

  return {
    ...plan,
    installed: { ...kept, ...plan.installed, ...(startup ? { startup } : {}) },
  }
}

export function planUpgrade(state: Installed, paths: InitPaths, renames?: Renames): InitPlan {
  const plan = planInit({ terminals: state.terminals, palettes: state.palettes, off: state.off }, paths)

  const known = new Set(
    currentView(heldHomes(paths), plan.bundled, sourcesOf(state, paths.home), renames).palettes.map((e) => e.name),
  )

  const palettes = state.palettes.filter((n) => known.has(n))
  const gone = state.palettes.filter((n) => !known.has(n))
  const { startup, ...rest } = state

  const installed: Installed = {
    ...rest,
    palettes,
    ...(startup && palettes.includes(startup) ? { startup } : {}),
    ...(paths.runner ? { runner: paths.runner } : {}),
  }

  const notes = gone.length > 0 ? [msg.droppedPalettes(gone), ...plan.notes] : plan.notes

  const settings = {
    file: plan.settings.file,
    content: existsSync(plan.settings.file) ? readFileSync(plan.settings.file, 'utf8') : plan.settings.content,
  }

  return {
    ...plan,
    edits: staleEdits(paths),
    writes: staleWrites(paths),
    settings,
    installed,
    notes,
    ...(renames ? { renames } : {}),
  }
}

function stale(file: string, block: string): boolean {
  const content = existsSync(file) ? readFileSync(file, 'utf8') : ''

  return content.includes(BLOCK_BEGIN) && upsertBlock(content, block) !== content
}

function staleEdits(paths: InitPaths): InitPlan['edits'] {
  return [
    ...[join(paths.zdotdir, '.zshrc')].flatMap((file) =>
      stale(file, zshrcBlock()) ? [{ file, block: zshrcBlock(), about: msg.aboutSource('ttheme.zsh') }] : [],
    ),
    ...bashCandidates(paths.home).flatMap((file) =>
      stale(file, bashBlock()) ? [{ file, block: bashBlock(), about: msg.aboutSource('ttheme.bash') }] : [],
    ),
  ]
}

function staleWrites(paths: InitPaths): InitPlan['writes'] {
  const fish = fishFunction(paths.configHome)
  const content = existsSync(fish) ? readFileSync(fish, 'utf8') : ''

  return ownsFish(content) && content !== fishText()
    ? [{ file: fish, content: fishText(), about: msg.aboutCommand() }]
    : []
}

export function placeCode(plan: InitPlan, homes: Homes, host: Host): void {
  placeVersion(homes.dataHome, pkg.version, (dir) => {
    for (const c of plan.code) {
      mkdirSync(dirname(join(dir, c.to)), { recursive: true })
      copyFileSync(c.from, join(dir, c.to))
    }

    compileZsh(
      plan.code.flatMap((c) => (c.to.endsWith('.zsh') ? [join(dir, c.to)] : [])),
      host,
    )
  })

  const was = pointCurrent(homes.dataHome, pkg.version)
  pruneVersions(homes.dataHome, [pkg.version, was])

  for (const name of FLAT) {
    rmSync(join(homes.configHome, 'ttheme', name), { recursive: true, force: true })
  }
}

export function installedVersion(homes: Homes): string | undefined {
  try {
    const cli = heldAt(homes, 'ttheme.js')

    if (!cli) {
      return undefined
    }

    const out = execFileSync(process.execPath, [cli, '--version'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      env: { ...process.env, TTHEME_AUTO_UPDATE: 'off' },
    })

    return VERSION.test(out.trim()) ? out.trim() : undefined
  } catch {
    return undefined
  }
}
