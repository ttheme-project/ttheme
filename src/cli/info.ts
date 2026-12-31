import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { arch, platform, release } from 'node:os'
import pkg from '../../package.json' with { type: 'json' }
import { SITES } from '../core/booru-sites.ts'
import { undecided } from '../core/booru-terms.ts'
import {
  asksVersion,
  detectTerminal,
  editorOf,
  isKnown,
  isTerminal,
  leastOf,
  outdated,
  type Terminal,
  versionOf,
} from '../core/terminals.ts'
import { selectIt } from '../messages/clip.ts'
import {
  bashLine,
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
  terminalOutdated,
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
import { askTerminalName } from '../terminals/osc.ts'
import { offerCopy } from '../tui/clip.ts'
import { interactive } from '../tui/terminal.ts'

type Env = Record<string, string | undefined>

function hostOf(terminal: Terminal, env: Env): string | undefined {
  if (terminal === 'ghostty' && env.CMUX_SURFACE_ID) {
    return 'cmux'
  }

  if (terminal === 'wezterm' && env.TERM_PROGRAM === 'Kaku') {
    return env.TERM_PROGRAM_VERSION ? `Kaku ${env.TERM_PROGRAM_VERSION}` : 'Kaku'
  }

  return undefined
}

function named(terminal: Terminal, env: Env, reply?: string): string {
  const version = versionOf(terminal, env, reply)
  const host = hostOf(terminal, env)

  if (host) {
    return terminalInHost(terminal, version, host)
  }

  const line = terminalVersioned(terminal, version)

  return isKnown(terminal) && outdated(terminal, version) ? terminalOutdated(line, leastOf(terminal)) : line
}

function infoTerminal(env: Env): Terminal {
  const told = env.TTHEME_ADAPTER

  return told && isTerminal(told) ? told : detectTerminal(env)
}

export function describeTerminal(env: Env, reply?: string): string {
  const terminal = infoTerminal(env)
  const program = env.TERM_PROGRAM && env.TERM_PROGRAM !== 'tmux' ? env.TERM_PROGRAM : undefined

  const name =
    terminal === 'unknown'
      ? unknownTerminal(program)
      : terminal === 'editor'
        ? editorTerminal(editorOf(env))
        : named(terminal, env, reply)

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
  if (env.TTHEME_BASH) {
    return bashLine(env.TTHEME_BASH)
  }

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

  const reply =
    asksVersion(infoTerminal(env)) && !env.TMUX && !env.STY && interactive() ? await askTerminalName() : undefined

  const rows: [string, string | undefined][] = [
    ['ttheme', pkg.version],
    ['OS', osLine()],
    ['Shell', shellLine(env)],
    ['Terminal', describeTerminal(env, reply)],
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
