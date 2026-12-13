import { existsSync, readFileSync, utimesSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { listAt, recordAt, textAt } from '../core/record.ts'
import { writeFile } from '../messages/terminals.ts'
import type { Host } from '../store/host.ts'
import { hostOf } from '../store/installed.ts'
import { stateHome } from '../store/paths.ts'
import { settingValue } from '../store/wiring.ts'
import { windowsTerminal as emitter, wtFragment } from './emit/windows-terminal.ts'
import type { Wiring } from './types.ts'

export function wtFragmentPath(wtHome: string): string {
  return join(wtHome, 'Microsoft', 'Windows Terminal', 'Fragments', 'ttheme', 'ttheme.json')
}

function wtSettings(wtHome: string): string[] {
  return [
    join(wtHome, 'Packages', 'Microsoft.WindowsTerminal_8wekyb3d8bbwe', 'LocalState', 'settings.json'),
    join(wtHome, 'Packages', 'Microsoft.WindowsTerminalPreview_8wekyb3d8bbwe', 'LocalState', 'settings.json'),
    join(wtHome, 'Microsoft', 'Windows Terminal', 'settings.json'),
  ].filter((file) => existsSync(file))
}

function wtDefaultProfile(settings: string[]): string | undefined {
  return settings
    .values()
    .map((file) => /"defaultProfile"\s*:\s*"(\{[0-9a-fA-F-]+\})"/.exec(readFileSync(file, 'utf8'))?.[1])
    .find((guid) => guid !== undefined)
}

function plainJson(text: string): string {
  let out = ''
  let quoted = false
  let comma = -1

  for (let at = 0; at < text.length; at++) {
    const char = text[at] ?? ''
    const next = text[at + 1]

    if (quoted) {
      out += char

      if (char === '\\') {
        out += next ?? ''
        at++
      } else if (char === '"') {
        quoted = false
      }
    } else if (char === '/' && next === '/') {
      at = text.indexOf('\n', at) < 0 ? text.length : text.indexOf('\n', at) - 1
    } else if (char === '/' && next === '*') {
      at = text.indexOf('*/', at + 2) < 0 ? text.length : text.indexOf('*/', at + 2) + 1
    } else if (/\s/.test(char)) {
      out += char
    } else {
      if ((char === '}' || char === ']') && comma >= 0) {
        out = out.slice(0, comma) + out.slice(comma + 1)
      }

      comma = char === ',' ? out.length : -1
      quoted = char === '"'
      out += char
    }
  }

  return out
}

function ownTabs(settings: readonly string[]): string[] {
  const owners = new Set<string>()

  for (const file of settings) {
    try {
      const parsed: unknown = JSON.parse(plainJson(readFileSync(file, 'utf8')))
      const profiles = recordAt(parsed, 'profiles')

      if (textAt(recordAt(profiles, 'defaults'), 'tabColor')) {
        owners.add('*')
      }

      for (const profile of profiles ? listAt(profiles, 'list') : listAt(parsed, 'profiles')) {
        const guid = textAt(profile, 'guid')

        if (guid && textAt(profile, 'tabColor')) {
          owners.add(guid.toLowerCase())
        }
      }
    } catch {}
  }

  return [...owners]
}

export function wtTabOwned(env: Record<string, string | undefined>): boolean {
  const wtHome = textAt(hostOf(stateHome(env)), 'wtHome')
  const owners = wtHome ? ownTabs(wtSettings(wtHome)) : []
  const profile = env.WT_PROFILE_ID?.toLowerCase()

  return owners.includes('*') || (profile !== undefined && owners.includes(profile))
}

export function windowsAppData(host: Host): string | undefined {
  if (host.platform === 'win32') {
    return host.env.LOCALAPPDATA
  }

  if (!host.env.WSL_DISTRO_NAME) {
    return undefined
  }

  const local = host.run('cmd.exe', ['/d', '/c', 'echo %LOCALAPPDATA%'])

  return (local && host.run('wslpath', ['-u', local])) || undefined
}

export const windowsTerminal: Wiring = {
  id: 'windows-terminal',
  emitter,
  offered: (setup) => setup.wtHome !== undefined,
  present: (setup) => setup.wtHome !== undefined,
  installs: (setup) => ({ wtHome: setup.wtHome, wtProfile: setup.wtProfile }),
  sync(ctx, out) {
    const { wtHome, wtProfile } = ctx.state

    if (!wtHome) {
      return
    }

    const settings = wtSettings(wtHome)

    if (
      out.write(
        wtFragmentPath(wtHome),
        wtFragment(
          ctx.themes,
          wtProfile ?? wtDefaultProfile(settings),
          ctx.startup,
          settingValue(ctx.configHome, 'TTHEME_TAB_COLOR') !== 'off',
        ),
      )
    ) {
      const now = new Date()

      for (const file of settings) {
        utimesSync(file, now, now)
      }

      if (settings.length > 0) {
        out.repaint()
      }
    }
  },
  plan: (ctx) =>
    ctx.state.wtHome
      ? [writeFile(wtFragmentPath(ctx.state.wtHome), 'its schemes, and touch settings.json so it reloads')]
      : [],
  notes: (ctx) =>
    ctx.state.wtHome
      ? []
      : [
          'Windows Terminal: %LOCALAPPDATA% was not found, so drop the release fragment into its Fragments folder yourself',
        ],
  layer: (ctx): Record<string, string> =>
    ctx.state.wtHome ? { TTHEME_WT_OWN_TABS: ownTabs(wtSettings(ctx.state.wtHome)).join(' ') } : {},
  reload: { how: 'self', what: 'settings' },
  unwire(_, state) {
    const wtHome = state?.wtHome
    const dir = wtHome ? dirname(wtFragmentPath(wtHome)) : undefined

    return {
      edits: [],
      removals: dir && existsSync(dir) ? [dir] : [],
      touches: wtHome ? wtSettings(wtHome) : [],
    }
  },
}
