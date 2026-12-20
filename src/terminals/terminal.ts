import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import type { PaletteEntry } from '../core/manifest.ts'
import { MODES, type Setting, SETTINGS } from '../core/mode.ts'
import { need } from '../core/need.ts'
import {
  ambiguous,
  answering,
  detectTerminal,
  type Fits,
  isKnown,
  isWired,
  type Terminal,
  terminalName,
  type Traits,
  traitsAt,
  traitsIn,
  traitsOf,
  type Wired,
} from '../core/terminals.ts'
import { owned } from '../core/theme.ts'
import { mark } from '../core/trace.ts'
import type { Cell, Padding } from '../pictures/stage.ts'
import { portalAppearance, portalStates } from '../store/appearance.ts'
import { writeAtomic } from '../store/edits.ts'
import type { Host } from '../store/host.ts'
import { configHome, dataHome, homesOf } from '../store/paths.ts'
import { settingValue } from '../store/wiring.ts'
import { type SchemeColors, schemeLines } from './emit/konsole.ts'
import { ghosttyPadding } from './ghostty.ts'
import {
  askTerminalName,
  colorless,
  paletteOsc,
  queryTerminalColors,
  restoreOsc,
  schemeOsc,
  SLOT_CODES,
  specColors,
  type Texts,
} from './osc.ts'
import type { At } from './types.ts'
import { wtTabOwned } from './windows-terminal.ts'

type Env = Record<string, string | undefined>

export function tabsOnlyName(terminal: Terminal): string | undefined {
  return isKnown(terminal) && !isWired(terminal) ? terminalName(terminal) : undefined
}

function iniValue(text: string, group: string, key: string): string | undefined {
  let at = ''

  for (const line of text.split('\n')) {
    const trimmed = line.trim()

    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      at = trimmed.slice(1, -1)
    } else if (at === group && trimmed.startsWith(`${key}=`)) {
      return trimmed.slice(key.length + 1)
    }
  }

  return undefined
}

function konsoleLinks(env: Env): boolean {
  const rc = join(configHome(env), 'konsolerc')
  let file = existsSync(rc) ? iniValue(readFileSync(rc, 'utf8'), 'Desktop Entry', 'DefaultProfile') : undefined

  for (let depth = 0; depth < 8 && file && file !== 'FALLBACK/'; depth++) {
    const name = file.endsWith('.profile') ? file : `${file}.profile`

    const path = konsoleDirs(env)
      .map((dir) => join(dir, name))
      .find((candidate) => existsSync(candidate))

    if (!path) {
      return false
    }

    const text = readFileSync(path, 'utf8')
    const allow = iniValue(text, 'Interaction Options', 'AllowEscapedLinks')

    if (allow !== undefined) {
      return allow === 'true'
    }

    file = iniValue(text, 'General', 'Parent')
  }

  return false
}

export function linkable(env: Env): boolean {
  const terminal = detectTerminal(env)

  return terminal === 'konsole' ? konsoleLinks(env) : traitsIn(terminal, env).links
}

export function previewsPictures(env: Env, wired: readonly string[]): boolean {
  const terminal = detectTerminal(env)
  const traits = traitsIn(terminal, env)

  return traits.previews && !env.TMUX && (!traits.views || wired.includes(terminal))
}

export function cropsInBands(env: Env): boolean {
  return !traitsAt(env).crops
}

export function readsFiles(env: Env): boolean {
  return traitsAt(env).files
}

export function layersUnderCells(env: Env): boolean {
  return traitsAt(env).layers
}

export function movesPlacements(env: Env): boolean {
  return traitsAt(env).moves
}

export function wipesPlacements(env: Env): boolean {
  return traitsAt(env).wipes === true
}

export function viewsInWindow(env: Env): boolean {
  return traitsAt(env).views === true
}

export function fitsIn(env: Env): Fits | undefined {
  return traitsAt(env).fits
}

const PROBE_ID = 2 ** 31 - 40

export function reachProbe(env: Env): string {
  return traitsAt(env).pads && !env.TMUX
    ? `\x1b_Ga=t,f=24,s=1,v=1,i=${PROBE_ID},q=2;AAAA\x1b\\\x1b_Ga=p,i=${PROBE_ID},p=9,P=999998,Q=1,C=1,q=1\x1b\\\x1b_Ga=d,d=I,i=${PROBE_ID},q=2\x1b\\`
    : ''
}

export function paddingIn(env: Env, at: At, cell: Cell): Padding | undefined {
  return traitsAt(env).pads ? ghosttyPadding(at, cell) : undefined
}

export function viewVar(view: string): string {
  return `\x1b]1337;SetUserVar=ttheme_view=${Buffer.from(view).toString('base64')}\x07`
}

export const CLEAR = '\x1b[H\x1b[K\x1b[2H\x1b[J\x1b[H'

export interface Live {
  slots: readonly number[]
  paint(entry: PaletteEntry): string
  wear(entry: PaletteEntry, wired: readonly string[]): string | undefined
  saved(look?: string): Promise<Map<string, string>>
  restore(saved: ReadonlyMap<string, string>): string
  stop?(): void
}

