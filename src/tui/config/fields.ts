import { SITES } from '../../core/booru-sites.ts'
import type { When } from '../../messages/tui/config.ts'
import * as say from '../../messages/tui/config.ts'
import { DEFAULT_PRESET } from '../../store/presets.ts'
import { CONFIG_SETTINGS } from '../../store/wiring.ts'
import { EVERY_SETTING as FIND_SETTINGS, initial, SETTINGS as FIND_PANEL } from '../find/settings.ts'
import type { Setting as FindSetting } from '../find/types.ts'

export type Setting = keyof typeof CONFIG_SETTINGS

export const PRESET = 'TTHEME_PRESET'

export const NEW_PRESET = '+'

export type Name = Setting | typeof PRESET

export interface PresetRow {
  name: string
  summary: string
}

export interface Presets {
  rows: readonly PresetRow[]
  check(typed: string): string | undefined
}

export type Kind = 'switch' | 'choice' | 'multi' | 'number' | 'text'

export type Section =
  'general' | 'appearance' | 'interface' | 'network' | 'sites' | 'filters' | 'quality' | 'results' | 'advanced'

export const SECTIONS: readonly Section[] = [
  'general',
  'appearance',
  'interface',
  'network',
  'sites',
  'filters',
  'quality',
  'results',
  'advanced',
]

export const FIND_SECTIONS: ReadonlySet<Section> = new Set(['sites', 'filters', 'quality', 'results'])

const SECTION_OF: Record<Name, Section> = {
  TTHEME_PRESET: 'general',
  TTHEME_TAB_PALETTE: 'general',
  TTHEME_ANNOUNCE: 'general',
  TTHEME_AUTO_UPDATE: 'general',
  TTHEME_MODE: 'appearance',
  TTHEME_TAB_COLOR: 'appearance',
  TTHEME_BG: 'appearance',
  TTHEME_BG_BLUR: 'appearance',
  TTHEME_BG_STICKER: 'appearance',
  TTHEME_BG_COLORS: 'appearance',
  TTHEME_GROUP: 'interface',
  TTHEME_SORT: 'interface',
  TTHEME_FX: 'interface',
  TTHEME_HELP_BOX: 'interface',
  TTHEME_KEYS: 'interface',
  TTHEME_MOUSE: 'interface',
  TTHEME_MARKETPLACE_LOOKUP: 'network',
  TTHEME_NAME_LOOKUP: 'network',
  TTHEME_FIND_SITES: 'sites',
  TTHEME_FIND_DANBOORU_USER: 'sites',
  TTHEME_FIND_RATING: 'filters',
  TTHEME_FIND_BLOCK: 'filters',
  TTHEME_FIND_HIDE: 'filters',
  TTHEME_FIND_HIDE_TAGS: 'filters',
  TTHEME_FIND_SOLO: 'filters',
  TTHEME_FIND_MIN_SCORE: 'quality',
  TTHEME_FIND_MIN_SIZE: 'quality',
  TTHEME_FIND_PNG: 'quality',
  TTHEME_FIND_ORDER: 'results',
  TTHEME_FIND_POSTS: 'results',
  TTHEME_FIND_SETS: 'results',
  TTHEME_FIND_REMOVE_BG: 'results',
  TTHEME_FIND_HOSTS: 'advanced',
  TTHEME_FIND_CUTOUTS: 'advanced',
}

export type Effect = 'sync' | 'redraw'

export interface Choice {
  value: string
  label: string
  note?: string
}

export interface Field {
  name: Name
  section: Section
  label: string
  kind: Kind
  about: string
  when: When
  choices: readonly Choice[]
  none?: string
  effect?: Effect
  read(raw: string | undefined): string
  check?(typed: string): string | undefined
  accept?(ch: string): boolean
}

type Made = Omit<Field, 'section'>

const BLUR_MOST = 8

const SWITCHES = new Set(['on off', 'off on', '1 0'])

function isSetting(name: string): name is Setting {
  return Object.hasOwn(CONFIG_SETTINGS, name)
}

function isName(name: string): name is Name {
  return name === PRESET || isSetting(name)
}

export function sectionTitle(section: Section): string {
  return FIND_SECTIONS.has(section) ? say.underFind(say.section(section)) : say.section(section)
}

function choicesOf(name: string, values: readonly string[]): Choice[] {
  return values.map((value) => {
    const note = say.noteOf(name, value)

    return { value, label: say.shownOf(name, value) ?? value, ...(note ? { note } : {}) }
  })
}

function known(values: readonly string[], fallback: string): (raw: string | undefined) => string {
  return (raw) => {
    const value = (raw ?? '').trim()

    return values.includes(value) ? value : fallback
  }
}

