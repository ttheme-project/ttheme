import { SITES } from '../../core/booru-sites.ts'
import { BLOCKS, KINDS, type Narrow, RATINGS, SCORES, type Site, SIZES } from '../../core/booru-terms.ts'
import { blockSet, kindSet, narrowOf, ratingSet, siteSet, tagList } from '../../core/booru.ts'
import { need } from '../../core/need.ts'
import * as about from '../../messages/tui/find-settings.ts'
import * as say from '../../messages/tui/find.ts'
import { canRemoveBackground } from '../../pictures/cutout.ts'
import { cycling, editing } from '../behaviors.ts'
import { type Action, dispatch } from '../kit/action.ts'
import type { Paint } from './paint.ts'
import { DIGITS, pageOf, stepped } from './panel.ts'
import type { Net } from './session.ts'
import type { Count, FindSpot, FindView, Notice, Order, Owns, Panel, Row, Setting, SettingsView } from './types.ts'

const REMOVE_BG: Setting = {
  name: 'TTHEME_FIND_REMOVE_BG',
  label: 'Remove background',
  about: about.removeBgAbout(),
  choices: ['on', 'off'],
}

export const EVERY_SETTING: readonly Setting[] = [
  {
    name: 'TTHEME_FIND_RATING',
    label: 'Rating',
    about: about.ratingAbout(),
    choices: RATINGS,
    multi: { read: ratingSet },
  },
  {
    name: 'TTHEME_FIND_BLOCK',
    label: 'Hide content',
    about: about.blockAbout(),
    choices: BLOCKS,
    multi: { read: blockSet, none: 'none' },
  },
  {
    name: 'TTHEME_FIND_POSTS',
    label: 'Start with',
    about: about.postsAbout(),
    choices: ['all', 'cutouts'],
  },
  {
    name: 'TTHEME_FIND_SOLO',
    label: 'Solo',
    about: about.soloAbout(),
    choices: ['on', 'off'],
  },
  {
    name: 'TTHEME_FIND_ORDER',
    label: 'Order',
    about: about.orderAbout(),
    choices: ['fit', 'newest', 'score'],
  },
  {
    name: 'TTHEME_FIND_SETS',
    label: 'Duplicates',
    about: about.setsAbout(),
    choices: ['fold', 'show'],
  },
  REMOVE_BG,
  {
    name: 'TTHEME_FIND_MIN_SCORE',
    label: 'Min score',
    about: about.minScoreAbout(),
    choices: SCORES,
    entry: 'number',
    advanced: true,
  },
  {
    name: 'TTHEME_FIND_MIN_SIZE',
    label: 'Min size',
    about: about.minSizeAbout(),
    choices: SIZES,
    entry: 'number',
    advanced: true,
  },
  {
    name: 'TTHEME_FIND_SITES',
    label: 'Sites',
    about: about.sitesAbout(),
    choices: SITES.map((site) => site.name),
    multi: { read: siteSet },
    advanced: true,
  },
  {
    name: 'TTHEME_FIND_HIDE',
    label: 'Hide kinds',
    about: about.hideAbout(),
    choices: KINDS,
    multi: { read: kindSet, none: 'none' },
    advanced: true,
  },
  {
    name: 'TTHEME_FIND_HIDE_TAGS',
    label: 'Hide tags',
    about: about.hideTagsAbout(),
    choices: [],
    entry: 'text',
    advanced: true,
  },
  {
    name: 'TTHEME_FIND_PNG',
    label: 'PNG only',
    about: about.pngAbout(),
    choices: ['off', 'on'],
    advanced: true,
  },
  ...SITES.flatMap((site) =>
    site.account
      ? [
          {
            name: site.account.setting,
            label: site.account.label,
            about: site.account.about,
            choices: [],
            entry: 'text' as const,
            read: site.account.read,
            unread: site.account.unread,
            advanced: true,
          },
        ]
      : [],
  ),
]

export const SETTINGS: Setting[] = EVERY_SETTING.filter((setting) => setting !== REMOVE_BG || canRemoveBackground())

export function initial(setting: Setting, raw: string | undefined): string {
  if (setting.multi) {
    return setting.multi.read(raw).join(' ') || need(setting.multi.none, 'the empty value of a setting')
  }

  if (setting.entry === 'number') {
    return /^\d+$/.test(raw ?? '') && Number(raw) > 0 ? String(Number(raw)) : 'off'
  }

  if (setting.read) {
    return setting.read(raw)
  }

  if (setting.entry === 'text') {
    return tagList(raw).join(' ')
  }

  return setting.choices.find((choice) => choice === raw) ?? need(setting.choices[0], 'the first choice of a setting')
}

