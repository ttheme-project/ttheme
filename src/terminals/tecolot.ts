import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { type Mode, MODES } from '../core/mode.ts'
import { isRecord, listAt, recordAt, textAt } from '../core/record.ts'
import { owned } from '../core/theme.ts'
import { row } from '../messages/row.ts'
import { writeFile } from '../messages/terminals.ts'
import type { Host } from '../store/host.ts'
import { ttTerminals } from '../store/paths.ts'
import { modeSetting } from '../store/wiring.ts'
import { pruneThemes, startupShade, tilde } from './common.ts'
import { tecolot as emitter, tecolotTheme } from './emit/tecolot.ts'
import type { At, Ctx, Wiring } from './types.ts'

const NAME = 'ttheme'
const STABLE = 'com.tirania.Tecolot'
const PREVIEW = 'com.tirania.Tecolot.preview'
const PANES = { light: 'Light Mode', dark: 'Dark Mode' } as const
const DEFAULTS = { light: 'Apple System Colors Light', dark: 'SwiftTerm' } as const
const HEX = /^#[\da-f]{6}(?:[\da-f]{2})?$/i
const PROFILE_ID = /^[\da-f-]{36}$/i

export interface TecolotTheme {
  name: string
  ansi: string[]
  foreground: string
  background: string
  cursor?: string
  cursorText?: string
  selectionBackground?: string
  selectionText?: string
}

type Own = Partial<Record<Mode, TecolotTheme>>

function support(at: At, id: string): string {
  return join(at.home, 'Library', 'Application Support', id)
}

export function tecolotDir(at: At): string {
  return !existsSync(support(at, STABLE)) && existsSync(support(at, PREVIEW))
    ? support(at, PREVIEW)
    : support(at, STABLE)
}

function themes(at: At): string {
  return join(tecolotDir(at), 'Themes')
}

export function tecolotSlot(at: At, slot: Mode): string {
  return join(themes(at), `${NAME}.${slot}.json`)
}

export function tecolotSlotName(slot: Mode): string {
  return `${NAME} ${slot}`
}

export function tecolotOwnFile(at: At, slot: Mode): string {
  return join(ttTerminals(at.dataHome), `tecolot.${slot}.json`)
}

function slots(at: At): string[] {
  return MODES.map((slot) => tecolotSlot(at, slot)).filter((file) => existsSync(file))
}

function color(value: string | undefined): string | undefined {
  return value && HEX.test(value) ? value.slice(0, 7).toLowerCase() : undefined
}

export function tecolotThemeAt(path: string): TecolotTheme | undefined {
  try {
    const doc: unknown = JSON.parse(readFileSync(path, 'utf8'))
    const theme = recordAt(doc, 'theme') ?? (isRecord(doc) ? doc : undefined)
    const name = textAt(theme, 'name')
    const foreground = color(textAt(theme, 'foreground'))
    const background = color(textAt(theme, 'background'))
    const ansi = listAt(theme, 'ansi').flatMap((value) => color(String(value)) ?? [])
    const cursor = color(textAt(theme, 'cursor'))
    const cursorText = color(textAt(theme, 'cursorText'))
    const selectionBackground = color(textAt(theme, 'selectionBackground'))
    const selectionText = color(textAt(theme, 'selectionText'))

    return name && foreground && background && ansi.length === 16
      ? {
          name,
          ansi,
          foreground,
          background,
          ...(cursor ? { cursor } : {}),
          ...(cursorText ? { cursorText } : {}),
          ...(selectionBackground ? { selectionBackground } : {}),
          ...(selectionText ? { selectionText } : {}),
        }
      : undefined
  } catch {
    return undefined
  }
}

function ours(name: string): boolean {
  return MODES.some((slot) => tecolotSlotName(slot) === name) || name.startsWith(`${NAME}: `)
}

function picked(at: At): Record<Mode, string> {
  const dir = tecolotDir(at)

  try {
    const store: unknown = JSON.parse(readFileSync(join(dir, 'store.json'), 'utf8'))
    const id = textAt(store, 'defaultProfileID')

    if (!id || !PROFILE_ID.test(id)) {
      return DEFAULTS
    }

    const doc: unknown = JSON.parse(readFileSync(join(dir, 'Profiles', `${id}.json`), 'utf8'))
    const profile = recordAt(doc, 'profile')
    const light = textAt(profile, 'themeName')

    return light ? { light, dark: textAt(profile, 'darkThemeName') ?? light } : DEFAULTS
  } catch {
    return DEFAULTS
  }
}

function slug(name: string): string {
  return name
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{N}]+/gu, '-')
    .replaceAll(/^-+|-+$/g, '')
}

function named(dir: string, name: string, skip: (file: string) => boolean = () => false): TecolotTheme | undefined {
  if (!existsSync(dir)) {
    return undefined
  }

  const guess = tecolotThemeAt(join(dir, `${slug(name)}.json`))

  if (guess?.name === name) {
    return guess
  }

  for (const file of readdirSync(dir)) {
    const theme = file.endsWith('.json') && !skip(file) ? tecolotThemeAt(join(dir, file)) : undefined

    if (theme?.name === name) {
      return theme
    }
  }

  return undefined
}

