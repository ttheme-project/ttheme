import type { PaletteEntry } from '../core/manifest.ts'
import type { Mode } from '../core/mode.ts'
import type { Wired } from '../core/terminals.ts'
import type { Theme } from '../core/theme.ts'
import type { Reload } from '../messages/terminals.ts'
import type { ProfileBackground } from '../pictures/conf.ts'
import type { Host } from '../store/host.ts'
import type { Installed } from '../store/installed.ts'
import type { Homes } from '../store/paths.ts'
import type { Emitter } from './emit/types.ts'

export interface At extends Homes {
  home: string
}

export interface Setup extends At {
  wtHome?: string
  wtProfile?: string
}

export interface Now extends At {
  state: Installed
  startup: string | undefined
  mode: Mode
}

export interface Ctx extends Now {
  entries: PaletteEntry[]
  themes: Theme[]
  looks: Theme[]
  backdrops: ReadonlyMap<string, ProfileBackground>
  host: Host
}

export interface Out {
  write(path: string, content: string, aside?: string): boolean
  place(path: string, content: string): void
  wire(path: string, content: string): void
  note(path: string): void
  remove(path: string): void
  themes(wiring: Wiring): void
  repaint(): void
}

export interface Unwired {
  edits: { file: string; content: string }[]
  removals: string[]
  touches: string[]
}

export interface Moment extends Now {
  host: Host
}

export interface Pointed {
  restart: boolean
  changed?: true
}

export interface Defaults {
  key: 'itermBase' | 'konsoleBase' | 'terminalBase'
  profile(startup: string): string
  base(moment: Moment): Installed
  point(moment: Moment, take: boolean): Pointed | undefined
}

export interface Shelf {
  from: string
  dir(at: At): string
  addressed?: true
  when?(moment: Moment): boolean
}

export interface Wiring {
  id: Wired
  emitter: Emitter
  shelf?: Shelf
  bakes?: true
  covers?: true
  restarts?: true
  givesBack?(at: At): boolean
  running?(host: Host): boolean
  offered(setup: Setup, host: Host): boolean
  present(setup: Setup): boolean
  version?(host: Host): string | undefined
  installs?(setup: Setup): Partial<Installed>
  sync(ctx: Ctx, out: Out): void
  pictures?(ctx: Ctx, out: Out): void
  layer?(ctx: Ctx, host: Host): Record<string, string>
  plan(moment: Moment): string[]
  notes(moment: Moment): string[]
  reload?: Reload
  next?(now: Now, pointed: Pointed): string[]
  unwire(at: At, state: Installed | undefined): Unwired
  release?(moment: Moment): string[]
  defaults?: Defaults
}
