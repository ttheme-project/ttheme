import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { arch, platform, release } from 'node:os'
import pkg from '../../package.json' with { type: 'json' }
import { SITES } from '../core/booru-sites.ts'
import { undecided } from '../core/booru-terms.ts'
import { detectTerminal, editorOf, isTerminal, type Terminal } from '../core/terminals.ts'
import { selectIt } from '../messages/clip.ts'
import {
  editorTerminal,
  infoRow,
  linuxLine,
  macosLine,
  missingSetting,
  noneWired,
  otherSystemLine,
  settingSecret,
  settingValue,
  terminalInHost,
  terminalLine,
  terminalVersioned,
  unknownShell,
  unknownTerminal,
  wiredUnreadable,
  zshLine,
} from '../messages/info.ts'
import { readInstalled } from '../store/installed.ts'
import { type Homes, homesOf } from '../store/paths.ts'
import { activePreset, DEFAULT_PRESET } from '../store/presets.ts'
import { SETTING_NAMES, settingDefault, settingPrivate } from '../store/wiring.ts'
import { offerCopy } from '../tui/clip.ts'
import { interactive } from '../tui/terminal.ts'

type Env = Record<string, string | undefined>

const PROGRAM: Partial<Record<Terminal, string>> = {
  ghostty: 'ghostty',
  iterm2: 'iTerm.app',
  wezterm: 'WezTerm',
  'terminal-app': 'Apple_Terminal',
  warp: 'WarpTerminal',
  rio: 'rio',
  contour: 'contour',
  rex: 'rex',
  orca: 'Orca',
}

function terminalVersion(terminal: Terminal, env: Env): string | undefined {
  if (terminal === 'konsole') {
    const parts = /^(\d{2})(\d{2})(\d{2})$/.exec(env.KONSOLE_VERSION ?? '')

    return parts ? `${parts[1]}.${parts[2]}.${Number(parts[3])}` : env.KONSOLE_VERSION
  }

  const program = PROGRAM[terminal]

  return program !== undefined && env.TERM_PROGRAM === program ? env.TERM_PROGRAM_VERSION : undefined
}

function hostOf(terminal: Terminal, env: Env): string | undefined {
  if (terminal === 'ghostty' && env.CMUX_SURFACE_ID) {
    return 'cmux'
  }

  if (terminal === 'wezterm' && env.TERM_PROGRAM === 'Kaku') {
    return env.TERM_PROGRAM_VERSION ? `Kaku ${env.TERM_PROGRAM_VERSION}` : 'Kaku'
  }

  return undefined
}

function named(terminal: Terminal, env: Env): string {
  const version = terminalVersion(terminal, env)
  const host = hostOf(terminal, env)

  return host ? terminalInHost(terminal, version, host) : terminalVersioned(terminal, version)
}

export function describeTerminal(env: Env): string {
  const told = env.TTHEME_ADAPTER
  const terminal = told && isTerminal(told) ? told : detectTerminal(env)
  const program = env.TERM_PROGRAM && env.TERM_PROGRAM !== 'tmux' ? env.TERM_PROGRAM : undefined

  const name =
    terminal === 'unknown'
      ? unknownTerminal(program)
      : terminal === 'editor'
        ? editorTerminal(editorOf(env))
        : named(terminal, env)

  const tmuxVersion = env.TERM_PROGRAM === 'tmux' ? env.TERM_PROGRAM_VERSION : undefined

  const tmux = env.TMUX ? { version: tmuxVersion } : undefined
  const ssh = Boolean(env.SSH_CONNECTION || env.SSH_TTY)

  return terminalLine(name, tmux, ssh)
}

function run(command: string, args: string[]): string | undefined {
  try {
    return execFileSync(command, args, { encoding: 'utf8', timeout: 2000, stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    return undefined
  }
}

function osLine(): string {
  const cpu = arch()

  if (platform() === 'darwin') {
    return macosLine(run('sw_vers', ['-productVersion']), release(), cpu)
  }

  if (platform() === 'linux') {
    let text = ''

    try {
      text = readFileSync('/etc/os-release', 'utf8')
    } catch {}

    return linuxLine(/^PRETTY_NAME="?([^"\n]*)"?$/m.exec(text)?.[1], release(), cpu)
  }

  return otherSystemLine(platform() === 'win32' ? 'Windows' : platform(), release(), cpu)
}

function shellLine(env: Env): string {
  if (env.TTHEME_ZSH) {
    return zshLine(env.TTHEME_ZSH)
  }

  return (env.SHELL ? run(env.SHELL, ['--version'])?.split('\n')[0] : undefined) ?? env.SHELL ?? unknownShell()
}

function wiredLine(homes: Homes): string {
  try {
    const { terminals } = readInstalled(homes)

    return terminals.length > 0 ? terminals.join(', ') : noneWired()
  } catch {
    return wiredUnreadable()
  }
}

function presetLine(homes: Homes): string | undefined {
  const preset = activePreset(homes)

  return preset === DEFAULT_PRESET ? undefined : preset
}

function neededLine(): string | undefined {
  const missing = SITES.flatMap((site) =>
    undecided(site) && site.account ? [missingSetting(site.account.setting, site.name)] : [],
  )

  return missing.length > 0 ? missing.join('  ') : undefined
}

function settingsLine(env: Env): string | undefined {
  const changed = SETTING_NAMES.flatMap((name) => {
    const value = env[name]

    if (value === undefined || value === settingDefault(name)) {
      return []
    }

    return [
      settingPrivate(name) ? settingSecret(name) : settingValue(name, /\s/.test(value) ? JSON.stringify(value) : value),
    ]
  })

  return changed.length > 0 ? changed.join(' ') : undefined
}

export async function runInfo(): Promise<void> {
  const env = process.env

  const rows: [string, string | undefined][] = [
    ['ttheme', pkg.version],
    ['OS', osLine()],
    ['Shell', shellLine(env)],
    ['Terminal', describeTerminal(env)],
    ['Wired', wiredLine(homesOf())],
    ['Preset', presetLine(homesOf())],
    ['Settings', settingsLine(env)],
    ['Missing', neededLine()],
  ]

  const shown = rows.filter((row): row is [string, string] => row[1] !== undefined)

  const lines = shown.map(([label, value]) => infoRow(label, value))

  for (const line of lines) {
    console.log(line)
  }

  if (interactive()) {
    await offerCopy({
      text: lines.join('\n'),
      what: 'all',
      named: 'the report',
      otherwise: selectIt('the lines above'),
    })
  }
}