function committed(row: Row, typed: string): string {
  if (row.entry === 'number') {
    return Number(typed) > 0 ? String(Number(typed)) : 'off'
  }

  return row.read ? row.read(typed) : tagList(typed).join(' ')
}

export interface Terms {
  tag: string
  chosen?: string[]
  preset: FindView['preset']
  order: FindView['order']
  rating: FindView['rating']
  narrow: FindView['narrow']
  enabled: FindView['enabled']
}

const ORDERS: Order[] = ['fit', 'newest', 'score']

export function orderOf(value: string): Order {
  return ORDERS.find((order) => order === value) ?? 'fit'
}

const COUNT_WAIT = 300

const DIGIT_KEYS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']

export function settingValues(env: NodeJS.ProcessEnv): Map<string, string> {
  return new Map<string, string>(SETTINGS.map((setting) => [setting.name, initial(setting, env[setting.name])]))
}

export function narrowedBy(setting: (name: string) => string): Narrow {
  return narrowOf(setting('TTHEME_FIND_MIN_SCORE'), setting('TTHEME_FIND_MIN_SIZE'), setting('TTHEME_FIND_PNG'))
}

interface Host {
  view: Owns<SettingsView>
  values: Map<string, string>
  paint: Paint
  signal: AbortSignal
  net: Net
  keep: (pairs: [string, string][]) => void
  site: () => Site | undefined
  query: (site: Site, terms: Terms) => { tags: string; notes: string[] } | undefined
  adopted: () => void
  tell: (notice?: Notice) => void
}

export class Settings {
  private countTimer?: NodeJS.Timeout
  private counting?: AbortController

  private readonly view: Owns<SettingsView>
  private readonly values: Map<string, string>
  private readonly paint: Paint
  private readonly signal: AbortSignal
  private readonly net: Net
  private readonly keep: (pairs: [string, string][]) => void
  private readonly site: () => Site | undefined
  private readonly query: (site: Site, terms: Terms) => { tags: string; notes: string[] } | undefined
  private readonly adopted: () => void
  private readonly tell: (notice?: Notice) => void

  constructor(host: Host) {
    this.view = host.view
    this.values = host.values
    this.paint = host.paint
    this.signal = host.signal
    this.net = host.net
    this.keep = host.keep
    this.site = host.site
    this.query = host.query
    this.adopted = host.adopted
    this.tell = host.tell
  }

  private narrowed(): Narrow {
    return narrowedBy((name) => this.setting(name))
  }

  setting(name: string): string {
    return need(this.values.get(name), 'the value of a find setting')
  }

  point(index: number): void {
    if (this.view.panel) {
      this.view.panel.at = index
    }
  }

  open(advanced: boolean, name?: string): void {
    const named = SETTINGS.findIndex((setting) => setting.name === name)
    const at = named >= 0 && Boolean(SETTINGS[named]?.advanced) === advanced ? named : undefined
    this.view.panel = { at: at ?? pageOf(this.view.settings, advanced)[0] ?? 0, advanced }
    this.recount()
  }

  private shut(): void {
    this.view.panel = undefined
    this.quietCount()
  }

  swap(): void {
    this.view.preset = this.view.preset === 'cutouts' ? 'all' : 'cutouts'
  }

  panelPoint(spot: FindSpot | undefined): void {
    const view = this.view
    const panel = view.panel

    if (!panel || (spot?.kind !== 'setting' && spot?.kind !== 'choice')) {
      return
    }

    const row = view.settings[spot.index]

    if (panel.typing !== undefined) {
      const typed = view.settings[panel.at]

      if (typed && (spot.index !== panel.at || spot.kind === 'setting')) {
        this.typeKey(panel, typed, 'enter')
      } else {
        return
      }
    }

    if (spot.kind === 'setting' && spot.index === view.settings.length) {
      panel.at = spot.index
      this.panelKey('enter')

      return
    }

    panel.at = spot.index

    if (spot.kind === 'choice' && row) {
      if (row.entry === 'text' || spot.choice === undefined) {
        this.panelKey('enter')

        return
      }

      if (row.multi) {
        row.cursor = Math.max(0, row.choices.indexOf(spot.choice))
        this.panelKey(' ')

        return
      }

      if (row.value !== spot.choice) {
        row.value = spot.choice
        this.recount()
      }
    }

    this.paint.draw()
  }