function one(name: keyof typeof say.LABELS & Setting, values: readonly string[], when: When, effect?: Effect): Made {
  return {
    name,
    label: say.LABELS[name],
    kind: SWITCHES.has(values.join(' ')) ? 'switch' : 'choice',
    about: say.ABOUT[name],
    when,
    choices: choicesOf(name, values),
    ...(effect ? { effect } : {}),
    read: known(values, CONFIG_SETTINGS[name].default),
  }
}

function blur(): Made {
  const presets = ['0', '1', '2', '3', '4']

  return {
    name: 'TTHEME_BG_BLUR',
    label: say.LABELS.TTHEME_BG_BLUR,
    kind: 'choice',
    about: say.ABOUT.TTHEME_BG_BLUR,
    when: 'pictures',
    choices: choicesOf('TTHEME_BG_BLUR', presets).map((choice) =>
      choice.value === '0' ? choice : { ...choice, label: say.blurShown(choice.value) },
    ),
    effect: 'redraw',
    read: (raw) => {
      const value = Number((raw ?? '').trim())

      return Number.isFinite(value) && (raw ?? '').trim() !== ''
        ? String(Math.min(BLUR_MOST, Math.max(0, Math.round(value))))
        : '0'
    },
  }
}

const HOST = /^https:\/\/[^\s/]+/

function pairsCheck(pair: string, hosts: boolean): (typed: string) => string | undefined {
  const keys = new Set(SITES.map((site) => site.key))

  return (typed) => {
    for (const entry of typed.split(/\s+/).filter(Boolean)) {
      const at = entry.indexOf('=')
      const rest = entry.slice(at + 1)

      if (at <= 0 || !keys.has(entry.slice(0, at)) || rest === '' || (hosts && !HOST.test(rest))) {
        return say.notPair(entry, pair)
      }
    }

    return undefined
  }
}

function spaced(raw: string | undefined): string {
  return (raw ?? '').trim().split(/\s+/).filter(Boolean).join(' ')
}

function pairs(name: 'TTHEME_FIND_CUTOUTS' | 'TTHEME_FIND_HOSTS', pair: string, hosts: boolean): Made {
  return {
    name,
    label: say.LABELS[name],
    kind: 'text',
    about: say.ABOUT[name],
    when: 'none',
    choices: [],
    read: spaced,
    check: pairsCheck(pair, hosts),
  }
}

function kindOf(setting: FindSetting): Kind {
  if (setting.multi) {
    return 'multi'
  }

  if (setting.entry === 'number' || setting.entry === 'text') {
    return setting.entry
  }

  return SWITCHES.has(setting.choices.join(' ')) ? 'switch' : 'choice'
}

function findWhen(setting: FindSetting, panel: ReadonlySet<string>): When {
  if (!panel.has(setting.name)) {
    return 'none'
  }

  return setting.advanced ? 'findAdvanced' : 'findPanel'
}

export function presetChoices(rows: readonly PresetRow[]): Choice[] {
  return [
    ...rows.map(({ name, summary }) => ({ value: name, label: name, note: summary })),
    { value: NEW_PRESET, label: say.newPreset(), note: say.newPresetNote() },
  ]
}

function preset({ rows, check }: Presets): Made {
  return {
    name: PRESET,
    label: say.presetLabel(),
    kind: 'choice',
    about: say.presetAbout(),
    when: 'preset',
    choices: presetChoices(rows),
    read: (raw) => raw || DEFAULT_PRESET,
    check,
    accept: (ch) => /^[a-z0-9_-]$/.test(ch),
  }
}

function fromFind(setting: FindSetting, panel: ReadonlySet<string>): Made | undefined {
  if (!isSetting(setting.name)) {
    return undefined
  }

  const read = setting.read
  const unread = setting.unread

  return {
    name: setting.name,
    label: setting.label,
    kind: kindOf(setting),
    about: say.findAbout(setting.name) ?? setting.about,
    when: findWhen(setting, panel),
    choices: choicesOf(setting.name, setting.choices),
    ...(setting.multi?.none ? { none: setting.multi.none } : {}),
    read: (raw) => initial(setting, raw),
    ...(read && unread ? { check: (typed: string) => (typed.trim() && !read(typed) ? unread : undefined) } : {}),
    ...(setting.entry === 'number' ? { accept: (ch: string) => /^\d$/.test(ch) } : {}),
  }
}

