import { homedir } from 'node:os'
import { messageOf } from '../core/caught.ts'
import { isHex } from '../core/color.ts'
import { SETTINGS } from '../core/mode.ts'
import { drawingStep } from '../messages/installs.ts'
import { badName, made as presetMade } from '../messages/preset.ts'
import { notWritten, writing } from '../messages/tui/config.ts'
import { systemHost } from '../store/host.ts'
import { readInstalled } from '../store/installed.ts'
import { type Homes, homesOf } from '../store/paths.ts'
import {
  activePreset,
  configPath,
  DEFAULT_PRESET,
  dropPreset,
  hasPreset,
  isPresetName,
  presetNames,
} from '../store/presets.ts'
import { fromHome, modeSetting, settingFile, settingValue, writeSettings } from '../store/wiring.ts'
import { colorless } from '../terminals/osc.ts'
import { settingsFor } from '../terminals/terminal.ts'
import { ConfigPanel } from '../tui/config/config.ts'
import { type Effect, type Name, PRESET } from '../tui/config/fields.ts'
import type { PresetsIo, Report, Saved } from '../tui/config/types.ts'
import { HUB_CLOSED, HUB_PRESET, HUB_UPDATE, hubFrom } from '../tui/hub.ts'
import { into } from '../tui/pending.ts'
import { interactive } from '../tui/terminal.ts'
import { runSync } from './installs.ts'
import { makeFrom, presetSummary, switchedLines, switchPreset } from './preset.ts'
import { redrawPictures } from './redraw.ts'
import { releaseLine } from './release.ts'

function shownPath(path: string): string {
  return fromHome(path, homedir(), '~') ?? path
}

function write(homes: Homes, pairs: readonly [Name, string][]): string[] | undefined {
  try {
    return writeSettings(homes, pairs).map(shownPath)
  } catch {
    return undefined
  }
}

async function save(
  homes: Homes,
  pairs: readonly [Name, string][],
  effects: ReadonlySet<Effect>,
  report: Report,
): Promise<Saved> {
  const paths = write(homes, pairs)

  if (paths === undefined) {
    const preset = activePreset(homes)
    const files = [...new Set(pairs.map(([name]) => shownPath(settingFile(homes, name, preset))))]

    return { written: false, note: notWritten(files.join(', ')) }
  }

  for (const [name, value] of pairs) {
    process.env[name] = value
  }

  if (effects.size === 0) {
    return { written: true, paths }
  }

  try {
    await into({ say: report.say, set: report.status }, async () => {
      if (effects.has('sync')) {
        report.status(writing())
        await runSync()
      } else {
        await redrawPictures(homes, report.say, undefined, { step: (done, of) => report.status(drawingStep(done, of)) })
      }
    })
  } catch (error) {
    return { written: true, paths, note: error instanceof Error ? error.message : String(error) }
  }

  return { written: true, paths }
}

export async function runConfig(): Promise<number> {
  if (!interactive()) {
    throw new Error('needs a terminal')
  }

  const homes = homesOf()
  const active = activePreset(homes)
  const offered = settingsFor(readInstalled(homes).terminals, systemHost())
  const mode = modeSetting(homes)
  const modes = mode === 'system' && !offered.includes('system') ? SETTINGS : offered
  const mark = (process.env.TTHEME_HUB_MARK ?? '').split(' ').filter(isHex)
  const from = hubFrom(process.env)

  process.stdout.write('\x1b[?2026h')

  let switched: string[] = []

  const presets: PresetsIo = {
    rows: () => {
      const state = readInstalled(homes)

      return presetNames(homes.configHome).map((name) => ({
        name,
        summary: presetSummary(homes, name, state.palettes),
      }))
    },
    check: (typed) => (isPresetName(typed) ? undefined : badName(typed)),
    use: async (name, report) => {
      try {
        const on = activePreset(homes)
        const made = !hasPreset(homes.configHome, name)

        if (made) {
          makeFrom(homes, name, readInstalled(homes))
        }

        await into({ say: report.say, set: report.status }, async () => {
          switched = [
            ...(made ? [presetMade(name, on)] : []),
            ...switchedLines(homes, name, await switchPreset(homes, name)),
          ]
        })

        return { written: true }
      } catch (error) {
        return { written: false, note: messageOf(error) }
      }
    },
    drop: (name) => {
      try {
        dropPreset(homes, name)

        return { written: true }
      } catch (error) {
        return { written: false, note: messageOf(error) }
      }
    },
  }

  const panel = new ConfigPanel({
    modes,
    saved: (name) =>
      name === PRESET ? activePreset(homes) : name === 'TTHEME_MODE' ? mode : settingValue(homes, name),
    held: (process.env.TTHEME_HUB_HELD ?? '').split(' ').filter(Boolean),
    env: process.env,
    path: shownPath(configPath(homes, DEFAULT_PRESET)),
    ...(active === DEFAULT_PRESET ? {} : { presetPath: shownPath(configPath(homes, active)) }),
    io: { save: (pairs, effects, report) => save(homes, pairs, effects, report) },
    presets,
    hub: 'config',
    ...(from ? { from } : {}),
    release: () => releaseLine(),
    ...(mark.length === 3 ? { mark } : {}),
    color: !colorless(),
  })

  await panel.run()
  await panel.idle()
  const go = panel.next()

  if (go === HUB_PRESET) {
    process.stdout.write('\x1b[?1049l\x1b[?25h')
    console.log(switched.join('\n'))

    return go
  }

  if (go !== undefined && go !== HUB_UPDATE) {
    return go
  }

  process.stdout.write('\x1b[?1049l\x1b[?25h')

  return go ?? HUB_CLOSED
}
