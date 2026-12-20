import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { type Mode, MODES } from '../core/mode.ts'
import { row } from '../messages/row.ts'
import { writeFile } from '../messages/terminals.ts'
import { modeSetting } from '../store/wiring.ts'
import { pruneThemes, startupShade, tilde } from './common.ts'
import { tecolot as emitter, tecolotTheme } from './emit/tecolot.ts'
import type { At, Wiring } from './types.ts'

const NAME = 'ttheme'
const STABLE = 'com.tirania.Tecolot'
const PREVIEW = 'com.tirania.Tecolot.preview'
const PANES = { light: 'Light Mode', dark: 'Dark Mode' } as const

function support(at: At, id: string): string {
  return join(at.home, 'Library', 'Application Support', id)
}

export function tecolotDir(at: At): string {
  return !existsSync(support(at, STABLE)) && existsSync(support(at, PREVIEW))
    ? support(at, PREVIEW)
    : support(at, STABLE)
}

function themes(at: At): string {
  return join(tecolotDir(at), 'Themes')
}

export function tecolotSlot(at: At, slot: Mode): string {
  return join(themes(at), `${NAME}.${slot}.json`)
}

export function tecolotSlotName(slot: Mode): string {
  return `${NAME} ${slot}`
}

function slots(at: At): string[] {
  return MODES.map((slot) => tecolotSlot(at, slot)).filter((file) => existsSync(file))
}

export const tecolot: Wiring = {
  id: 'tecolot',
  emitter,
  shelf: { from: 'Themes', dir: themes },
  restarts: true,
  offered: (_, host) => host.platform === 'darwin',
  present: (setup) => existsSync(support(setup, STABLE)) || existsSync(support(setup, PREVIEW)),
  sync(ctx, out) {
    out.themes(tecolot)
    pruneThemes(tecolot, ctx, out)
    const setting = modeSetting(ctx)

    for (const slot of MODES) {
      const shade = startupShade(ctx, setting === 'system' ? slot : setting)

      if (shade) {
        out.write(tecolotSlot(ctx, slot), tecolotTheme(tecolotSlotName(slot), shade))
      }
    }
  },
  plan: (now) =>
    MODES.map((slot) =>
      writeFile(tilde(tecolotSlot(now, slot), now.home), `a theme "${tecolotSlotName(slot)}" for ${PANES[slot]}`),
    ),
  notes: () => [],
  reload: { how: 'restart', what: 'themes' },
  next: (now) =>
    now.startup
      ? [
          row(
            'Tecolot themes',
            `Pick "${tecolotSlotName('light')}" for Light Mode and "${tecolotSlotName('dark')}" for Dark Mode in Settings › Profiles › Appearance`,
          ),
        ]
      : [],
  unwire: (at) => ({ edits: [], removals: slots(at), touches: [] }),
  release(moment) {
    return slots(moment).length > 0
      ? [
          `Took the themes "${tecolotSlotName('light')}" and "${tecolotSlotName('dark')}" out of Tecolot: pick others in its Settings › Profiles › Appearance`,
        ]
      : []
  },
}
