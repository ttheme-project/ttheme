import { Cancelled } from '../core/cancelled.ts'
import type { Wired } from '../core/terminals.ts'
import { slugOf } from '../core/theme.ts'
import { drawing, drawingStep } from '../messages/installs.ts'
import * as msg from '../messages/preset.ts'
import { readMarketplaces, viewOf } from '../store/available.ts'
import { type Host, systemHost } from '../store/host.ts'
import { type Installed, presetStartup, readInstalled, worn } from '../store/installed.ts'
import { pinCount } from '../store/looks.ts'
import { type Homes, homesOf } from '../store/paths.ts'
import {
  activePreset,
  beginSwitch,
  endSwitch,
  hasPreset,
  isPresetName,
  makePreset,
  presetNames,
  type Startup,
  switchingFrom,
  usePreset,
} from '../store/presets.ts'
import { modeSetting, presetConfig, settingValue } from '../store/wiring.ts'
import type { Pointed } from '../terminals/types.ts'
import { pending } from '../tui/pending.ts'
import { interactive } from '../tui/terminal.ts'
import { EXIT, InputError } from './answer.ts'
import * as p from './ask.ts'
import { defaultNote, restarts } from './installs.ts'
import { redrawPictures } from './redraw.ts'
import { commit, settle } from './sync.ts'

export function presetSummary(homes: Homes, preset: string, palettes: readonly string[]): string {
  const { startup, off } = presetStartup(homes.configHome, preset)
  const first = startup && palettes.includes(startup) ? startup : palettes[0]

  return msg.summaryOf({
    mode: modeSetting(homes, preset),
    pictures: settingValue(homes, 'TTHEME_BG', preset) !== 'off',
    startup: off || first === undefined ? undefined : slugOf(first),
    pins: pinCount(homes.configHome, preset),
  })
}

export function presetList(homes: Homes, state: Installed): string[] {
  const active = activePreset(homes)
  const names = presetNames(homes.configHome)
  const width = Math.max(...names.map((name) => name.length))

  return names.map((name) => msg.listed(name, name === active, presetSummary(homes, name, state.palettes), width))
}

export function makeFrom(homes: Homes, preset: string, state: Installed): void {
  makePreset(
    homes,
    preset,
    { ...(state.startup ? { startup: state.startup } : {}), ...(state.off ? { off: true } : {}) },
    presetConfig(homes, activePreset(homes)),
  )
}

export interface Switched {
  before: Installed
  after: Installed
  pointed: ReadonlyMap<Wired, Pointed>
}

function startingOn(state: Installed, start: Startup): Installed {
  const { startup: _startup, off: _off, ...rest } = state

  return { ...rest, ...start }
}

export async function switchPreset(homes: Homes, preset: string, host: Host = systemHost()): Promise<Switched> {
  const was = switchingFrom(homes) ?? activePreset(homes)
  const before = startingOn(readInstalled(homes), presetStartup(homes.configHome, was))
  const manifest = readMarketplaces(homes)
  beginSwitch(homes, was)
  usePreset(homes, preset)
  let after: Installed

  try {
    after = readInstalled(homes)
    settle(homes, after, host)
    const wait = await pending(drawing())

    try {
      await redrawPictures(homes, wait.say, undefined, {
        emit: false,
        view: viewOf(homes, manifest),
        step: (done, of) => wait.set(drawingStep(done, of), done / of),
      })
    } finally {
      wait.done()
    }
  } catch (error) {
    usePreset(homes, was)
    settle(homes, before, host)
    endSwitch(homes)
    throw error
  }

  const pointed = commit(homes, manifest, before, after, false, host)
  endSwitch(homes)

  return { before, after, pointed }
}

export function switchedLines(homes: Homes, preset: string, { before, after, pointed }: Switched): string[] {
  const was = worn(before)
  const now = worn(after)
  const notes = now === was ? [] : now ? defaultNote(now, after.terminals, pointed) : restarts(after, pointed, homes)

  return [msg.presetOn(preset, presetSummary(homes, preset, after.palettes)), ...notes]
}

export async function runPreset(asked: string | undefined): Promise<number> {
  const homes = homesOf()
  const state = readInstalled(homes)

  if (asked === undefined) {
    console.log(presetList(homes, state).join('\n'))

    return EXIT.done
  }

  if (!isPresetName(asked)) {
    throw new InputError(msg.badName(asked))
  }

  const active = activePreset(homes)

  if (asked === active && switchingFrom(homes) === undefined) {
    console.log(msg.alreadyOn(asked))

    return EXIT.unchanged
  }

  if (!hasPreset(homes.configHome, asked)) {
    if (interactive()) {
      const yes = await p.confirm({ message: msg.makeAsk(asked, active) })

      if (p.isCancel(yes) || !yes) {
        throw new Cancelled()
      }
    }

    makeFrom(homes, asked, state)
    console.log(msg.made(asked, active))
  }

  console.log(switchedLines(homes, asked, await switchPreset(homes, asked)).join('\n'))

  return EXIT.done
}