  panelKey(key: string): void {
    dispatch(this.panelActions(), key)
  }

  panelActions(): Action[] {
    const panel = this.view.panel

    if (!panel) {
      return []
    }

    const row = this.view.settings[panel.at]

    if (panel.typing !== undefined && row) {
      return this.typingActions(panel, row)
    }

    return [
      ...cycling({
        at: () => this.rowsOf(panel).indexOf(panel.at),
        count: () => this.rowsOf(panel).length,
        to: (at) => this.rowAt(panel, at),
      }),
      { name: 'switch', keys: ['a', 'enter'], run: (key) => this.flipPage(panel, key) },
      { name: 'edit', keys: ['enter', ...DIGIT_KEYS], run: (key) => this.startTyping(panel, row, key) },
      {
        name: 'choose',
        keys: ['right', 'left'],
        enabled: () => row !== undefined && row.entry !== 'text',
        run: (key) => this.stepChoice(row, key),
      },
      { name: 'toggle', keys: [' '], enabled: () => row?.multi !== undefined, run: () => this.toggleChoice(row) },
      { name: 'cancel', keys: ['esc'], run: () => this.revert() },
      { name: 'submit', keys: ['enter', 's', 'alt-c'], run: () => this.submitPanel() },
    ]
  }

  private rowsOf(panel: Panel): number[] {
    return pageOf(this.view.settings, panel.advanced)
  }

  private rowAt(panel: Panel, at: number): void {
    panel.at = this.rowsOf(panel)[at] ?? panel.at
    this.paint.draw()
  }

  private typed(panel: Panel, typed: string): void {
    panel.typing = typed
    this.paint.draw()
  }

  private flipPage(panel: Panel, key: string): boolean {
    if (key !== 'a' && panel.at !== this.view.settings.length) {
      return false
    }

    panel.advanced = !panel.advanced
    panel.at = pageOf(this.view.settings, panel.advanced)[0] ?? 0
    this.paint.draw()

    return true
  }

  private startTyping(panel: Panel, row: Row | undefined, key: string): boolean {
    if (!row?.entry || (key !== 'enter' && row.entry !== 'number')) {
      return false
    }

    panel.typing = key === 'enter' ? (row.entry === 'text' ? row.value : '') : key
    this.paint.draw()

    return true
  }

  private stepChoice(row: Row | undefined, key: string): boolean {
    if (!row || row.entry === 'text') {
      return false
    }

    const step = key === 'left' ? -1 : 1

    if (row.multi) {
      row.cursor = (row.cursor + step + row.choices.length) % row.choices.length
    } else {
      row.value = stepped(row.choices, row.value, step)
      this.recount()
    }

    this.paint.draw()

    return true
  }

  private toggleChoice(row: Row | undefined): boolean {
    if (!row?.multi) {
      return false
    }

    const on = row.value.split(' ')
    const next = row.choices.filter((choice, k) => (k === row.cursor ? !on.includes(choice) : on.includes(choice)))
    const value = next.length > 0 ? next.join(' ') : row.multi.none

    if (value !== undefined) {
      row.value = value
      this.recount()
      this.paint.draw()
    }

    return true
  }

  private revert(): void {
    this.view.settings.forEach((setting, i) => {
      setting.value = this.setting(SETTINGS[i]?.name ?? '')
    })
    this.shut()
    this.paint.draw()
  }

  private submitPanel(): void {
    this.shut()
    this.adopt()
  }

  private typeKey(panel: Panel, row: Row, key: string): void {
    dispatch(this.typingActions(panel, row), key)
  }

  private typingActions(panel: Panel, row: Row): Action[] {
    return [
      { name: 'cancel', keys: ['esc'], run: () => this.stopTyping(panel) },
      { name: 'submit', keys: ['enter'], run: () => this.commitTyping(panel, row, 'enter') },
      { name: 'move', keys: ['down', 'up'], run: (key) => this.commitTyping(panel, row, key) },
      editing({
        text: () => panel.typing ?? '',
        set: (typed) => this.typed(panel, typed),
        accept: (ch) =>
          row.entry === 'number'
            ? /^[0-9]$/.test(ch) && (panel.typing ?? '').length < DIGITS
            : /^[\x20-\x7e]$/.test(ch),
      }),
    ]
  }

  private stopTyping(panel: Panel): void {
    panel.typing = undefined
    this.paint.draw()
  }