export const SETTLE_MS = 120
const SLICE = 4
const PACE_MS = 40

function itermProfileOf(env: Env): string | undefined {
  const shown = env.TTHEME_ITERM_SHOWN

  return env.TTHEME_ITERM_SWITCH === '1' && env.TTHEME_ITERM_DYED === '0' && shown ? `ttheme: ${shown}` : undefined
}

function textsOf(env: Env, traits: Traits): Texts {
  const { tabs } = traits

  const tabbed =
    tabs !== undefined &&
    settingValue(homesOf(env), 'TTHEME_TAB_COLOR') !== 'off' &&
    !(tabs === 'frame' && wtTabOwned(env))

  return { selects: true, cursorText: true, ...(tabs && tabbed ? { tabs } : {}) }
}

function itermLive(env: Env, write: (text: string) => void): Live {
  const traits = traitsIn('iterm2', env)
  const texts = textsOf(env, traits)
  const slots = traits.repaint ?? []
  const rest = [...SLOT_CODES.keys()].filter((slot) => !slots.includes(slot))
  const sent = new Set(slots)
  const profile = itermProfileOf(env)
  let timers: ReturnType<typeof setTimeout>[] = []

  const stop = () => {
    for (const timer of timers) {
      clearTimeout(timer)
    }

    timers = []
  }

  return {
    slots,
    paint(entry) {
      stop()

      for (let at = 0; at < rest.length; at += SLICE) {
        const part = rest.slice(at, at + SLICE)

        const timer = setTimeout(
          () => {
            for (const slot of part) {
              sent.add(slot)
            }

            write(paletteOsc(entry, part, texts))
          },
          SETTLE_MS + (at / SLICE) * PACE_MS,
        )

        timer.unref?.()
        timers.push(timer)
      }

      return paletteOsc(entry, slots, texts)
    },
    wear: (entry) => paletteOsc(entry, undefined, texts),
    saved: async (look) =>
      look !== undefined ? specColors(look) : env.TTHEME_PAINTED ? queryTerminalColors() : new Map(),
    restore(saved) {
      stop()
      const codes = SLOT_CODES.filter((_, slot) => sent.has(slot))

      return profile
        ? `\x1b[?2026h${restoreOsc(new Map(), codes, false, texts)}\x1b]1337;SetProfile=${profile}\x07\x1b[?2026l`
        : restoreOsc(saved, codes, false, texts)
    },
    stop,
  }
}

const KONSOLE_VIEWS = 3

function konsoleColors(background: string, foreground: string, cursor: string): string {
  return `${background === '-' ? '' : `\x1b]11;${background}\x1b\\`}\x1b]10;${foreground}\x1b\\\x1b]50;CustomCursorColor=${cursor}\x07`
}

function konsoleBusLive(env: Env, look: string): Live {
  const call = (method: string, ...args: string[]): string | undefined => {
    const service = env.KONSOLE_DBUS_SERVICE
    const session = env.KONSOLE_DBUS_SESSION

    if (!service || !session || !/^\/Sessions\/\d+$/.test(session)) {
      return undefined
    }

    const done = spawnSync(
      'dbus-send',
      [
        '--session',
        '--print-reply',
        '--reply-timeout=1000',
        `--dest=${service}`,
        session,
        `org.kde.konsole.Session.${method}`,
        ...args,
      ],
      { encoding: 'utf8' },
    )

    return done.stdout ?? undefined
  }

  const profile = (name: string) => {
    const named = name || /string "(.*)"/.exec(call('profile') ?? '')?.[1]

    if (named) {
      call('setProfile', `string:${named}`)
    }
  }

  const shown = (text: string) => {
    const fields = new Map(
      text.split(';').flatMap((part): [string, string][] => {
        const at = part.indexOf('=')

        return at > 0 ? [[part.slice(0, at), part.slice(at + 1)]] : []
      }),
    )

    const name = fields.get('Profile')

    if (name !== undefined) {
      profile(name)
    }

    const hex = (key: string) => {
      const value = fields.get(key)

      return value && /^#[0-9a-f]{6}$/i.test(value) ? value : undefined
    }

    const background = hex('Background')
    const foreground = hex('Foreground')
    const cursor = hex('CustomCursorColor')

    return [
      background ? `\x1b]11;${background}\x1b\\` : '',
      foreground ? `\x1b]10;${foreground}\x1b\\` : '',
      cursor ? `\x1b]50;CustomCursorColor=${cursor}\x07` : '',
    ].join('')
  }

  return {
    slots: [],
    paint: (entry) => konsoleColors(entry.background, entry.foreground, entry.cursor),
    wear: (entry, wired) => {
      if (!wired.includes('konsole')) {
        return undefined
      }

      profile(`ttheme: ${entry.name}`)

      return konsoleColors(entry.background, entry.foreground, entry.cursor)
    },
    saved: async () => new Map(),
    restore: () => shown(look),
  }
}

