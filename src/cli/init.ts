import { execFileSync, spawnSync } from 'node:child_process'
import { chmodSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import pkg from '../../package.json' with { type: 'json' }
import { Cancelled } from '../core/cancelled.ts'
import { aboutOf, worldOrder } from '../core/commons.ts'
import { inMode, type Manifest } from '../core/manifest.ts'
import type { Mode, Setting } from '../core/mode.ts'
import { type Runner, runnerOf } from '../core/runner.ts'
import type { Shell } from '../core/shell.ts'
import { detectTerminal, type Terminal, terminalName, traitsOf, WIRED, type Wired } from '../core/terminals.ts'
import { BUILTIN, isBuiltin, publisherOf } from '../core/theme.ts'
import { backgroundsDir, coloringOf, decodable, readStore } from '../pictures/backdrop.ts'
import { ROOT } from '../root.ts'
import {
  type AgentHomes,
  agentHomes,
  detectedSkill,
  heldElsewhere,
  offeredSkills,
  placedSkills,
  placeSkill,
  SKILL,
  SKILL_LABELS,
  type SkillTarget,
  skillPath,
} from '../store/agent-skills.ts'
import { readAppearance, systemAppearance } from '../store/appearance.ts'
import {
  available,
  type Bundled,
  readCommons,
  readMarketplaces,
  readPackaged,
  refreshCommons,
  writeCommons,
} from '../store/available.ts'
import { compileZsh, editUserFile, writeAtomic } from '../store/edits.ts'
import { type Host, systemHost } from '../store/host.ts'
import { type Installed, readInstalled, startupPalette, worn, writeInstalled } from '../store/installed.ts'
import { heldAt, heldHomes, moveLayout } from '../store/layout.ts'
import { type DataHome, type Homes, homesOf, ttData, ttState } from '../store/paths.ts'
import { marketplacesOf } from '../store/sources.ts'
import { placeVersion, pointCurrent, pruneVersions, versionsDir } from '../store/versions.ts'
import {
  BLOCK_BEGIN,
  CONFIG_SETTINGS,
  coloringFor,
  configFile,
  modeFor,
  modeSetting,
  upsertBlock,
  withSetting,
  zshrcBlock,
} from '../store/wiring.ts'
import { tilde } from '../terminals/common.ts'
import { WIRINGS, wirings } from '../terminals/index.ts'
import { liveOf } from '../terminals/live.ts'
import { colorless } from '../terminals/osc.ts'
import {
  bashBlock,
  bashCandidates,
  bashFiles,
  fishFunction,
  fishText,
  hasZsh,
  invokingShell,
  ownsFish,
  shellNamed,
  shellsOf,
  zdotdirOf,
} from '../terminals/shells.ts'
import { sendColors, settingsFor, startsAuto, tabsOnlyName } from '../terminals/terminal.ts'
import type { Pointed, Setup } from '../terminals/types.ts'
import { warpChannelOf, warpSettings } from '../terminals/warp.ts'
import { windowsAppData } from '../terminals/windows-terminal.ts'
import { cap } from '../tui/keycaps.ts'
import { logoOf } from '../tui/parts.ts'
import { painter } from '../tui/style.ts'
import { interactive } from '../tui/terminal.ts'
import * as p from './ask.ts'
import { build } from './build.ts'
import { pickPalettes } from './installs.ts'
import { redrawPictures } from './redraw.ts'
import { AUTO_TIMEOUT } from './refresh.ts'
import { launch, noteUpdate } from './release.ts'
import { commit, planUnwire, wiringNext, wiringNotes, wiringPlan } from './sync.ts'

export interface InitOptions {
  terminals: Wired[]
  palettes: string[]
  off?: boolean
  mode?: Setting
  skills?: SkillTarget[]
}

export interface InitPaths extends Setup {
  root: string
  zdotdir: string
  shells?: Shell[]
  platform?: NodeJS.Platform
  claudeHome?: string
  runner?: Runner
}

interface InitPlan {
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
}

function copyDir(from: string, to: string): InitPlan['code'] {
  return readdirSync(from).map((f) => ({ from: join(from, f), to: join(to, f) }))
}

const FLAT = ['ttheme.js.map', 'package.json', 'preview.zsh', 'preview.zsh.zwc', 'adapters', 'builtin.json']

function manifestOf({ builtin, commons }: Bundled): Manifest {
  return { ...builtin, works: commons.works }
}

export function planInit(opts: InitOptions, paths: InitPaths): InitPlan {
  const data = ttData(paths.dataHome)

  const code: InitPlan['code'] = [
    { from: join(paths.root, 'bin', 'ttheme.js'), to: 'ttheme.js' },
    { from: join(paths.root, 'bin', 'ttheme.js.map'), to: 'ttheme.js.map' },
    { from: join(paths.root, 'bin', 'package.json'), to: 'package.json' },
    { from: join(paths.root, 'dist', 'builtin.json'), to: 'builtin.json' },
    { from: join(paths.root, 'shell', 'ttheme.zsh'), to: 'ttheme.zsh' },
    { from: join(paths.root, 'shell', 'preview.zsh'), to: 'preview.zsh' },
    ...copyDir(join(paths.root, 'shell', 'adapters'), 'adapters'),
  ]

  const copies: InitPlan['copies'] = [
    { from: join(paths.root, 'shell', 'entry.zsh'), to: join(data, 'ttheme.zsh') },
    { from: join(paths.root, 'shell', 'entry.js'), to: join(data, 'ttheme.js'), executable: true },
    { from: join(paths.root, 'shell', 'launch-tab.zsh'), to: join(data, 'launch-tab.zsh'), executable: true },
  ]

  const shells = paths.shells ?? ['zsh']

  const edits: InitPlan['edits'] = [
    { file: join(paths.zdotdir, '.zshrc'), block: zshrcBlock(), about: 'source ttheme.zsh' },
    ...(shells.includes('bash')
      ? bashFiles(paths.home, paths.platform ?? process.platform).map((file) => ({
          file,
          block: bashBlock(),
          about: 'the ttheme command, run through zsh',
        }))
      : []),
  ]

  const fish = fishFunction(paths.configHome)
  const ours = !existsSync(fish) || ownsFish(readFileSync(fish, 'utf8'))

  const writes: InitPlan['writes'] =
    shells.includes('fish') && ours
      ? [{ file: fish, content: fishText(), about: 'the ttheme command, run through zsh' }]
      : []

  const configPath = join(paths.configHome, 'ttheme', 'config.zsh')
  const seeded = configFile(existsSync(configPath) ? readFileSync(configPath, 'utf8') : '')

  const settings = {
    file: configPath,
    content: opts.mode === undefined ? seeded : withSetting(seeded, 'TTHEME_MODE', opts.mode),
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
  }

  const notes = [
    ...wiringNotes(paths, installed, paths.home),
    ...(shells.includes('fish') && !ours
      ? [`${tilde(fish, paths.home)} is a function of your own — ttheme left it, so fish has no ttheme command`]
      : []),
    ...(shells.some((shell) => shell !== 'zsh')
      ? [
          `${shells.filter((shell) => shell !== 'zsh').join(' and ')} run ttheme through zsh — a pin taking effect on cd, the picture following the tab in front and the palette coming back after a program resets the colors stay with zsh tabs`,
        ]
      : []),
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

function currentView(homes: Homes, bundled: Bundled): Manifest {
  try {
    return available(homes, readMarketplaces(homes, false, bundled), false)
  } catch {
    return { ...manifestOf(bundled), palettes: [] }
  }
}

export function againManifest(state: Installed, paths: InitPaths): Manifest {
  const bundled = readPackaged(paths.root, paths.cacheHome)
  const builtin = marketplacesOf(state.marketplaces).includes(BUILTIN) ? bundled.builtin.palettes : []
  const names = new Set(builtin.map((e) => e.name))
  const current = currentView(heldHomes(paths), bundled)

  const others = current.palettes.filter(
    (e) => !names.has(e.name) && (!isBuiltin(e.name) || state.palettes.includes(e.name)),
  )

  return { ...manifestOf(bundled), works: current.works, palettes: [...builtin, ...others] }
}

function keptStartup(state: Installed, palettes: string[]): string | undefined {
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
    ...WIRED.flatMap((id) => Object.keys(WIRINGS[id].installs?.(paths) ?? {})),
  ])

  const kept = Object.fromEntries(Object.entries(state).filter(([key]) => !asked.has(key)))

  return {
    ...plan,
    installed: { ...kept, ...plan.installed, ...(startup ? { startup } : {}) },
  }
}

export function planUpgrade(state: Installed, paths: InitPaths): InitPlan {
  const plan = planInit({ terminals: state.terminals, palettes: state.palettes, off: state.off }, paths)

  const known = new Set(
    [...plan.bundled.builtin.palettes, ...currentView(heldHomes(paths), plan.bundled).palettes].map((e) => e.name),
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

  const notes =
    gone.length > 0 ? [`Dropped ${gone.join(', ')} — no longer in any marketplace`, ...plan.notes] : plan.notes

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
  }
}

function stale(file: string, block: string): boolean {
  const content = existsSync(file) ? readFileSync(file, 'utf8') : ''

  return content.includes(BLOCK_BEGIN) && upsertBlock(content, block) !== content
}

function staleEdits(paths: InitPaths): InitPlan['edits'] {
  return [
    ...[join(paths.zdotdir, '.zshrc')].flatMap((file) =>
      stale(file, zshrcBlock()) ? [{ file, block: zshrcBlock(), about: 'source ttheme.zsh' }] : [],
    ),
    ...bashCandidates(paths.home).flatMap((file) =>
      stale(file, bashBlock()) ? [{ file, block: bashBlock(), about: 'the ttheme command, run through zsh' }] : [],
    ),
  ]
}

function staleWrites(paths: InitPaths): InitPlan['writes'] {
  const fish = fishFunction(paths.configHome)
  const content = existsSync(fish) ? readFileSync(fish, 'utf8') : ''

  return ownsFish(content) && content !== fishText()
    ? [{ file: fish, content: fishText(), about: 'the ttheme command, run through zsh' }]
    : []
}

function summary(state: Installed): string {
  const startup = worn(state)

  return [
    state.terminals.length > 0
      ? wirings(state.terminals)
          .map((wiring) => terminalName(wiring.id))
          .join(', ')
      : 'no terminal wired',
    `${state.palettes.length} palettes`,
    startup ? `default ${startup}` : 'no default — ttheme is off',
  ].join('  ')
}

function placeCode(plan: InitPlan, homes: Homes, host: Host): void {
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

function installedVersion(homes: Homes): string | undefined {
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

    return /^\d+\.\d+\.\d+$/.test(out.trim()) ? out.trim() : undefined
  } catch {
    return undefined
  }
}

export function applyInit(plan: InitPlan, host: Host = systemHost()): Map<Wired, Pointed> {
  const { homes } = plan
  const was = installedVersion(homes)
  const moved = moveLayout(homes)
  placeCode(plan, homes, host)

  if (was && was !== pkg.version) {
    noteUpdate(was)
  }

  for (const c of plan.copies) {
    mkdirSync(dirname(c.to), { recursive: true })
    rmSync(c.to, { force: true })
    rmSync(`${c.to}.zwc`, { force: true })
    copyFileSync(c.from, c.to)

    if (c.executable) {
      chmodSync(c.to, 0o755)
    }
  }

  compileZsh(
    plan.copies.flatMap((c) => (c.to.endsWith('.zsh') && !c.executable ? [c.to] : [])),
    host,
  )

  if (!existsSync(plan.settings.file) || readFileSync(plan.settings.file, 'utf8') !== plan.settings.content) {
    writeAtomic(plan.settings.file, plan.settings.content)
  }

  for (const f of plan.forget) {
    rmSync(f, { force: true })
  }

  const kept = installedState(homes)

  const carried = Object.fromEntries(
    wirings(plan.installed.terminals).flatMap((wiring) => {
      const key = wiring.defaults?.key
      const base = key ? kept?.[key] : undefined

      return key && base ? [[key, base]] : []
    }),
  )

  const { skills: asked = [], ...wanted } = plan.installed

  for (const path of placedSkills(
    (kept?.skills ?? []).filter((target) => !asked.includes(target)),
    plan.agents,
  )) {
    rmSync(path, { recursive: true, force: true })
  }

  const { placed, failed } = placeSkill(plan.root, asked, plan.agents)

  plan.notes.push(
    ...failed.map(
      (where) =>
        `Could not write the ${SKILL} skill to ${where} — run \`${launch(plan.installed.runner ?? 'npx', 'init')}\` in your own terminal to add it`,
    ),
  )

  writeCommons(homes.cacheHome, plan.bundled.commons)

  const pointed = commit(
    homes,
    readMarketplaces(homes),
    kept,
    { ...wanted, ...carried, ...(placed.length > 0 ? { skills: placed } : {}) },
    true,
    host,
    plan.home,
  )

  for (const e of plan.edits) {
    mkdirSync(dirname(e.file), { recursive: true })
    const current = existsSync(e.file) ? readFileSync(e.file, 'utf8') : ''
    editUserFile(e.file, upsertBlock(current, e.block))
  }

  for (const w of plan.writes) {
    writeAtomic(w.file, w.content)
  }

  if (moved.length > 0 && plan.installed.terminals.includes('ghostty')) {
    host.run('zsh', ['-fc', 'source "$1" && __tt_reload_ghostty', 'zsh', join(ttData(homes.dataHome), 'ttheme.zsh')])
  }

  return pointed
}

function unwiringPlan(
  homes: Homes,
  existing: Installed | undefined,
  terminals: readonly Wired[],
  home: string,
): string[] {
  const dropped = (existing?.terminals ?? []).filter((id) => !terminals.includes(id))

  return wirings(dropped).flatMap((wiring) => {
    const { edits, removals } = planUnwire(homes, [wiring.id], existing, home)

    return [
      ...edits.map(
        (edit) => `Take ttheme out of ${tilde(edit.file, home)} — ${terminalName(wiring.id)} is no longer wired`,
      ),
      ...(removals.length > 0
        ? [
            `Delete ${removals.length} ${removals.length === 1 ? 'file' : 'files'} ttheme wrote for ${terminalName(wiring.id)}`,
          ]
        : []),
    ]
  })
}

function accepted<T>(value: T | typeof p.CANCEL_SYMBOL): T {
  if (p.isCancel(value)) {
    p.cancel('Nothing changed')
    throw new Cancelled()
  }

  return value
}

function offered(paths: InitPaths, host: Host): Wired[] {
  return WIRED.filter((id) => WIRINGS[id].offered(paths, host))
}

async function askTerminals(detected: Terminal, preselected: Wired[], paths: InitPaths, host: Host): Promise<Wired[]> {
  const own = tabsOnlyName(detected)

  return accepted(
    await p.multiselect({
      message: own
        ? `Wire which terminals?\n${own} keeps its theme in its own settings, so its tabs change without wiring it`
        : 'Wire which terminals?',
      options: offered(paths, host).map((t) => ({
        value: t,
        label: terminalName(t),
        hint: t === detected ? 'detected' : undefined,
      })),
      initialValues: preselected,
      required: own === undefined,
    }),
  )
}

async function askSkills(agents: AgentHomes, ours: readonly SkillTarget[]): Promise<SkillTarget[]> {
  const offered = offeredSkills(agents).filter((target) => !heldElsewhere(target, agents, ours))
  const detected = detectedSkill(process.env)

  if (offered.length === 0) {
    return []
  }

  return accepted(
    await p.multiselect<SkillTarget>({
      message: `Add the ${SKILL} skill for your coding agents?\nAsk one to make a palette for a character and it measures the colors on the character's art`,
      options: offered.map((target) => ({
        value: target,
        label: SKILL_LABELS[target],
        hint: tilde(skillPath(target, agents), agents.home),
      })),
      initialValues: offered.filter((target) => (ours.length > 0 ? ours.includes(target) : target === detected)),
      required: false,
    }),
  )
}

export function startingMode(
  offered: readonly Setting[],
  was: Setting,
  again: boolean,
  leans = true,
): Setting | undefined {
  if (again && offered.includes(was)) {
    return was
  }

  const fresh = CONFIG_SETTINGS.TTHEME_MODE.fresh

  return offered.includes(fresh) && leans ? fresh : offered.includes(was) ? was : undefined
}

async function askMode(terminals: readonly Wired[], initialValue: Setting, host: Host): Promise<Setting> {
  const offered = settingsFor(terminals, host)

  const hints: Record<Setting, string> = {
    auto: "the system's, followed as it changes",
    light: 'dark text on a light background',
    dark: 'light text on a dark background',
  }

  const modes = offered.includes('auto') ? 'auto, light or dark' : 'light or dark'
  const picks = offered.map((setting) => `\`ttheme ${setting}\``)

  return accepted(
    await p.select<Setting>({
      message: `Show the palettes in ${modes} mode?\nEvery palette comes in both — ${picks.join(', ')} or ${cap('alt+c')} in \`ttheme\` switches it later`,
      options: offered.map((value) => ({ value, label: value, hint: hints[value] })),
      initialValue,
    }),
  )
}

function verify(plan: InitPlan): void {
  const placed = join(versionsDir(plan.homes.dataHome), pkg.version)

  const missing = [
    ...plan.code.filter((c) => !existsSync(join(placed, c.to))).map((c) => join(placed, c.to)),
    ...plan.copies.filter((c) => !existsSync(c.to)).map((c) => c.to),
    ...(existsSync(plan.settings.file) ? [] : [plan.settings.file]),
    ...plan.edits.filter((e) => !readFileSync(e.file, 'utf8').includes('# ttheme begin')).map((e) => e.file),
    ...plan.writes.filter((w) => !existsSync(w.file)).map((w) => w.file),
  ]

  if (missing.length > 0) {
    throw new Error(`init left gaps:\n${missing.join('\n')}`)
  }
}

function shelvesOf(manifest: Manifest, names: readonly string[]): string[] {
  const picked = worldOrder(
    manifest.palettes.filter((e) => names.includes(e.name)),
    manifest.works,
  )

  return [...new Set(picked.map((e) => aboutOf(manifest.works, e.subject)?.work.name ?? publisherOf(e.name)))]
}

function paintStartup(manifest: Manifest, installed: Installed, homes: Homes): boolean {
  const startup = manifest.palettes.find((e) => e.name === worn(installed))
  const tty = process.stdout.isTTY === true
  const wear = startup && liveOf(process.env, tty, homes)?.wear(startup, installed.terminals)

  if (wear === undefined) {
    return false
  }

  sendColors(wear)

  return true
}

function startupLines(installed: Installed, painted: boolean): string[] {
  const startup = worn(installed)

  if (!startup) {
    return [
      'Default    none — new tabs keep the terminal colors',
      `Turn on    \`ttheme on\` uses ${startupPalette(installed)}`,
    ]
  }

  return [
    `Default    ${startup}${painted ? ' — this tab shows it already' : ''}`,
    'Change it  `ttheme`, enter on a palette, then default',
  ]
}

function pickDefault(dataHome: DataHome): void {
  spawnSync('zsh', ['-c', 'source "$1" && __tt_preview init', 'zsh', join(ttData(dataHome), 'ttheme.zsh')], {
    stdio: 'inherit',
  })
}

function reopen(shell: Shell): string {
  return shell === 'bash' ? 'exec bash -l' : `exec ${shell}`
}

function receipt(
  plan: InitPlan,
  manifest: Manifest,
  opts: InitOptions,
  painted: boolean,
  pointed: ReadonlyMap<Wired, Pointed>,
  here: Shell,
): void {
  const shelves = shelvesOf(manifest, opts.palettes)
  p.note(
    [`${shelves.join(', ')} (${opts.palettes.length})`, ...startupLines(plan.installed, painted)].join('\n'),
    `Installed ${opts.palettes.length} palettes`,
  )
  p.note(
    [
      `${reopen(here).padEnd(18)}The ttheme command in this tab`,
      ...(plan.installed.skills
        ? [`Ask your coding agent to make a ttheme palette for a character — ${SKILL} knows how`]
        : []),
      ...nextLines(plan, pointed),
    ].join('\n'),
    'Next',
  )
  p.outro('Done')
}

function nextLines(plan: InitPlan, pointed: ReadonlyMap<Wired, Pointed>): string[] {
  return [...wiringNext(plan.homes, plan.installed, pointed, plan.home), ...plan.notes]
}

function step<T, R = T>(yes: boolean, initial: T, ask: (initial: T) => Promise<R>): Promise<T | R> {
  return yes ? Promise.resolve(initial) : ask(initial)
}

function say(interactive: boolean): (line: string) => void {
  return interactive ? (line) => p.log.step(line) : (line) => console.log(line)
}

export async function moveColors(homes: Homes, say: (line: string) => void, user = homedir()): Promise<void> {
  if (readInstalled(homes).colorsMoved) {
    return
  }

  if (coloringFor(homes.configHome) !== 'tone') {
    await redrawPictures(homes, say, user, { ownColors: true })

    const left = Object.values(readStore(backgroundsDir(homes.dataHome)).palettes).some((rack) =>
      rack.pictures.some((picture) => coloringOf(picture) === 'tone' && decodable(homes.dataHome, picture)),
    )

    if (left) {
      return
    }
  }

  writeInstalled(homes, { ...readInstalled(homes), colorsMoved: true })
}

async function upgrade(
  state: Installed,
  paths: InitPaths,
  host: Host,
  interactive: boolean,
  here: Shell,
): Promise<void> {
  const plan = planUpgrade(state, paths)
  const pointed = applyInit(plan, host)
  verify(plan)

  await moveColors(paths, say(interactive), paths.home)
  await redrawPictures(paths, say(interactive), paths.home)

  const lines = [
    `${reopen(here).padEnd(18)}Open tabs run the new layer — new tabs already do`,
    ...nextLines(plan, pointed),
  ]

  const title = `Updated to ${pkg.version} — kept ${summary(plan.installed)}`

  if (!interactive) {
    console.log([title, ...lines].join('\n'))

    return
  }

  p.note(lines.join('\n'), title)
  p.outro('Done')
}

function tabsOnlyLines(detected: Terminal): string[] {
  const own = tabsOnlyName(detected)

  return own
    ? [`Leave ${own}'s settings alone — its tabs change through the shell, and new tabs open in its own theme`]
    : []
}

function report(plan: InitPlan, pointed: ReadonlyMap<Wired, Pointed>, here: Shell, detected: Terminal): void {
  const lines = [
    `Placed ${plan.copies.length} files`,
    `Settings in ${plan.settings.file} — edit later with \`ttheme config\``,
    ...[...plan.edits, ...plan.writes].map((e) => `Wired ${e.file}`),
    ...tabsOnlyLines(detected),
    ...nextLines(plan, pointed),
    `No palettes yet — open a new shell (\`${reopen(here)}\`), then \`ttheme\` picks them from your marketplaces`,
  ]

  console.log(lines.join('\n'))
}

const LEAST_NODE = Number(/\d+/.exec(pkg.engines.node)?.[0])

export function layerNode(host: Host, versions: { node: string; bun?: string } = process.versions): string | undefined {
  if (!versions.bun) {
    return versions.node
  }

  return host
    .run('zsh', ['-fc', 'whence -ap node'])
    ?.split('\n')
    .values()
    .map((node) => host.run(node, ['-p', 'process.versions.bun ? "" : process.versions.node']))
    .find(Boolean)
}

export async function runInit(flags: { yes?: boolean } = {}): Promise<void> {
  if (!flags.yes && !interactive()) {
    throw new Error(
      'init asks before it edits your configs — run it in a terminal, or pass --yes to accept the defaults',
    )
  }

  const paint = painter(process.stdout.isTTY === true && !colorless())
  console.log(['', ...logoOf(paint, ['ttheme', 'Installer']), ''].join('\n'))

  for (const file of ['ttheme.js', 'package.json']) {
    if (!existsSync(join(ROOT, 'bin', file))) {
      throw new Error(`bin/${file} is missing — run \`mise run bin:build\` first`)
    }
  }

  if (!existsSync(join(ROOT, 'dist'))) {
    if (typeof Bun === 'undefined') {
      throw new Error('this package is missing dist/ — reinstall ttheme')
    }

    await build()
  }

  const home = homedir()
  const homes = homesOf()
  const host = systemHost()

  if (!hasZsh(host)) {
    throw new Error('ttheme runs its tab layer in zsh, even for bash and fish — install zsh first')
  }

  const node = layerNode(host)

  if (!node) {
    throw new Error(`ttheme runs on Node.js ${LEAST_NODE} or newer, even through bunx — install Node.js first`)
  }

  if (Number.parseInt(node, 10) < LEAST_NODE) {
    throw new Error(`ttheme runs on Node.js ${LEAST_NODE} or newer, not ${node} — update Node.js first`)
  }

  await refreshCommons(homes.cacheHome, AUTO_TIMEOUT).catch(() => {
    if (readCommons(homes.cacheHome).works.length === 0) {
      console.log('The list of works did not load: palettes are listed without their works until `ttheme update`\n')
    }
  })

  const runner = runnerOf(host.env.npm_config_user_agent)
  const wtHome = windowsAppData(host)
  const wtProfile = process.env.WT_PROFILE_ID

  const paths: InitPaths = {
    root: ROOT,
    home,
    ...homes,
    zdotdir: zdotdirOf(host, home),
    shells: shellsOf(host, process.ppid),
    platform: host.platform,
    claudeHome: agentHomes(home, process.env).claude,
    runner,
    ...(wtHome ? { wtHome } : {}),
    ...(wtProfile ? { wtProfile } : {}),
  }

  const here = invokingShell(host.run, process.ppid) ?? shellNamed(host.env.SHELL) ?? 'zsh'
  const detected = detectTerminal(process.env)
  const preselected = offered(paths, host).filter((t) => t === detected)
  const existing = installedState(homes)

  const yes = flags.yes === true

  if (!yes) {
    p.intro(`Setting up ttheme ${paint.accent(pkg.version)}`)
  }

  if (existing) {
    const from = installedVersion(homes)

    const keep = await step(yes, true, async (initialValue) =>
      accepted(
        await p.confirm({
          message: `ttheme${from ? ` ${from}` : ''} is installed — ${summary(existing)}\n${from === pkg.version ? 'Reinstall' : 'Update to'} ${pkg.version} and keep all of it?`,
          active: 'Yes',
          inactive: 'No, set it up again',
          initialValue,
        }),
      ),
    )

    if (keep) {
      await upgrade(existing, paths, host, !yes, here)

      return
    }
  }

  const terminals = await step(yes, existing?.terminals ?? preselected, (initial) =>
    askTerminals(detected, initial, paths, host),
  )

  if (terminals.length === 0 && !tabsOnlyName(detected)) {
    throw new Error(
      `no supported terminal detected — run this inside ${wirings(offered(paths, host))
        .map((wiring) => terminalName(wiring.id).toLowerCase())
        .join(', ')
        .replace(/, ([^,]*)$/, ' or $1')}`,
    )
  }

  const mode = await step(
    yes,
    startingMode(
      settingsFor(terminals, host),
      modeSetting(homes.configHome),
      existing !== undefined,
      startsAuto(terminals, host),
    ) ?? modeFor(homes.configHome),
    (initial) => askMode(terminals, initial, host),
  )

  const worn: Mode = mode === 'auto' ? (readAppearance() ?? systemAppearance(host) ?? 'dark') : mode
  const made = existing ? againManifest(existing, paths) : manifestOf(readPackaged(ROOT, homes.cacheHome))
  const manifest = { ...made, palettes: made.palettes.map((entry) => inMode(entry, worn)) }

  const palettes = await step(yes, existing?.palettes ?? [], (initial) =>
    pickPalettes(manifest, initial, existing ? 'palette' : 'work', true),
  )

  if (!palettes) {
    p.cancel('Nothing changed')
    throw new Cancelled()
  }

  const first = (existing && keptStartup(existing, palettes)) ?? palettes[0]

  const choose =
    palettes.length > 1 &&
    (traitsOf(detected).paints ||
      (detected === 'warp' &&
        terminals.includes('warp') &&
        existsSync(warpSettings(home, homes.configHome, warpChannelOf(process.env)))))

  const wear = await step(yes, existing ? !existing.off : true, async (initialValue) =>
    accepted(
      await p.confirm({
        message: choose ? 'Pick a default palette in ttheme once installed?' : `Use ${first} in every tab?`,
        initialValue,
      }),
    ),
  )

  const skills = yes ? [] : await askSkills(agentHomes(home, process.env), existing?.skills ?? [])
  const opts: InitOptions = { terminals, palettes, off: !wear, mode, skills }
  const plan = existing ? planAgain(existing, opts, paths) : planInit(opts, paths)

  if (!yes) {
    p.note(
      [
        `Install ${palettes.length} palettes — ${shelvesOf(manifest, palettes).join(', ')}`,
        mode === 'auto'
          ? 'Show every palette in the mode the system is in, following it as it changes'
          : `Show every palette in its ${mode} mode`,
        `Copy ${plan.copies.length} files under ${ttData(homes.dataHome)}`,
        `Write ${plan.settings.file}`,
        ...plan.edits.map((e) => `Edit ${e.file} — a ttheme block: ${e.about}`),
        ...plan.writes.map((w) => `Write ${w.file} — ${w.about}`),
        ...wiringPlan(homes, plan.installed, home),
        ...unwiringPlan(homes, existing, terminals, home),
        ...tabsOnlyLines(detected),
        ...(skills.length > 0
          ? [
              `Add the ${SKILL} skill — ${skills.map((target) => tilde(skillPath(target, plan.agents), home)).join(', ')}`,
            ]
          : []),
        ...placedSkills(
          (existing?.skills ?? []).filter((target) => !skills.includes(target)),
          plan.agents,
        ).map((path) => `Delete ${tilde(path, home)} — the ${SKILL} skill ttheme added`),
        `Each config is backed up once to <file>.ttheme.bak before the first edit — \`${launch(runner, 'uninstall')}\` takes it all out`,
        wear
          ? choose
            ? `Open ttheme — every tab uses the palette picked there, ${first} until then`
            : `Use ${first} in every tab, this one now`
          : 'Leave the terminal colors as they are — `ttheme on` uses a palette later',
        ...(wear && first
          ? wirings(terminals).flatMap((wiring) =>
              wiring.defaults
                ? [`Make "${wiring.defaults.profile(first)}" the ${terminalName(wiring.id)} default profile`]
                : [],
            )
          : []),
      ].join('\n'),
      terminals.length > 0
        ? `Wiring ${wirings(terminals)
            .map((wiring) => terminalName(wiring.id))
            .join(', ')}`
        : 'Wiring no terminal',
    )

    if (!accepted(await p.confirm({ message: 'Apply these changes?' }))) {
      p.cancel('Nothing changed')
      throw new Cancelled()
    }
  }

  const pointed = applyInit(plan, host)
  verify(plan)
  await moveColors(homes, say(!yes), home)
  await redrawPictures(homes, say(!yes), home)

  if (yes) {
    report(plan, pointed, here, detected)

    return
  }

  if (wear && choose) {
    pickDefault(homes.dataHome)
  }

  const installed = readInstalled(homes)
  receipt({ ...plan, installed }, manifest, opts, paintStartup(manifest, installed, homes), pointed, here)
}