  private commitTyping(panel: Panel, row: Row, key: string): void {
    const typed = panel.typing ?? ''
    const value = committed(row, typed)

    if (row.read && typed.trim() && !value) {
      this.tell({ text: row.unread ?? say.notAValue(row.label), tone: 'warn' })
    } else {
      row.value = value
    }

    panel.typing = undefined
    this.recount()

    if (key === 'enter') {
      this.paint.draw()

      return
    }

    this.panelKey(key)
  }

  quietCount(): void {
    clearTimeout(this.countTimer)
    this.counting?.abort()
    this.counting = undefined
  }

  recount(): void {
    const panel = this.view.panel
    this.quietCount()

    if (!panel) {
      return
    }

    panel.counts = undefined

    if (!this.view.tag) {
      return
    }

    const asked = new AbortController()
    this.counting = asked
    this.countTimer = setTimeout(() => void this.countPending(asked), COUNT_WAIT)
  }

  private pending(): Terms {
    const value = (name: string) =>
      this.view.settings[SETTINGS.findIndex((setting) => setting.name === name)]?.value ?? this.setting(name)

    return {
      tag: this.view.tag,
      chosen: this.view.chosen,
      preset: value('TTHEME_FIND_POSTS') === 'all' ? 'all' : 'cutouts',
      order: orderOf(value('TTHEME_FIND_ORDER')),
      rating: ratingSet(value('TTHEME_FIND_RATING')),
      narrow: narrowOf(value('TTHEME_FIND_MIN_SCORE'), value('TTHEME_FIND_MIN_SIZE'), value('TTHEME_FIND_PNG')),
      enabled: siteSet(value('TTHEME_FIND_SITES')),
    }
  }

  private async countPending(asked: AbortController): Promise<void> {
    const terms = this.pending()
    const tab = this.site()
    const sites = tab ? [tab] : SITES.filter((site) => terms.enabled.includes(site.name))
    const signal = AbortSignal.any([this.signal, asked.signal])

    const counts = await Promise.all(
      sites.map(async (site): Promise<Count> => {
        const plan = this.query(site, terms)

        if (!plan) {
          return { site: site.name, count: 0 }
        }

        if (site.counts && !site.counts(plan.tags)) {
          return { site: site.name }
        }

        try {
          const count = await this.net.fetchCount(site, plan.tags, signal)

          return { site: site.name, ...(Number.isFinite(count) ? { count } : {}) }
        } catch {
          return { site: site.name }
        }
      }),
    )

    if (this.counting === asked && this.view.panel) {
      this.view.panel.counts = counts
      this.paint.draw()
    }
  }

  put(name: string, value: string): void {
    const row = this.view.settings[SETTINGS.findIndex((setting) => setting.name === name)]

    if (row) {
      row.value = value
      this.adopt()
    }
  }

  private adopt(): void {
    const view = this.view
    const before = SETTINGS.map((setting) => this.setting(setting.name))
    view.settings.forEach((row, i) => {
      const setting = SETTINGS[i]

      if (setting) {
        this.values.set(setting.name, row.value)
      }
    })
    const changed = SETTINGS.filter((setting, i) => this.setting(setting.name) !== before[i])

    if (changed.length === 0) {
      this.paint.draw()

      return
    }

    this.save(changed)
    view.rating = ratingSet(this.setting('TTHEME_FIND_RATING'))
    view.block = blockSet(this.setting('TTHEME_FIND_BLOCK'))
    view.sets = this.setting('TTHEME_FIND_SETS') === 'show' ? 'show' : 'fold'
    view.preset = this.setting('TTHEME_FIND_POSTS') === 'all' ? 'all' : 'cutouts'
    view.order = orderOf(this.setting('TTHEME_FIND_ORDER'))
    view.solo = this.setting('TTHEME_FIND_SOLO') === 'on'
    view.narrow = this.narrowed()
    view.enabled = siteSet(this.setting('TTHEME_FIND_SITES'))
    view.hide = kindSet(this.setting('TTHEME_FIND_HIDE'))
    view.hideTags = tagList(this.setting('TTHEME_FIND_HIDE_TAGS'))
    this.adopted()
  }

  private save(changed: Setting[]): void {
    this.store(changed.map((setting) => [setting.name, this.setting(setting.name)]))
  }

  private store(pairs: [string, string][]): boolean {
    try {
      this.keep(pairs)

      return true
    } catch (error) {
      this.tell({ text: error instanceof Error ? error.message : String(error), tone: 'error' })

      return false
    }
  }
}
