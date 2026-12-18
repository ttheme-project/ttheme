import type { Readable, Writable } from 'node:stream'
import type { Hex } from '../../core/color.ts'
import type { AnswerSpot } from '../bar.ts'
import type { HelpSpot } from '../help.ts'
import type { HubSpot, HubTab } from '../hub.ts'
import type { ReleaseLine } from '../notice.ts'
import { type KeySpot, spotGuard } from '../zones.ts'
import type { Effect, Name, PresetRow, Section } from './fields.ts'
import type { ChoiceSpot } from './panel.ts'

export interface Report {
  say(line: string): void
  status(text: string): void
}

export interface Saved {
  written: boolean
  note?: string
  paths?: readonly string[]
}

export interface ConfigIo {
  save(pairs: readonly [Name, string][], effects: ReadonlySet<Effect>, report: Report): Promise<Saved>
}

export interface PresetsIo {
  rows(): readonly PresetRow[]
  check(typed: string): string | undefined
  use(name: string, report: Report): Promise<Saved>
  drop(name: string): Saved
}

export interface ConfigOptions {
  modes: readonly string[]
  saved: (name: Name) => string | undefined
  held?: readonly string[]
  env?: Record<string, string | undefined>
  path: string
  presetPath?: string
  io: ConfigIo
  presets?: PresetsIo
  hub?: HubTab
  from?: HubTab
  mark?: readonly Hex[]
  release?: () => ReleaseLine
  color?: boolean
  owns?: boolean
  input?: Readable
  output?: Writable
}

export interface SettingSpot {
  kind: 'setting'
  at: number
}

export interface SectionSpot {
  kind: 'section'
  section: Section
}

export type Spot =
  SettingSpot | SectionSpot | ChoiceSpot | KeySpot | AnswerSpot | HubSpot | HelpSpot | { kind: 'page'; step: number }

export const isSpot = spotGuard<Spot>({
  setting: true,
  section: true,
  choice: true,
  key: true,
  answer: true,
  hub: true,
  topic: true,
  help: true,
  page: true,
})
