import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { aboutOf, worldOrder } from '../../core/commons.ts'
import type { Manifest } from '../../core/manifest.ts'
import type { Shell } from '../../core/shell.ts'
import type { Terminal, Wired } from '../../core/terminals.ts'
import { publisherOf } from '../../core/theme.ts'
import * as msg from '../../messages/install.ts'
import { SKILL } from '../../store/agent-skills.ts'
import { type Installed, startupPalette, worn } from '../../store/installed.ts'
import { type DataHome, type Homes, ttData } from '../../store/paths.ts'
import { liveOf } from '../../terminals/live.ts'
import { tabsOnlyName } from '../../terminals/terminal.ts'
import type { Pointed } from '../../terminals/types.ts'
import type { Card } from '../../tui/deck.ts'
import * as p from '../ask.ts'
import { wiringNext } from '../sync.ts'
import type { InitOptions, InitPlan } from './plan.ts'

export function shelvesOf(manifest: Manifest, names: readonly string[]): string[] {
  const picked = worldOrder(
    manifest.palettes.filter((e) => names.includes(e.name)),
    manifest.works,
  )

  return [...new Set(picked.map((e) => aboutOf(manifest.works, e.subject)?.work.name ?? publisherOf(e.name)))]
}

export function startupWear(manifest: Manifest, installed: Installed, homes: Homes): string | undefined {
  const startup = manifest.palettes.find((e) => e.name === worn(installed))
  const tty = process.stdout.isTTY === true

  return startup && liveOf(process.env, tty, homes)?.wear(startup, installed.terminals)
}

function pickOf<T>(items: readonly T[], count: number, random: () => number = Math.random): T[] {
  const pool = [...items]
  const picked: T[] = []

  while (picked.length < count && pool.length > 0) {
    const [one] = pool.splice(Math.floor(random() * pool.length), 1)

    if (one !== undefined) {
      picked.push(one)
    }
  }

  return picked
}

export function deckOf(manifest: Manifest, installed: Installed, palettes: readonly string[]): Card[] {
  const startup = manifest.palettes.find((e) => e.name === worn(installed))

  if (!startup) {
    return []
  }

  const others = pickOf(
    palettes
      .filter((name) => name !== startup.name)
      .flatMap((name) => manifest.palettes.find((e) => e.name === name) ?? []),
    2,
  )

  const before = others.length > 0 ? others : startup.other ? [{ ...startup, ...startup.other }] : []

  return [...before, startup].map(({ name, background, foreground, cursor, selection, ansi }) => ({
    name,
    background,
    foreground,
    cursor,
    selection,
    ansi,
  }))
}

function startupLines(installed: Installed, painted: boolean): string[] {
  const startup = worn(installed)

  if (!startup) {
    return [msg.defaultNone(), msg.turnOn(startupPalette(installed))]
  }

  return [msg.defaultIs(startup, painted), msg.changeDefault()]
}

export function pickDefault(dataHome: DataHome): void {
  spawnSync('zsh', ['-c', 'source "$1" && __tt_preview init', 'zsh', join(ttData(dataHome), 'ttheme.zsh')], {
    stdio: 'inherit',
  })
}

export function reopen(shell: Shell): string {
  return shell === 'bash' ? 'exec bash -l' : `exec ${shell}`
}

export function receipt(
  plan: InitPlan,
  manifest: Manifest,
  opts: InitOptions,
  painted: boolean,
  pointed: ReadonlyMap<Wired, Pointed>,
  here: Shell,
): void {
  const shelves = shelvesOf(manifest, opts.palettes)
  p.note(
    [msg.shelfLine(shelves.join(', '), opts.palettes.length), ...startupLines(plan.installed, painted)].join('\n'),
    msg.installedTitle(opts.palettes.length),
  )
  p.note(
    [
      msg.reopenRow(reopen(here)),
      ...(plan.installed.skills ? [msg.agentRow(SKILL)] : []),
      ...nextLines(plan, pointed),
    ].join('\n'),
    msg.nextTitle(),
  )
  p.outro(msg.done())
}

export function nextLines(plan: InitPlan, pointed: ReadonlyMap<Wired, Pointed>): string[] {
  return [...wiringNext(plan.homes, plan.installed, pointed, plan.home), ...plan.notes]
}

export function step<T, R = T>(yes: boolean, initial: T, ask: (initial: T) => Promise<R>): Promise<T | R> {
  return yes ? Promise.resolve(initial) : ask(initial)
}

export function say(interactive: boolean): (line: string) => void {
  return interactive ? (line) => p.log.step(line) : (line) => console.log(line)
}

export function tabsOnlyLines(detected: Terminal): string[] {
  const own = tabsOnlyName(detected)

  return own ? [msg.tabsOnly(own)] : []
}

export function report(plan: InitPlan, pointed: ReadonlyMap<Wired, Pointed>, here: Shell, detected: Terminal): void {
  const lines = [
    msg.placedFiles(plan.copies.length),
    msg.settingsRow(plan.settings.file),
    ...[...plan.edits, ...plan.writes].map((e) => msg.wiredFile(e.file)),
    ...tabsOnlyLines(detected),
    ...nextLines(plan, pointed),
    msg.noPalettesYet(reopen(here)),
  ]

  console.log(lines.join('\n'))
}
