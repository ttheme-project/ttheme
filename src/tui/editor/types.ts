import type { Hex, Oklch } from '../../core/color.ts'
import type { Colors } from '../../core/seeds.ts'
import type { Copied } from '../../messages/clip.ts'
import type { AppliedVersion } from '../../store/applied.ts'
import type { Start } from '../find/attach.ts'
import type { Help } from '../help.ts'

export interface Choice {
  name: string
  colors: Colors
}

export interface Edited {
  colors: Colors
}

export interface Kept {
  at: number | undefined
  original: boolean
  list: Hex[]
}

export interface Found {
  note?: string
  count: number
}

export interface Exports {
  code: (edited: Edited) => string
  toml: (edited: Edited) => string
  command: string
}

export type Menu = 'export' | 'import'

export interface Copying {
  text: string
  told: (how: Copied) => string
}

export interface EditorOptions {
  title: string
  name: string
  colors?: Colors
  tone?: true
  original?: Colors
  against?: string
  notice?: string
  palettes?: Choice[]
  pictures?: number
  exports?: Exports
  decode?: (text: string) => Colors | undefined
  find?: (edited: Edited, start?: Start) => Promise<Found>
  check: (edited: Edited) => string | undefined
  versions?: AppliedVersion[]
  help?: boolean
}

export type Mode = 'seeds' | 'list' | 'tune'

export type Base = Mode | 'inspect'

export type Modal =
  | { readonly kind: 'help'; readonly help: Help }
  | { readonly kind: 'keys' }
  | { readonly kind: 'quit'; readonly focus: QuitAnswer }
  | { readonly kind: 'type'; readonly text: string }
  | { readonly kind: 'open'; readonly filter: string; readonly pick: number }
  | { readonly kind: 'menu'; readonly menu: Menu; readonly entry: number }

export type Layer = Modal['kind'] | 'before' | Base

export type Links = ReadonlyMap<number, Oklch>

export interface Snapshot {
  list: Hex[]
  lch: Oklch[]
  links: Links
}

export interface Step extends Snapshot {
  holds: Map<number, number>
}

export interface Tuning {
  readonly from: Snapshot
  holds: Map<number, number>
  steps: Step[]
  redos: Step[]
  last: string | undefined
}

export const QUIT_ANSWERS = ['yes', 'no', 'keep'] as const

export type QuitAnswer = (typeof QUIT_ANSWERS)[number]