const WALLPAPER = /^(Wallpaper|FillStyle|Anchor|WallpaperOpacity|WallpaperFlipType)=/

function konsoleDirs(env: Env): string[] {
  return [dataHome(env), ...(env.XDG_DATA_DIRS || '/usr/local/share:/usr/share').split(':')].map((dir) =>
    join(dir, 'konsole'),
  )
}

function wallpaperOf(dirs: readonly string[], look: string): string[] {
  const scheme = /(?:^|;)ColorScheme=([^;]+)/.exec(look)?.[1]
  const file = scheme && dirs.map((dir) => join(dir, `${scheme}.colorscheme`)).find((path) => existsSync(path))

  if (!file) {
    return ['Wallpaper=']
  }

  const lines = readFileSync(file, 'utf8').split('\n')
  const at = lines.findIndex((line) => line.trim() === '[General]')
  const end = lines.findIndex((line, i) => i > at && line.trimStart().startsWith('['))
  const general = at < 0 ? [] : lines.slice(at + 1, end < 0 ? undefined : end).filter((line) => WALLPAPER.test(line))

  return general.length > 0 ? general : ['Wallpaper=']
}

function konsoleLive(env: Env, look: string): Live {
  const dirs = konsoleDirs(env)
  const dir = need(dirs[0], 'a Konsole color scheme folder')
  const general = wallpaperOf(dirs, look)
  const views: string[] = []

  const show = (name: string, colors: SchemeColors, cursor: string) => {
    const text = schemeLines(colors, `ttheme: ${name}`, general).join('\n')
    const scheme = `${owned('view')}.${createHash('sha1').update(text).digest('hex').slice(0, 10)}`
    const file = join(dir, `${scheme}.colorscheme`)

    if (!existsSync(file)) {
      writeAtomic(file, text)
    }

    if (!views.includes(file)) {
      views.push(file)
    }

    for (const old of views.splice(0, Math.max(0, views.length - KONSOLE_VIEWS))) {
      rmSync(old, { force: true })
    }

    return schemeOsc(scheme, cursor)
  }

  const sweep = () => {
    for (const file of views.splice(0)) {
      rmSync(file, { force: true })
    }
  }

  return {
    slots: [],
    paint: (entry) => show(entry.name, entry, entry.cursor),
    wear: (entry, wired) => (wired.includes('konsole') ? schemeOsc(owned(entry.name), entry.cursor) : undefined),
    saved: async () => new Map(),
    restore: () => {
      sweep()

      return `\x1b]50;${look}\x07`
    },
    stop: sweep,
  }
}

export function sendColors(text: string): void {
  process.stdout.write(text)

  if (text) {
    mark('osc.write')
  }
}

export function livePaint(env: Env, tty: boolean, write: (text: string) => void = sendColors): Live | undefined {
  const terminal = detectTerminal(env)
  const traits = traitsIn(terminal, env)

  if (!tty || colorless(env) || env.TMUX || !traits.paints) {
    return undefined
  }

  if (terminal === 'iterm2') {
    return itermLive(env, write)
  }

  if (terminal === 'konsole' && env.TTHEME_KONSOLE_LOOK) {
    return traits.bus ? konsoleBusLive(env, env.TTHEME_KONSOLE_LOOK) : konsoleLive(env, env.TTHEME_KONSOLE_LOOK)
  }

  const slots = traits.repaint ?? [...SLOT_CODES.keys()]
  const codes = SLOT_CODES.filter((_, slot) => slots.includes(slot))
  const texts = textsOf(env, traits)

  return {
    slots,
    paint: (entry) => paletteOsc(entry, slots, texts),
    wear: (entry, wired) =>
      !traits.schemes
        ? paletteOsc(entry, undefined, texts)
        : wired.includes(terminal)
          ? schemeOsc(owned(entry.name), entry.cursor)
          : undefined,
    saved: async (look) =>
      look !== undefined
        ? specColors(look)
        : env.TTHEME_PAINTED || traits.resetless
          ? queryTerminalColors(codes)
          : new Map(),
    restore: (saved) => restoreOsc(saved, codes, traits.hex === true, texts),
  }
}

export function settingsFor(terminals: readonly Wired[], host?: Host): readonly Setting[] {
  return terminals.some((terminal) => traitsOf(terminal).appears !== undefined) ||
    (host !== undefined && portalAppearance(host) !== undefined)
    ? SETTINGS
    : MODES
}

export function startsSystem(terminals: readonly Wired[], host: Host): boolean {
  return terminals.some((terminal) => traitsOf(terminal).appears !== undefined) || portalStates(host)
}

export async function settleTerminal(env: Env = process.env): Promise<void> {
  if (env.TTHEME_ADAPTER || !ambiguous(env) || !process.stdin.isTTY || !process.stdout.isTTY) {
    return
  }

  const reply = await askTerminalName()
  const engine = reply === undefined ? undefined : answering(env, reply)

  if (engine !== undefined) {
    env.TTHEME_ADAPTER = engine
  }
}