function found(at: At, host: Host, name: string, was: TecolotTheme | undefined): TecolotTheme | undefined {
  const user = named(themes(at), name, (file) => file.startsWith(owned('')) || file.startsWith(`${NAME}.`))

  if (user) {
    return user
  }

  if (was?.name === name) {
    return was
  }

  const resources = host.env.TECOLOT_RESOURCES_DIR
  const inside = resources ? named(join(resources, 'Themes'), name) : undefined

  if (inside) {
    return inside
  }

  const apps = host.run('mdfind', [
    `kMDItemCFBundleIdentifier == "${STABLE}" || kMDItemCFBundleIdentifier == "${PREVIEW}"`,
  ])

  return (apps ?? '')
    .split('\n')
    .filter((app) => app.endsWith('.app'))
    .reduce<TecolotTheme | undefined>(
      (hit, app) => hit ?? named(join(app, 'Contents', 'Resources', 'Themes'), name),
      undefined,
    )
}

function kept(at: At): Own {
  const mine: Own = {}

  for (const slot of MODES) {
    const theme = tecolotThemeAt(tecolotOwnFile(at, slot))

    if (theme) {
      mine[slot] = theme
    }
  }

  return mine
}

const owns = new WeakMap<Ctx, Own>()

function own(ctx: Ctx): Own {
  const known = owns.get(ctx)

  if (known) {
    return known
  }

  const was = kept(ctx)
  const now = picked(ctx)
  const mine: Own = {}

  for (const slot of MODES) {
    const theme = (ours(now[slot]) ? undefined : found(ctx, ctx.host, now[slot], was[slot])) ?? was[slot]

    if (theme) {
      mine[slot] = theme
    }
  }

  owns.set(ctx, mine)

  return mine
}

function ownSpec(theme: TecolotTheme | undefined): string {
  return theme
    ? [
        theme.background,
        theme.foreground,
        theme.cursor ?? theme.foreground,
        theme.selectionBackground ?? theme.foreground,
        ...theme.ansi,
      ].join(' ')
    : ''
}

function ownTheme(slot: Mode, theme: TecolotTheme): string {
  return `${JSON.stringify({ version: 1, theme: { ...theme, name: tecolotSlotName(slot) } }, null, 2)}\n`
}

export const tecolot: Wiring = {
  id: 'tecolot',
  emitter,
  shelf: { from: 'Themes', dir: themes },
  restarts: true,
  givesBack: (at) => MODES.every((slot) => kept(at)[slot] !== undefined),
  offered: (_, host) => host.platform === 'darwin',
  present: (setup) => existsSync(support(setup, STABLE)) || existsSync(support(setup, PREVIEW)),
  sync(ctx, out) {
    out.themes(tecolot)
    pruneThemes(tecolot, ctx, out)
    const setting = modeSetting(ctx)
    const mine = own(ctx)

    for (const slot of MODES) {
      const shade = startupShade(ctx, setting === 'system' ? slot : setting)
      const theme = mine[slot]

      if (theme) {
        out.write(tecolotOwnFile(ctx, slot), `${JSON.stringify({ version: 1, theme }, null, 2)}\n`)
      }

      if (shade) {
        out.write(tecolotSlot(ctx, slot), tecolotTheme(tecolotSlotName(slot), shade))
      } else if (theme) {
        out.write(tecolotSlot(ctx, slot), ownTheme(slot, theme))
      }
    }
  },
  layer(ctx) {
    const mine = own(ctx)

    return { TTHEME_TECOLOT_OWN_LIGHT: ownSpec(mine.light), TTHEME_TECOLOT_OWN_DARK: ownSpec(mine.dark) }
  },
  plan: (now) =>
    MODES.map((slot) =>
      writeFile(tilde(tecolotSlot(now, slot), now.home), `a theme "${tecolotSlotName(slot)}" for ${PANES[slot]}`),
    ),
  notes: () => [],
  reload: { how: 'restart', what: 'themes' },
  next: (now) =>
    now.startup
      ? [
          row(
            'Tecolot themes',
            `Pick "${tecolotSlotName('light')}" for Light Mode and "${tecolotSlotName('dark')}" for Dark Mode in Settings › Profiles › Appearance`,
          ),
        ]
      : [],
  unwire: (at) => ({
    edits: [],
    removals: [...slots(at), ...MODES.map((slot) => tecolotOwnFile(at, slot)).filter((file) => existsSync(file))],
    touches: [],
  }),
  release(moment) {
    const mine = kept(moment)

    const again =
      mine.light && mine.dark
        ? `pick "${mine.light.name}" for Light Mode and "${mine.dark.name}" for Dark Mode again`
        : 'pick others'

    return slots(moment).length > 0
      ? [
          `Took the themes "${tecolotSlotName('light')}" and "${tecolotSlotName('dark')}" out of Tecolot: ${again} in its Settings › Profiles › Appearance`,
        ]
      : []
  },
}
