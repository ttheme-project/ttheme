import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import pkg from '../../../package.json' with { type: 'json' }
import { Cancelled } from '../../core/cancelled.ts'
import { inMode } from '../../core/manifest.ts'
import type { Mode } from '../../core/mode.ts'
import { runnerOf } from '../../core/runner.ts'
import { detectTerminal, terminalName, traitsOf, type Wired } from '../../core/terminals.ts'
import * as msg from '../../messages/install.ts'
import { decodable } from '../../pictures/backdrop.ts'
import { SHOT_FONTS, SHOT_WASM } from '../../pictures/shot.ts'
import { backgroundsDir, coloringOf, readStore } from '../../pictures/store.ts'
import { ROOT } from '../../root.ts'
import { agentHomes, placedSkills, placeSkill, SKILL, skillPath } from '../../store/agent-skills.ts'
import { readAppearance, systemAppearance } from '../../store/appearance.ts'
import { readCommons, readMarketplaces, readPackaged, refreshCommons, writeCommons } from '../../store/available.ts'
import { compileZsh, editUserFile, writeAtomic } from '../../store/edits.ts'
import { type Host, systemHost } from '../../store/host.ts'
import { type Installed, type Question, QUESTIONS, readInstalled, writeInstalled } from '../../store/installed.ts'
import { moveLayout } from '../../store/layout.ts'
import { type Homes, homesOf, ttData } from '../../store/paths.ts'
import { moveNames, namesMoved, renamedState, type Renames } from '../../store/rename.ts'
import { isLocal } from '../../store/sources.ts'
import { versionsDir } from '../../store/versions.ts'
import { bashBlock, coloringFor, modeFor, modeSetting, upsertBlock } from '../../store/wiring.ts'
import { tilde } from '../../terminals/common.ts'
import { wirings } from '../../terminals/index.ts'
import { colorless } from '../../terminals/osc.ts'
import { bashLayer, bashOf, shellsOf, zdotdirOf } from '../../terminals/shells.ts'
import { sendColors, settingsFor, startsSystem, tabsOnlyName } from '../../terminals/terminal.ts'
import type { Pointed } from '../../terminals/types.ts'
import { warpChannelOf, warpSettings } from '../../terminals/warp.ts'
import { windowsAppData } from '../../terminals/windows-terminal.ts'
import { deckFits, playDeck } from '../../tui/deck.ts'
import { logoOf } from '../../tui/parts.ts'
import { painter } from '../../tui/style.ts'
import { interactive } from '../../tui/terminal.ts'
import { InputError } from '../answer.ts'
import * as p from '../ask.ts'
import { build } from '../build.ts'
import { pickPalettes } from '../installs.ts'
import { outdatedTerminals } from '../outdated.ts'
import { redrawPictures } from '../redraw.ts'
import { AUTO_TIMEOUT } from '../refresh.ts'
import { launch, noteUpdate } from '../release.ts'
import { commit, planUnwire, wiringPlan } from '../sync.ts'
import {
  accepted,
  answeredBefore,
  askMode,
  askSkills,
  askTerminals,
  offered,
  skillsOffered,
  startingMode,
  unanswered,
} from './ask.ts'
import {
  againManifest,
  type InitOptions,
  type InitPaths,
  type InitPlan,
  installedState,
  installedVersion,
  keptStartup,
  manifestOf,
  placeCode,
  planAgain,
  planInit,
  planUpgrade,
  renamesFor,
  sourcesOf,
} from './plan.ts'
import {
  deckOf,
  nextLines,
  pickDefault,
  receipt,
  report,
  say,
  shelvesOf,
  startupWear,
  step,
  tabsOnlyLines,
} from './report.ts'

export function applyInit(plan: InitPlan, host: Host = systemHost()): Map<Wired, Pointed> {
  const { homes } = plan
  const was = installedVersion(homes)
  const moved = moveLayout(homes)

  if (plan.renames) {
    moveNames(homes, plan.renames, sourcesOf(plan.installed, plan.home).filter(isLocal))
  }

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

  for (const w of plan.writes) {
    writeAtomic(w.file, w.content)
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
    ...failed.map((where) => msg.skillNotWritten(SKILL, where, launch(plan.installed.runner ?? 'npx', 'init'))),
  )

  writeCommons(homes.cacheHome, plan.bundled.commons)

  const pointed = commit(
    homes,
    readMarketplaces(homes, true, undefined, sourcesOf(plan.installed, plan.home)),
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
      ...edits.map((edit) => msg.planUnwireEdit(tilde(edit.file, home), terminalName(wiring.id))),
      ...(removals.length > 0 ? [msg.planUnwireDelete(removals.length, terminalName(wiring.id))] : []),
    ]
  })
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
    throw new Error(msg.gaps(missing))
  }
}