export function fieldsFor(modes: readonly string[], presets?: Presets): Field[] {
  const panel = new Set(FIND_PANEL.map((setting) => setting.name))

  const made = new Map<Name, Made>(
    [
      ...(presets ? [preset(presets)] : []),
      ...FIND_SETTINGS.map((setting) => fromFind(setting, panel)),
      one('TTHEME_MODE', modes, 'tabs', 'sync'),
      one('TTHEME_TAB_PALETTE', ['off', 'seq'], 'newTabs', 'sync'),
      one('TTHEME_TAB_COLOR', ['on', 'off'], 'terminals', 'sync'),
      one('TTHEME_BG', ['on', 'off'], 'tabs', 'sync'),
      one('TTHEME_ANNOUNCE', ['1', '0'], 'newTabs'),
      blur(),
      one('TTHEME_BG_STICKER', ['on', 'off'], 'pictures', 'redraw'),
      one('TTHEME_BG_COLORS', ['original', 'tone'], 'newPictures'),
      one('TTHEME_GROUP', ['work', 'marketplace'], 'lists'),
      one('TTHEME_SORT', ['abc', 'cast'], 'lists'),
      one('TTHEME_MOUSE', ['on', 'off'], 'screens'),
      one('TTHEME_HELP_BOX', ['on', 'off'], 'screens'),
      one('TTHEME_KEYS', ['auto', 'mac', 'text'], 'screens'),
      one('TTHEME_FX', ['typewriter', 'decode', 'glitch'], 'screens'),
      one('TTHEME_AUTO_UPDATE', ['on', 'off'], 'none'),
      one('TTHEME_MARKETPLACE_LOOKUP', ['on', 'off'], 'none'),
      one('TTHEME_NAME_LOOKUP', ['aninames', 'off'], 'none'),
      pairs('TTHEME_FIND_HOSTS', say.hostPair(), true),
      pairs('TTHEME_FIND_CUTOUTS', say.cutoutPair(), false),
    ].flatMap((field) => (field ? [[field.name, field] as const] : [])),
  )

  const order = Object.keys(SECTION_OF).filter(isName)

  return SECTIONS.flatMap((section) =>
    order.flatMap((name) => {
      const field = made.get(name)

      return field && SECTION_OF[name] === section ? [{ ...field, section }] : []
    }),
  )
}

export function defaultOf(field: Field): string {
  return field.name === PRESET ? DEFAULT_PRESET : field.read(CONFIG_SETTINGS[field.name].default)
}

export function shown(field: Field, value: string): string {
  if (field.kind === 'text') {
    return value || say.empty(field.name)
  }

  if (field.kind === 'multi') {
    const ticked = ticks(field, value)

    if (ticked.length === 0) {
      return field.none ?? ''
    }

    return ticked.length === field.choices.length && field.none === undefined
      ? say.all()
      : field.choices.flatMap((c) => (ticked.includes(c.value) ? [c.label] : [])).join(', ')
  }

  const choice = field.choices.find((c) => c.value === value)

  if (choice) {
    return choice.label
  }

  return field.name === 'TTHEME_BG_BLUR' ? say.blurShown(value) : value
}

export function ticks(field: Field, value: string): string[] {
  const words = value.split(' ')

  return field.choices.flatMap((choice) => (words.includes(choice.value) ? [choice.value] : []))
}

export function ticked(field: Field, chosen: readonly string[]): string {
  const kept = field.choices.flatMap((choice) => (chosen.includes(choice.value) ? [choice.value] : []))

  return kept.length > 0 ? kept.join(' ') : (field.none ?? '')
}

function valuesOf(field: Field, value: string): string[] {
  const values = field.choices.map((choice) => choice.value)

  if (field.name !== PRESET || value === NEW_PRESET || values.includes(value)) {
    return values
  }

  return values.flatMap((one) => (one === NEW_PRESET ? [value, one] : [one]))
}

export function stepped(field: Field, value: string, step: -1 | 1): string {
  const values = valuesOf(field, value)
  const at = values.indexOf(value)

  if (at !== -1) {
    return values[Math.min(values.length - 1, Math.max(0, at + step))] ?? value
  }

  const n = Number(value) || 0
  const near = step > 0 ? values.find((v) => (Number(v) || 0) > n) : values.findLast((v) => (Number(v) || 0) < n)

  return near ?? value
}

export function cycled(field: Field, value: string): string {
  const values = valuesOf(field, value)
  const at = values.indexOf(value)

  return values[(at + 1) % values.length] ?? value
}

export function typedValue(field: Field, typed: string): string {
  if (field.kind === 'number') {
    return Number(typed) > 0 ? String(Number(typed)) : 'off'
  }

  return field.read(typed)
}

export function editable(field: Field, value: string): string {
  if (field.kind === 'number') {
    return value === 'off' ? '' : value
  }

  return value
}

export function matches(field: Field, words: readonly string[]): boolean {
  const hay = [
    field.label,
    field.name.replace(/^TTHEME_/, '').replaceAll('_', ' '),
    sectionTitle(field.section),
    ...(field.kind === 'switch' ? [] : field.choices.flatMap((choice) => [choice.value, choice.label])),
  ]
    .join('\n')
    .toLowerCase()

  return words.every((word) => hay.includes(word))
}
