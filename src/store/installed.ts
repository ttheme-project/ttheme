import { existsSync, readFileSync, rmSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { isRecord } from '../core/record.ts'
import { type Runner, RUNNERS } from '../core/runner.ts'
import { WIRED, type Wired } from '../core/terminals.ts'
import { CHANNEL } from '../core/version.ts'
import { SKILL_TARGETS, type SkillTarget } from './agent-skills.ts'
import { writeAtomic } from './edits.ts'
import { type Homes, type StateHome, ttState } from './paths.ts'
import { activePreset, DEFAULT_PRESET, readStartup, type Startup, writeStartup } from './presets.ts'
import { fromTilde, installedPath, toTilde } from './sources.ts'

export const QUESTIONS = ['terminals', 'mode', 'palettes', 'skills'] as const

export type Question = (typeof QUESTIONS)[number]

export interface Installed {
  terminals: Wired[]
  author?: string
  startup?: string
  off?: true
  itermBase?: string
  konsoleBase?: string
  terminalBase?: string
  wtHome?: string
  wtProfile?: string
  marketplaces?: string[]
  updates?: Record<string, boolean>
  colorsMoved?: true
  skills?: SkillTarget[]
  runner?: Runner
  answered?: Question[]
  palettes: string[]
}

export type Standing = { is: 'empty' } | { is: 'off'; startup: string } | { is: 'on'; startup: string }

export function standingOf(state: Installed): Standing {
  const startup = state.startup && state.palettes.includes(state.startup) ? state.startup : state.palettes[0]

  if (startup === undefined) {
    return { is: 'empty' }
  }

  return { is: state.off ? 'off' : 'on', startup }
}

export function startupPalette(state: Installed): string | undefined {
  const standing = standingOf(state)

  return standing.is === 'empty' ? undefined : standing.startup
}

export function rebased(opened: readonly string[], picked: ReadonlySet<string>, now: readonly string[]): Set<string> {
  const was = new Set(opened)

  return new Set([
    ...now.filter((name) => !was.has(name) || picked.has(name)),
    ...[...picked].filter((name) => !was.has(name)),
  ])
}

export function worn(state: Installed): string | undefined {
  const standing = standingOf(state)

  return standing.is === 'on' ? standing.startup : undefined
}

type Optional = Exclude<keyof Installed, 'terminals' | 'palettes'>

const text = (value: unknown) => (typeof value === 'string' && value !== '' ? value : undefined)

const OPTIONAL = {
  author: text,
  startup: text,
  off: (value) => (value ? true : undefined),
  itermBase: text,
  konsoleBase: text,
  terminalBase: text,
  wtHome: text,
  wtProfile: text,
  marketplaces: (value) => (Array.isArray(value) ? value.filter((m): m is string => typeof m === 'string') : undefined),
  updates: (value) =>
    value && typeof value === 'object'
      ? Object.fromEntries(
          Object.entries(value).filter((pair): pair is [string, boolean] => typeof pair[1] === 'boolean'),
        )
      : undefined,
  colorsMoved: (value) => (value ? true : undefined),
  skills: (value) => (Array.isArray(value) ? SKILL_TARGETS.filter((target) => value.includes(target)) : undefined),
  runner: (value) => RUNNERS.find((runner) => runner === value),
  answered: (value) => (Array.isArray(value) ? QUESTIONS.filter((question) => value.includes(question)) : undefined),
} satisfies { [K in Optional]-?: (value: unknown) => Installed[K] }

const HOST = ['itermBase', 'konsoleBase', 'terminalBase', 'wtHome', 'wtProfile', 'colorsMoved', 'runner'] as const

export function hostPath(stateHome: StateHome): string {
  return join(ttState(stateHome), 'host.json')
}

function parsed(path: string): unknown {
  const text = readFileSync(path, 'utf8')

  try {
    return JSON.parse(text)
  } catch {
    throw new Error(`${path} is not valid JSON`)
  }
}

export function hostOf(stateHome: StateHome): Record<string, unknown> {
  try {
    const host: unknown = JSON.parse(readFileSync(hostPath(stateHome), 'utf8'))

    return isRecord(host) ? host : {}
  } catch {
    return {}
  }
}

function withStartup<T extends object>(state: T, start: Startup): T & Startup {
  return { ...state, startup: start.startup, off: start.off }
}

function startupIn(doc: Record<string, unknown>): Startup {
  const startup = text(doc.startup)

  return { ...(startup ? { startup } : {}), ...(doc.off ? { off: true as const } : {}) }
}

export function readInstalled(homes: Homes, home = homedir()): Installed {
  const path = installedPath(homes.configHome)

  if (!existsSync(path)) {
    throw new Error(`nothing installed yet at ${path}, run \`npx ttheme@${CHANNEL} init\` first`)
  }

  const doc = parsed(path)

  if (!isRecord(doc) || !Array.isArray(doc.palettes) || !Array.isArray(doc.terminals)) {
    throw new Error(`${path} has no palettes or terminals`)
  }

  const preset = activePreset(homes)
  const own = preset === DEFAULT_PRESET ? doc : withStartup(doc, readStartup(homes.configHome, preset))
  const both = { ...own, ...hostOf(homes.stateHome) }

  const state: Installed = {
    terminals: doc.terminals.filter((t: unknown): t is Wired => WIRED.some((wired) => wired === t)),
    ...Object.fromEntries(
      Object.entries(OPTIONAL).flatMap(([key, read]) => {
        const value = read(both[key])

        return value === undefined ? [] : [[key, value]]
      }),
    ),
    palettes: doc.palettes.filter((name: unknown): name is string => typeof name === 'string'),
  }

  return state.marketplaces
    ? { ...state, marketplaces: state.marketplaces.map((source) => fromTilde(source, home)) }
    : state
}

function defaultStartup(configHome: string): Startup {
  try {
    const doc: unknown = JSON.parse(readFileSync(installedPath(configHome), 'utf8'))

    return isRecord(doc) ? startupIn(doc) : {}
  } catch {
    return {}
  }
}

export function presetStartup(configHome: string, preset: string): Startup {
  return preset === DEFAULT_PRESET ? defaultStartup(configHome) : readStartup(configHome, preset)
}

export function writeInstalled(homes: Homes, state: Installed, home = homedir()): void {
  const kept = state.marketplaces
    ? { ...state, marketplaces: state.marketplaces.map((source) => toTilde(source, home)) }
    : state

  const preset = activePreset(homes)

  if (preset !== DEFAULT_PRESET) {
    writeStartup(homes.configHome, preset, { startup: state.startup, ...(state.off ? { off: true } : {}) })
  }

  const based = preset === DEFAULT_PRESET ? kept : withStartup(kept, defaultStartup(homes.configHome))
  const own = Object.fromEntries(Object.entries(based).filter(([key]) => !(HOST as readonly string[]).includes(key)))
  const host = Object.fromEntries(Object.entries(based).filter(([key]) => (HOST as readonly string[]).includes(key)))

  writeAtomic(installedPath(homes.configHome), `${JSON.stringify(own, null, 2)}\n`)

  const hostText = `${JSON.stringify(host, null, 2)}\n`

  if (Object.keys(host).length > 0) {
    if (!existsSync(hostPath(homes.stateHome)) || readFileSync(hostPath(homes.stateHome), 'utf8') !== hostText) {
      writeAtomic(hostPath(homes.stateHome), hostText)
    }
  } else {
    rmSync(hostPath(homes.stateHome), { force: true })
  }
}