export async function moveColors(homes: Homes, say: (line: string) => void, user = homedir()): Promise<void> {
  if (readInstalled(homes).colorsMoved) {
    return
  }

  if (coloringFor(homes) !== 'tone') {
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
  renames?: Renames,
  old: readonly string[] = [],
): Promise<void> {
  const plan = planUpgrade(state, paths, renames)
  plan.notes.push(...old.filter((line) => !plan.notes.includes(line)))
  const pointed = applyInit(plan, host)
  verify(plan)

  await moveColors(paths, say(false), paths.home)
  await redrawPictures(paths, say(false), paths.home)

  console.log(
    [
      msg.upgradedTitle(pkg.version),
      ...nextLines(plan, pointed, interactive),
      ...(plan.edits.some((e) => e.block === bashBlock()) ? [msg.openNewBash()] : []),
    ].join('\n'),
  )
}

const LEAST_NODE = Number(/\d+/.exec(pkg.engines.node)?.[0])
const EVERY_NODE = 'IFS=:; for dir in $PATH; do [ ! -x "$dir/node" ] || echo "$dir/node"; done'

export function layerNode(host: Host, versions: { node: string; bun?: string } = process.versions): string | undefined {
  if (!versions.bun) {
    return versions.node
  }

  return host
    .run('sh', ['-c', EVERY_NODE])
    ?.split('\n')
    .values()
    .map((node) => host.run(node, ['-p', 'process.versions.bun ? "" : process.versions.node']))
    .find(Boolean)
}

export async function runInit(flags: { yes?: boolean; prompt?: boolean } = {}): Promise<void> {
  if (flags.yes && flags.prompt) {
    throw new InputError(msg.promptWithYes())
  }

  if (!flags.yes && !interactive()) {
    throw new Error(msg.needsTerminal())
  }

  const paint = painter(process.stdout.isTTY === true && !colorless())

  for (const file of ['ttheme.js', 'package.json', SHOT_WASM, ...SHOT_FONTS]) {
    if (!existsSync(join(ROOT, 'bin', file))) {
      throw new Error(msg.missingBin(file))
    }
  }

  if (!existsSync(join(ROOT, 'dist'))) {
    if (typeof Bun === 'undefined') {
      throw new Error(msg.missingDist())
    }

    await build()
  }

  const home = homedir()
  const homes = homesOf()
  const host = systemHost()

  const shells = shellsOf(host, process.ppid)
  const bash = shells.includes('bash') && bashLayer(host)

  if (!shells.includes('zsh') && !bash) {
    throw new Error(msg.needsShell())
  }

  const node = layerNode(host)

  if (!node) {
    throw new Error(msg.needsNode(LEAST_NODE))
  }

  if (Number.parseInt(node, 10) < LEAST_NODE) {
    throw new Error(msg.oldNode(LEAST_NODE, node))
  }

  await refreshCommons(homes.cacheHome, AUTO_TIMEOUT).catch(() => {
    if (readCommons(homes.cacheHome).works.length === 0) {
      console.log(`${msg.worksNotLoaded()}\n`)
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
    shells,
    bashLayer: bash,
    platform: host.platform,
    claudeHome: agentHomes(home, process.env).claude,
    runner,
    ...(wtHome ? { wtHome } : {}),
    ...(wtProfile ? { wtProfile } : {}),
  }

  const detected = detectTerminal(process.env)
  const old = await outdatedTerminals(host)
  const held = installedState(homes)
  const found = held && renamesFor(held, paths)
  const moving = held && found && namesMoved(held, found) ? found : undefined
  const existing = held && (moving ? renamedState(held, moving) : held)

  const choices = offered(paths, host).filter((t) => !old.has(t) || existing?.terminals.includes(t))
  const preselected = choices.filter((t) => t === detected)

  const told = [...old].flatMap(([terminal, line]) =>
    terminal === detected || existing?.terminals.some((id) => id === terminal) ? [line] : [],
  )

  const yes = flags.yes === true
  const agents = agentHomes(home, process.env)
  const offeredSkills = skillsOffered(agents, existing?.skills ?? [])
  const known = flags.prompt ? [] : answeredBefore(existing)
  const pending = yes ? [] : unanswered(known, offeredSkills)
  const asks = (question: Question) => pending.includes(question)

  if (existing && pending.length === 0) {
    await upgrade(existing, paths, host, !yes, moving, told)

    return
  }

  console.log(['', ...logoOf(paint, ['ttheme', 'Installer']), ''].join('\n'))

  if (!yes) {
    p.intro(msg.settingUp(paint.accent(pkg.version)))
  }

  if (!yes) {
    for (const line of asks('terminals') ? old.values() : told) {
      p.log.warn(line)
    }
  }

  const terminals = await step(!asks('terminals'), existing?.terminals ?? preselected, (initial) =>
    askTerminals(detected, initial, choices),
  )

  if (terminals.length === 0 && !tabsOnlyName(detected)) {
    throw new Error(
      old.get(detected) ??
        msg.noTerminal(
          wirings(choices)
            .map((wiring) => terminalName(wiring.id).toLowerCase())
            .join(', ')
            .replace(/, ([^,]*)$/, ' or $1'),
        ),
    )
  }

  const mode = await step(
    !asks('mode'),
    startingMode(
      settingsFor(terminals, host),
      modeSetting(homes),
      existing !== undefined,
      startsSystem(terminals, host),
    ) ?? modeFor(homes),
    (initial) => askMode(terminals, initial, host),
  )

  const worn: Mode = mode === 'system' ? (readAppearance() ?? systemAppearance(host) ?? 'dark') : mode
  const made = existing ? againManifest(existing, paths, moving) : manifestOf(readPackaged(ROOT, homes.cacheHome))
  const manifest = { ...made, palettes: made.palettes.map((entry) => inMode(entry, worn)) }

  const palettes = await step(!asks('palettes'), existing?.palettes ?? [], (initial) =>
    pickPalettes(manifest, initial, existing ? 'palette' : 'work', true),
  )

  if (!palettes) {
    p.cancel(msg.nothingChanged())
    throw new Cancelled()
  }

  const first = (existing && keptStartup(existing, palettes)) ?? palettes[0]

  const choose =
    asks('palettes') &&
    palettes.length > 1 &&
    (traitsOf(detected).paints ||
      (detected === 'warp' &&
        terminals.includes('warp') &&
        existsSync(warpSettings(home, homes.configHome, warpChannelOf(process.env)))))

  const wear = existing ? !existing.off : true

  const skills = asks('skills')
    ? await askSkills(agents, existing?.skills ?? [], offeredSkills)
    : (existing?.skills ?? [])

  const answered = yes ? [...QUESTIONS] : QUESTIONS.filter((question) => known.includes(question) || asks(question))
  const opts: InitOptions = { terminals, palettes, off: !wear, mode, skills, answered }

  const plan = {
    ...(existing ? planAgain(existing, opts, paths) : planInit(opts, paths)),
    ...(moving ? { renames: moving } : {}),
  }

  if (!yes) {
    p.note(
      [
        msg.planInstall(palettes.length, shelvesOf(manifest, palettes).join(', ')),
        msg.planMode(mode),
        msg.planWrite(plan.settings.file),
        ...plan.edits.map((e) => msg.planEdit(e.file, e.about)),
        ...plan.writes.map((w) => msg.planWriteAbout(w.file, w.about)),
        ...wiringPlan(homes, plan.installed, home),
        ...unwiringPlan(homes, existing, terminals, home),
        ...tabsOnlyLines(detected),
        ...(skills.length > 0
          ? [
              msg.planSkill(
                SKILL,
                skills.map((target) => tilde(skillPath(target, plan.agents), home)),
              ),
            ]
          : []),
        ...placedSkills(
          (existing?.skills ?? []).filter((target) => !skills.includes(target)),
          plan.agents,
        ).map((path) => msg.planSkillDelete(tilde(path, home), SKILL)),
        msg.planDefault(wear, choose, first),
        ...(wear && first
          ? wirings(terminals).flatMap((wiring) =>
              wiring.defaults ? [msg.planProfile(wiring.defaults.profile(first), terminalName(wiring.id))] : [],
            )
          : []),
      ].join('\n'),
      msg.planTitle(wirings(terminals).map((wiring) => terminalName(wiring.id))),
    )

    if (!accepted(await p.confirm({ message: msg.applyQuestion() }))) {
      p.cancel(msg.nothingChanged())
      throw new Cancelled()
    }
  }

  if (yes) {
    plan.notes.push(...told.filter((line) => !plan.notes.includes(line)))
  }

  const pointed = applyInit(plan, host)
  verify(plan)
  await moveColors(homes, say(!yes), home)
  await redrawPictures(homes, say(!yes), home)

  if (yes) {
    report(plan, pointed, detected)

    return
  }

  if (wear && choose) {
    pickDefault(homes.dataHome, bash ? bashOf(host) : undefined)
  }

  const installed = readInstalled(homes)
  const wearing = startupWear(manifest, installed, homes)

  if (!existing && wearing !== undefined && deckFits()) {
    await playDeck(deckOf(manifest, installed, opts.palettes))
  }

  if (wearing !== undefined) {
    sendColors(wearing)
  }

  receipt({ ...plan, installed }, manifest, opts, wearing !== undefined, pointed)
}
