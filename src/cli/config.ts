import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { isHex } from '../core/color.ts'
import { SETTINGS } from '../core/mode.ts'
import { drawingStep } from '../messages/installs.ts'
import { notWritten, writing } from '../messages/tui/config.ts'
import { writeAtomic } from '../store/edits.ts'
import { systemHost } from '../store/host.ts'
import { readInstalled } from '../store/installed.ts'
import { type Homes, homesOf } from '../store/paths.ts'
import { fromHome, modeSetting, settingValue, withSettings } from '../store/wiring.ts'
import { colorless } from '../terminals/osc.ts'
import { settingsFor } from '../terminals/terminal.ts'
import { ConfigPanel } from '../tui/config/config.ts'
import type { Effect, Name } from '../tui/config/fields.ts'
import type { Report, Saved } from '../tui/config/types.ts'
import { HUB_CLOSED, HUB_UPDATE, hubFrom } from '../tui/hub.ts'
import { into } from '../tui/pending.ts'
import { interactive } from '../tui/terminal.ts'
import { runSync } from './installs.ts'
import { redrawPictures } from './redraw.ts'
import { releaseLine } from './release.ts'

function write(path: string, pairs: readonly [Name, string][]): boolean {
  try {
    const before = existsSync(path) ? readFileSync(path, 'utf8') : ''
    mkdirSync(dirname(path), { recursive: true })
    writeAtomic(path, withSettings(before, pairs))

    return true
  } catch {
    return false
  }
}

async function save(
  homes: Homes,
  path: string,
  pairs: readonly [Name, string][],
  effects: ReadonlySet<Effect>,
  report: Report,
  shown: string,
): Promise<Saved> {
  if (!write(path, pairs)) {
    return { written: false, note: notWritten(shown) }
  }

  for (const [name, value] of pairs) {
    process.env[name] = value
  }

  if (effects.size === 0) {
    return { written: true }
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
    return { written: true, note: error instanceof Error ? error.message : String(error) }
  }

  return { written: true }
}

export async function runConfig(): Promise<number> {
  if (!interactive()) {
    throw new Error('needs a terminal')
  }

  const homes = homesOf()
  const path = join(homes.configHome, 'ttheme', 'config.zsh')
  const offered = settingsFor(readInstalled(homes).terminals, systemHost())
  const mode = modeSetting(homes.configHome)
  const modes = mode === 'system' && !offered.includes('system') ? SETTINGS : offered
  const mark = (process.env.TTHEME_HUB_MARK ?? '').split(' ').filter(isHex)
  const from = hubFrom(process.env)
  const shown = fromHome(path, homedir(), '~') ?? path

  process.stdout.write('\x1b[?2026h')

  const panel = new ConfigPanel({
    modes,
    saved: (name) => (name === 'TTHEME_MODE' ? mode : settingValue(homes.configHome, name)),
    held: (process.env.TTHEME_HUB_HELD ?? '').split(' ').filter(Boolean),
    env: process.env,
    path: shown,
    io: { save: (pairs, effects, report) => save(homes, path, pairs, effects, report, shown) },
    hub: 'config',
    ...(from ? { from } : {}),
    release: () => releaseLine(),
    ...(mark.length === 3 ? { mark } : {}),
    color: !colorless(),
  })

  await panel.run()
  await panel.idle()
  const go = panel.next()

  if (go !== undefined && go !== HUB_UPDATE) {
    return go
  }

  process.stdout.write('\x1b[?1049l\x1b[?25h')

  return go ?? HUB_CLOSED
}
