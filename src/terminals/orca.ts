import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { modeOf } from '../core/mode.ts'
import type { Shade } from '../core/theme.ts'
import { row } from '../messages/row.ts'
import { writeFile } from '../messages/terminals.ts'
import type { Host } from '../store/host.ts'
import { ttTerminals } from '../store/paths.ts'
import { tilde } from './common.ts'
import { orca as emitter } from './emit/orca.ts'
import type { At, Wiring } from './types.ts'

const NAME = 'ttheme'
const NORMAL = ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white']
const BRIGHT = NORMAL.map((name) => `bright${name.charAt(0).toUpperCase()}${name.slice(1)}`)
const BUNDLED = '/Applications/Orca.app/Contents/Resources/bin/orca'

const MANIFEST = `${JSON.stringify(
  {
    manifestVersion: 2,
    execution: 'data',
    id: NAME,
    name: 'ttheme',
    version: '1.0.0',
    description: 'The startup palette of ttheme, which new tabs open with',
    engines: { orca: '>=1.4.246' },
    contributes: { terminalThemes: [{ id: NAME, title: 'ttheme', path: `themes/${NAME}.json` }] },
  },
  null,
  2,
)}\n`

type Reach = At & { host: Host }

export function orcaPlugin(at: At): string {
  return join(ttTerminals(at.dataHome), 'orca')
}

export function orcaThemePath(at: At): string {
  return join(orcaPlugin(at), 'themes', `${NAME}.json`)
}

function manifestPath(at: At): string {
  return join(orcaPlugin(at), 'orca-plugin.json')
}

function orcaSettings(at: At, platform: NodeJS.Platform): string {
  return platform === 'darwin' ? join(at.home, 'Library', 'Application Support', 'orca') : join(at.configHome, 'orca')
}

function cli(host: Host): string {
  if (host.env.ORCA_CLI_COMMAND) {
    return host.env.ORCA_CLI_COMMAND
  }

  if (host.platform !== 'darwin') {
    return 'orca-ide'
  }

  return existsSync(BUNDLED) ? BUNDLED : 'orca'
}

function devFolder(reach: Reach, verb: 'load' | 'unload'): boolean {
  return (
    existsSync(orcaSettings(reach, reach.host.platform)) &&
    reach.host.run(cli(reach.host), ['plugin', 'dev', verb, orcaPlugin(reach), '--json']) !== undefined
  )
}

export function orcaTheme(shade: Shade): string {
  return `${JSON.stringify(
    {
      schemaVersion: 1,
      mode: modeOf(shade),
      terminal: {
        background: shade.background,
        foreground: shade.foreground,
        cursor: shade.cursor,
        selectionBackground: shade.selectionBackground,
        ...Object.fromEntries(NORMAL.map((name, i) => [name, shade.ansi[i]])),
        ...Object.fromEntries(BRIGHT.map((name, i) => [name, shade.ansi[i + 8]])),
      },
    },
    null,
    2,
  )}\n`
}

export const orca: Wiring = {
  id: 'orca',
  emitter,
  offered: (_, host) => host.platform === 'darwin' || (host.platform === 'linux' && !host.env.WSL_DISTRO_NAME),
  present: (setup) => existsSync(orcaSettings(setup, 'darwin')) || existsSync(orcaSettings(setup, 'linux')),
  sync(ctx, out) {
    const theme = ctx.startup ? ctx.themes.find((t) => t.name === ctx.startup) : undefined

    if (!theme) {
      return
    }

    const unwatched = ttTerminals(ctx.dataHome)

    const moved = [
      out.write(orcaThemePath(ctx), orcaTheme(theme), unwatched),
      out.write(manifestPath(ctx), MANIFEST, unwatched),
    ]

    if (moved.some(Boolean)) {
      devFolder(ctx, 'load')
    }
  },
  plan: (now) => [
    writeFile(tilde(orcaPlugin(now), now.home), 'a plugin whose terminal theme "ttheme" is the startup palette'),
    "Add it to Orca's development folders, which Orca reads again whenever a file in them changes",
  ],
  notes: () => [],
  next: (now) =>
    now.startup
      ? [
          row(
            'Orca theme',
            'Pick "ttheme" as the Dark theme in Settings › Terminal, and as the Light theme if it shows one',
          ),
          row(
            'Orca plugin',
            `Not in that list? Add ${tilde(orcaPlugin(now), now.home)} in Settings › Plugins › Development folders`,
          ),
        ]
      : [],
  unwire: (at) => ({
    edits: [],
    removals: existsSync(orcaPlugin(at)) ? [orcaPlugin(at)] : [],
    touches: [],
  }),
  release(moment) {
    const dir = tilde(orcaPlugin(moment), moment.home)

    if (!existsSync(orcaPlugin(moment))) {
      return []
    }

    return devFolder(moment, 'unload')
      ? ["Took ttheme's plugin out of Orca — pick another terminal theme in its Settings › Terminal"]
      : [
          `Orca did not answer — take ${dir} out of its Settings › Plugins › Development folders, and pick another terminal theme`,
        ]
  },
}
