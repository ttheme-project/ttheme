import { existsSync, readdirSync, readFileSync, renameSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { isRecord, textAt } from '../core/record.ts'
import { writeAtomic } from './edits.ts'
import { type Homes, ttState } from './paths.ts'

export const DEFAULT_PRESET = 'default'

const NAME = /^[a-z0-9][a-z0-9_-]{0,31}$/

const CONFIG_FILE = 'config.zsh'

const PINS_FILE = 'pins'

const STARTUP_FILE = 'startup.json'

export type PresetHomes = Pick<Homes, 'configHome' | 'stateHome'>

export interface Startup {
  startup?: string
  off?: true
}

export function isPresetName(name: string): boolean {
  return NAME.test(name)
}

function ttConfig(configHome: string): string {
  return join(configHome, 'ttheme')
}

export function presetsDir(configHome: string): string {
  return join(ttConfig(configHome), 'presets')
}

export function presetDir(configHome: string, preset: string): string {
  return preset === DEFAULT_PRESET ? ttConfig(configHome) : join(presetsDir(configHome), preset)
}

export function activePath(stateHome: Homes['stateHome']): string {
  return join(ttState(stateHome), 'preset')
}

function switchPath(stateHome: Homes['stateHome']): string {
  return join(ttState(stateHome), 'preset.was')
}

function isDir(path: string): boolean {
  try {
    return statSync(path).isDirectory()
  } catch {
    return false
  }
}

export function presetNames(configHome: string): string[] {
  let names: string[] = []

  try {
    names = readdirSync(presetsDir(configHome))
  } catch {}

  const own = names
    .filter((name) => name !== DEFAULT_PRESET && isPresetName(name) && isDir(join(presetsDir(configHome), name)))
    .toSorted()

  return [DEFAULT_PRESET, ...own]
}

export function hasPreset(configHome: string, preset: string): boolean {
  return preset === DEFAULT_PRESET || (isPresetName(preset) && isDir(presetDir(configHome, preset)))
}

export function activePreset(homes: PresetHomes): string {
  let name = ''

  try {
    name = readFileSync(activePath(homes.stateHome), 'utf8').trim()
  } catch {}

  return isPresetName(name) && hasPreset(homes.configHome, name) ? name : DEFAULT_PRESET
}

export function configPath(homes: PresetHomes, preset?: string): string {
  return join(presetDir(homes.configHome, preset ?? activePreset(homes)), CONFIG_FILE)
}

export function pinsPath(homes: PresetHomes, preset?: string): string {
  return join(presetDir(homes.configHome, preset ?? activePreset(homes)), PINS_FILE)
}

export function startupPath(configHome: string, preset: string): string {
  return join(presetDir(configHome, preset), STARTUP_FILE)
}

export function readStartup(configHome: string, preset: string): Startup {
  let doc: unknown

  try {
    doc = JSON.parse(readFileSync(startupPath(configHome, preset), 'utf8'))
  } catch {
    return {}
  }

  const startup = textAt(doc, 'startup')

  return {
    ...(startup ? { startup } : {}),
    ...(isRecord(doc) && doc.off === true ? { off: true as const } : {}),
  }
}

function startupText(start: Startup): string {
  const doc = {
    ...(start.startup ? { startup: start.startup } : {}),
    ...(start.off ? { off: true } : {}),
  }

  return `${JSON.stringify(doc, null, 2)}\n`
}

export function writeStartup(configHome: string, preset: string, start: Startup): void {
  const text = startupText(start)
  const path = startupPath(configHome, preset)

  if (!existsSync(path) || readFileSync(path, 'utf8') !== text) {
    writeAtomic(path, text)
  }
}

export function makePreset(
  homes: PresetHomes,
  preset: string,
  start: Startup,
  config: string,
  from = activePreset(homes),
): void {
  const pins = pinsPath(homes, from)
  const making = join(presetsDir(homes.configHome), `.${preset}.${process.pid}`)
  rmSync(making, { recursive: true, force: true })

  try {
    writeAtomic(join(making, CONFIG_FILE), config)

    if (existsSync(pins)) {
      writeAtomic(join(making, PINS_FILE), readFileSync(pins))
    }

    writeAtomic(join(making, STARTUP_FILE), startupText(start))
    renameSync(making, presetDir(homes.configHome, preset))
  } catch (error) {
    rmSync(making, { recursive: true, force: true })
    throw error
  }
}

export function switchingFrom(homes: PresetHomes): string | undefined {
  let name: string

  try {
    name = readFileSync(switchPath(homes.stateHome), 'utf8').trim()
  } catch {
    return undefined
  }

  return isPresetName(name) && hasPreset(homes.configHome, name) ? name : DEFAULT_PRESET
}

export function beginSwitch(homes: PresetHomes, from: string): void {
  writeAtomic(switchPath(homes.stateHome), `${from}\n`)
}

export function endSwitch(homes: PresetHomes): void {
  rmSync(switchPath(homes.stateHome), { force: true })
}

export function usePreset(homes: PresetHomes, preset: string): void {
  const path = activePath(homes.stateHome)

  if (preset === DEFAULT_PRESET) {
    rmSync(path, { force: true })
  } else {
    writeAtomic(path, `${preset}\n`)
  }
}

export function dropPreset(homes: PresetHomes, preset: string): void {
  if (preset === DEFAULT_PRESET || preset === activePreset(homes) || !isPresetName(preset)) {
    throw new Error(`refusing to delete preset ${preset}`)
  }

  rmSync(presetDir(homes.configHome, preset), { recursive: true, force: true })
}
