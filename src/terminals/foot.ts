import { accessSync, constants, existsSync, realpathSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { Mode } from '../core/mode.ts'
import { row } from '../messages/row.ts'
import { editBlock, leftAlone, writeFile } from '../messages/terminals.ts'
import type { Host } from '../store/host.ts'
import { ttTerminals } from '../store/paths.ts'
import { BLOCK, fromHome, GENERATED, MANAGED, modeFor, modeSetting, removeBlock, upsertBlock } from '../store/wiring.ts'
import { pruneThemes, readText, stripped, tilde } from './common.ts'
import { foot as emitter, footSection, footShades } from './emit/foot.ts'
import type { At, Ctx, Moment, Wiring } from './types.ts'

type Env = Record<string, string | undefined>

const LEAST: readonly [number, number] = [1, 26]

const OWN_FOREGROUND = '#ffffff'
const OWN_BACKGROUND = '#242424'

const OWN_ANSI = [
  '#242424',
  '#f62b5a',
  '#47b413',
  '#e3c401',
  '#24acd4',
  '#f2affd',
  '#13c299',
  '#e6e6e6',
  '#616161',
  '#ff4d51',
  '#35d450',
  '#e9e836',
  '#5dc5f8',
  '#feabf2',
  '#24dfc4',
  '#ffffff',
]

const SECTION_MODES = new Map<string, Mode>([
  ['colors-dark', 'dark'],
  ['colors-light', 'light'],
  ['colors', 'dark'],
  ['colors2', 'light'],
])

const INCLUDE = /^include=(.+)$/gm
const DEPTH = 8

export interface FootOwn {
  background: string
  foreground: string
  cursor?: string
  selection?: string
  ansi: string[]
}

export interface FootOwnColors {
  dark: FootOwn
  light: FootOwn
  first: Mode
}

function footDir(at: At): string {
  return join(at.configHome, 'foot')
}

export function footConfig(at: At): string {
  return join(footDir(at), 'foot.ini')
}

function themes(at: At): string {
  return join(footDir(at), 'themes')
}

export function footOwnFile(at: At): string {
  return join(ttTerminals(at.dataHome), 'foot.ini')
}

function pointer(at: At): string {
  const own = footOwnFile(at)

  return fromHome(own, at.home, '~') ?? own
}

export function footSystem(env: Env): string | undefined {
  return (env.XDG_CONFIG_DIRS || '/etc/xdg')
    .split(':')
    .filter((dir) => dir !== '')
    .map((dir) => join(dir, 'foot', 'foot.ini'))
    .find((file) => existsSync(file))
}

export function footVersion(host: Host): readonly [number, number] | undefined {
  const match = /(\d+)\.(\d+)\.\d+/.exec(host.run('foot', ['--version']) ?? '')

  return match ? [Number(match[1]), Number(match[2])] : undefined
}

function tooOld(host: Host): readonly [number, number] | undefined {
  const version = footVersion(host)

  return version && (version[0] < LEAST[0] || (version[0] === LEAST[0] && version[1] < LEAST[1])) ? version : undefined
}

function editable(file: string): boolean {
  if (!existsSync(file)) {
    return true
  }

  try {
    const real = realpathSync(file)
    accessSync(real, constants.W_OK)
    accessSync(dirname(real), constants.W_OK)

    return true
  } catch {
    return false
  }
}

function carried(content: string, own: string): string[] {
  const inside = BLOCK.exec(content)?.[0] ?? ''

  return [...inside.matchAll(INCLUDE)].flatMap(([, path = '']) =>
    path !== own && path.endsWith('/foot/foot.ini') ? [path] : [],
  )
}

export function upsertFootInclude(content: string, own: string, system: string | undefined): string {
  const kept = BLOCK.test(content) ? carried(content, own) : content.trim() === '' && system ? [system] : []

  return upsertBlock(
    content,
    [`# ${MANAGED}`, '[main]', ...kept.map((path) => `include=${path}`), `include=${own}`].join('\n'),
  )
}

function ownText(ctx: Ctx): string {
  const theme = ctx.startup ? ctx.themes.find((t) => t.name === ctx.startup) : undefined

  if (!theme) {
    return `# ${GENERATED}\n`
  }

  const shades = footShades(theme)
  const setting = modeSetting(ctx.configHome)

  if (setting === 'system') {
    return [
      `# ${GENERATED}`,
      `initial-color-theme=${modeFor(ctx.configHome)}`,
      '',
      ...footSection('dark', shades.dark ?? theme),
      ...footSection('light', shades.light ?? theme),
    ].join('\n')
  }

  const shade = shades[setting] ?? theme

  return [`# ${GENERATED}`, '', ...footSection('dark', shade), ...footSection('light', shade)].join('\n')
}

function hexOf(value: string | undefined): string | undefined {
  return value !== undefined && /^[0-9a-fA-F]{6}$/.test(value) ? `#${value.toLowerCase()}` : undefined
}

function fresh(): FootOwn {
  return { background: OWN_BACKGROUND, foreground: OWN_FOREGROUND, ansi: [...OWN_ANSI] }
}

function take(own: FootOwn, key: string, value: string): void {
  const slot = /^(regular|bright)([0-7])$/.exec(key)
  const index = slot ? Number(slot[2]) + (slot[1] === 'bright' ? 8 : 0) : /^\d+$/.test(key) ? Number(key) : undefined
  const color = hexOf(value)

  if (index !== undefined && index < 16 && color) {
    own.ansi[index] = color
  } else if (key === 'foreground' && color) {
    own.foreground = color
  } else if (key === 'background' && color) {
    own.background = color
  } else if (key === 'selection-background' && color) {
    own.selection = color
  } else if (key === 'cursor') {
    const cursor = hexOf(value.split(/\s+/)[1])

    if (cursor) {
      own.cursor = cursor
    }
  }
}

function readOwn(text: string, home: string, seen: Set<string>, colors: FootOwnColors, depth: number): void {
  let section = 'main'

  for (const raw of text.split('\n')) {
    let line = raw.trimStart()

    if (line === '' || line.startsWith('#')) {
      continue
    }

    const comment = line.search(/[ \t]#/)
    line = (comment < 0 ? line : line.slice(0, comment)).trimEnd()

    if (line.startsWith('[')) {
      section = line.endsWith(']') ? line.slice(1, -1) : ''
      continue
    }

    const at = line.indexOf('=')

    if (at < 0) {
      continue
    }

    const key = line.slice(0, at).trim()
    const value = line.slice(at + 1).trim()
    const mode = SECTION_MODES.get(section)

    if (mode) {
      take(colors[mode], key, value)
    } else if (section === 'main' && key === 'initial-color-theme') {
      colors.first = value === 'light' || value === '2' ? 'light' : 'dark'
    } else if (section === 'main' && key === 'include' && depth < DEPTH) {
      const file = value.startsWith('~/') ? join(home, value.slice(2)) : value

      if (file.startsWith('/') && !seen.has(file) && existsSync(file)) {
        seen.add(file)
        readOwn(readText(file), home, seen, colors, depth + 1)
      }
    }
  }
}

export function footOwnColors(at: At, env: Env): FootOwnColors {
  const colors: FootOwnColors = { dark: fresh(), light: fresh(), first: 'dark' }
  const config = footConfig(at)
  const own = pointer(at)

  const text = existsSync(config)
    ? readText(config).replace(BLOCK, (block) =>
        ['[main]', ...carried(block, own).map((path) => `include=${path}`), ''].join('\n'),
      )
    : readText(footSystem(env) ?? '')

  readOwn(text, at.home, new Set([config, footOwnFile(at)]), colors, 0)

  return colors
}

function reads(at: At): boolean {
  const own = new Set([pointer(at), footOwnFile(at)])

  return readText(footConfig(at))
    .split('\n')
    .some((line) => {
      const [key, ...value] = line.split('=')

      return key?.trim() === 'include' && own.has(value.join('=').trim())
    })
}

function ownSpec(own: FootOwn): string {
  return [own.background, own.foreground, own.cursor ?? '-', own.selection ?? '-', ...own.ansi].join(' ')
}

export const foot: Wiring = {
  id: 'foot',
  emitter,
  shelf: { from: 'themes', dir: themes, when: (moment) => !tooOld(moment.host) },
  offered: (_, host) => host.platform !== 'darwin' && host.platform !== 'win32',
  present: (setup) => existsSync(footDir(setup)),
  sync(ctx, out) {
    if (tooOld(ctx.host)) {
      return
    }

    out.write(footOwnFile(ctx), ownText(ctx))
    out.themes(foot)
    pruneThemes(foot, ctx, out)
    const config = footConfig(ctx)

    if (editable(config)) {
      out.wire(config, upsertFootInclude(readText(config), pointer(ctx), footSystem(ctx.host.env)))
    }
  },
  layer(ctx, host) {
    const own = footOwnColors(ctx, host.env)

    return {
      TTHEME_FOOT_WIRED: reads(ctx) ? '1' : '',
      TTHEME_FOOT_OWN_DARK: ownSpec(own.dark),
      TTHEME_FOOT_OWN_LIGHT: ownSpec(own.light),
      TTHEME_FOOT_OWN_FIRST: own.first,
    }
  },
  plan(moment: Moment) {
    return !tooOld(moment.host) && editable(footConfig(moment))
      ? [
          editBlock(tilde(footConfig(moment), moment.home), 'include', 'at its end'),
          writeFile(tilde(footOwnFile(moment), moment.home), 'the startup palette as [colors-dark] and [colors-light]'),
        ]
      : []
  },
  notes(moment: Moment) {
    const config = footConfig(moment)
    const old = tooOld(moment.host)

    if (old) {
      return [
        `foot ${old.join('.')} reads no [colors-dark] or [colors-light], which came in 1.26, so ttheme left ${tilde(config, moment.home)} alone and tabs still change through the shell`,
      ]
    }

    return editable(config)
      ? []
      : [
          leftAlone(
            tilde(config, moment.home),
            'cannot be written, such as by a config manager',
            `add \`include=${pointer(moment)}\` under [main] at its end to open with ttheme's`,
          ),
        ]
  },
  next: () => [row('foot', 'New windows read it as they open, and a `foot --server` once it restarts')],
  unwire: (at) => ({
    edits: stripped(footConfig(at), removeBlock),
    removals: existsSync(footOwnFile(at)) ? [footOwnFile(at)] : [],
    touches: [],
  }),
}
