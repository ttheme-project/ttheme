import { SITES } from '../../core/booru-sites.ts'
import type { When } from '../../messages/tui/config.ts'
import * as say from '../../messages/tui/config.ts'
import { CONFIG_SETTINGS } from '../../store/wiring.ts'
import { EVERY_SETTING as FIND_SETTINGS, initial } from '../find/settings.ts'
import type { Setting as FindSetting } from '../find/types.ts'

export type Name = keyof typeof CONFIG_SETTINGS

export type Kind = 'switch' | 'choice' | 'multi' | 'number' | 'text'

export type Section = 'tabs' | 'pictures' | 'screens' | 'updates' | 'find' | 'sites'

export const SECTIONS: readonly Section[] = ['tabs', 'pictures', 'screens', 'updates', 'find', 'sites']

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

const BLUR_MOST = 8

const SWITCHES = new Set(['on off', 'off on', '1 0'])

function isName(name: string): name is Name {
  return Object.hasOwn(CONFIG_SETTINGS, name)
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

function one(
  name: keyof typeof say.LABELS & Name,
  section: Section,
  values: readonly string[],
  when: When,
  effect?: Effect,
): Field {
  return {
    name,
    section,
    label: say.LABELS[name],
    kind: SWITCHES.has(values.join(' ')) ? 'switch' : 'choice',
    about: say.ABOUT[name],
    when,
    choices: choicesOf(name, values),
    ...(effect ? { effect } : {}),
    read: known(values, CONFIG_SETTINGS[name].default),
  }
}

function blur(): Field {
  const presets = ['0', '1', '2', '3', '4']

  return {
    name: 'TTHEME_BG_BLUR',
    section: 'pictures',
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

function pairs(name: 'TTHEME_FIND_CUTOUTS' | 'TTHEME_FIND_HOSTS', pair: string, hosts: boolean): Field {
  return {
    name,
    section: 'sites',
    label: say.LABELS[name],
    kind: 'text',
    about: say.ABOUT[name],
    when: 'find',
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

function fromFind(setting: FindSetting, section: Section): Field | undefined {
  if (!isName(setting.name)) {
    return undefined
  }

  const read = setting.read
  const unread = setting.unread

  return {
    name: setting.name,
    section,
    label: setting.label,
    kind: kindOf(setting),
    about: setting.about,
    when: 'find',
    choices: choicesOf(setting.name, setting.choices),
    ...(setting.multi?.none ? { none: setting.multi.none } : {}),
    read: (raw) => initial(setting, raw),
    ...(read && unread ? { check: (typed: string) => (typed.trim() && !read(typed) ? unread : undefined) } : {}),
    ...(setting.entry === 'number' ? { accept: (ch: string) => /^\d$/.test(ch) } : {}),
  }
}

const SITE_SETTINGS = new Set(['TTHEME_FIND_SITES', 'TTHEME_FIND_DANBOORU_USER', 'TTHEME_FIND_ZEROCHAN_USER'])

export function fieldsFor(modes: readonly string[]): Field[] {
  const find = FIND_SETTINGS.flatMap((setting) => {
    const field = fromFind(setting, SITE_SETTINGS.has(setting.name) ? 'sites' : 'find')

    return field ? [field] : []
  })

  return [
    one('TTHEME_MODE', 'tabs', modes, 'tabs', 'sync'),
    one('TTHEME_TAB_PALETTE', 'tabs', ['off', 'seq'], 'newTabs', 'sync'),
    one('TTHEME_TAB_COLOR', 'tabs', ['on', 'off'], 'terminals', 'sync'),
    one('TTHEME_ANNOUNCE', 'tabs', ['1', '0'], 'newTabs'),
    blur(),
    one('TTHEME_BG_STICKER', 'pictures', ['on', 'off'], 'pictures', 'redraw'),
    one('TTHEME_BG_COLORS', 'pictures', ['original', 'tone'], 'newPictures'),
    one('TTHEME_GROUP', 'screens', ['work', 'marketplace'], 'lists'),
    one('TTHEME_SORT', 'screens', ['abc', 'cast'], 'lists'),
    one('TTHEME_MOUSE', 'screens', ['on', 'off'], 'screens'),
    one('TTHEME_HELP_BOX', 'screens', ['on', 'off'], 'screens'),
    one('TTHEME_KEYS', 'screens', ['auto', 'mac', 'text'], 'screens'),
    one('TTHEME_FX', 'screens', ['typewriter', 'decode', 'glitch'], 'screens'),
    one('TTHEME_AUTO_UPDATE', 'updates', ['on', 'off'], 'updates'),
    one('TTHEME_MARKETPLACE_LOOKUP', 'updates', ['on', 'off'], 'browse'),
    one('TTHEME_NAME_LOOKUP', 'updates', ['aninames', 'off'], 'browse'),
    ...find.filter((field) => field.section === 'find'),
    ...find.filter((field) => field.section === 'sites'),
    pairs('TTHEME_FIND_HOSTS', say.hostPair(), true),
    pairs('TTHEME_FIND_CUTOUTS', say.cutoutPair(), false),
  ]
}

export function defaultOf(field: Field): string {
  return field.read(CONFIG_SETTINGS[field.name].default)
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

export function stepped(field: Field, value: string, step: -1 | 1): string {
  const values = field.choices.map((choice) => choice.value)
  const at = values.indexOf(value)

  if (at !== -1) {
    return values[Math.min(values.length - 1, Math.max(0, at + step))] ?? value
  }

  const n = Number(value) || 0
  const near = step > 0 ? values.find((v) => (Number(v) || 0) > n) : values.findLast((v) => (Number(v) || 0) < n)

  return near ?? value
}

export function cycled(field: Field, value: string): string {
  const values = field.choices.map((choice) => choice.value)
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
    say.section(field.section),
    ...(field.kind === 'switch' ? [] : field.choices.flatMap((choice) => [choice.value, choice.label])),
  ]
    .join('\n')
    .toLowerCase()

  return words.every((word) => hay.includes(word))
}
