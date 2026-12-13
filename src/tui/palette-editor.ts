import {
  firstSpot,
  type Layout,
  layoutOf,
  moveSpot,
  type Spot,
  slotsAt,
  TABS_COLS,
  TABS_ROWS,
  validSpot,
} from '../core/builder-layout.ts'
import { contrast, type Hex, isHex, type Oklch } from '../core/color.ts'
import { boundOf, check, GATE_RULES, measure, missedRules, ROLES, shownOf } from '../core/contrast.ts'
import { CODE } from '../core/draft.ts'
import { fixGate } from '../core/fix.ts'
import { need } from '../core/need.ts'
import { PLANE_CHROMA } from '../core/plane.ts'
import { type Colors, grow, nudge, SEED_FIELDS, SEEDS, type Seeds } from '../core/seeds.ts'
import {
  BASE,
  colorsOf,
  type Format,
  gatedOf,
  grey,
  lchIn,
  listOf,
  misses,
  PAIRS,
  ruleSlots,
  slotLabel,
} from '../core/slots.ts'
import { characters, inert } from '../core/text.ts'
import {
  brightLinks,
  following,
  offsetOf,
  type Partner,
  parseColor,
  partnerOf,
  placed,
  room,
  solveLightness,
} from '../core/tune.ts'
import type { Copied } from '../messages/clip.ts'
import {
  alreadyPasses,
  backToBuilder,
  based,
  baseMovesAlone,
  chromaStops,
  copiedColor,
  copiedExport,
  fixMoved,
  followNeedsAnsi,
  follows,
  greyNeedsChroma,
  linkMoved,
  linkNeedsAnsi,
  noColorFixes,
  noOtherPalettes,
  notAColor,
  nothingChanged,
  nothingCopied,
  nothingToRedo,
  nothingToUndo,
  passesEveryCheck,
  pasteShareCode,
  picturesNeed,
  ratioStops,
  scopeMoves,
  shareCodesUnread,
  tookPalette,
  tookShareCode,
  unbuilt,
} from '../messages/tui/palette-editor.ts'
import type { AppliedVersion } from '../store/applied.ts'
import type { Tone } from './bar.ts'
import { editorLegend, editorTopics } from './editor-topics.ts'
import { edit } from './field.ts'
import { pastedRefs, type Start } from './find/attach.ts'
import { Help } from './help.ts'
import { lineStep } from './keys.ts'
import { type Action, ANY, dispatch } from './kit/action.ts'
import type { Component, Item, Snapshot as ScreenSnapshot } from './kit/component.ts'

const ROWS = BASE.length + PAIRS.length

const UNBUILT = unbuilt(TABS_COLS, TABS_ROWS)

export interface Channel {
  key: keyof Oklch
  label: string
  min: number
  max: number
  step: number
  digits: number
  wraps?: true
}

export const CHANNELS: [Channel, Channel, Channel] = [
  { key: 'l', label: 'Lightness', min: 0, max: 1, step: 0.01, digits: 2 },
  { key: 'c', label: 'Chroma', min: 0, max: PLANE_CHROMA, step: 0.005, digits: 3 },
  { key: 'h', label: 'Hue', min: 0, max: 360, step: 1, digits: 0, wraps: true },
]

export function channelOf(index: number): Channel {
  return need(CHANNELS[index], 'a color channel')
}

const FAST = 5
const HUE_STEP = 5
export const CONTRAST = CHANNELS.length
export const SCOPES = ['this', 'pair', 'normals', 'brights', 'accents'] as const

export type Scope = (typeof SCOPES)[number]

const NORMALS = ROLES.map((role) => BASE.length + role)
const BRIGHTS = ROLES.map((role) => BASE.length + 8 + role)

function scopeSlots(scope: Scope, slot: number): number[] {
  const ansi = slot - BASE.length

  if (ansi < 0 || scope === 'this') {
    return [slot]
  }

  if (scope === 'pair') {
    return [BASE.length + (ansi % 8), BASE.length + 8 + (ansi % 8)]
  }

  const set = scope === 'normals' ? NORMALS : scope === 'brights' ? BRIGHTS : [...NORMALS, ...BRIGHTS]

  return set.includes(slot) ? set : [slot]
}

function gridOrder(): number[] {
  return Array.from({ length: ROWS }, (_, row) => (row < BASE.length ? [row] : [row, row + 8])).flat()
}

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

type Menu = 'export' | 'import'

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

function isPicture(text: string): boolean {
  const trimmed = text.trim()

  return /^https?:\/\/\S+$/i.test(trimmed) || pastedRefs(trimmed).length > 0
}

type Mode = 'seeds' | 'list' | 'tune'

type Base = Mode | 'inspect'

export type Modal =
  | { readonly kind: 'help'; readonly help: Help }
  | { readonly kind: 'quit'; readonly focus: 'yes' | 'no' }
  | { readonly kind: 'type'; readonly text: string }
  | { readonly kind: 'open'; readonly filter: string; readonly pick: number }
  | { readonly kind: 'menu'; readonly menu: Menu; readonly entry: number }

export type Layer = Modal['kind'] | 'before' | Base

type Links = ReadonlyMap<number, Oklch>

interface Snapshot {
  list: Hex[]
  lch: Oklch[]
  links: Links
}

interface Step extends Snapshot {
  holds: Map<number, number>
}

interface Tuning {
  readonly from: Snapshot
  holds: Map<number, number>
  steps: Step[]
  redos: Step[]
  last: string | undefined
}

function sameLinks(one: Links, other: Links): boolean {
  return (
    one.size === other.size &&
    one.entries().every(([bright, by]) => {
      const there = other.get(bright)

      return there !== undefined && there.l === by.l && there.c === by.c && there.h === by.h
    })
  )
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

function same(one: readonly Hex[], other: readonly Hex[]): boolean {
  return one.length === other.length && one.every((hex, i) => hex === other[i])
}

function lowered(key: string): string {
  return key.length === 1 ? key.toLowerCase() : key
}

interface GateRow {
  ok: boolean | undefined
  label: string
  value: string
  bound: string
  slots: number[]
}

export function gateRows(list: Hex[]): GateRow[] {
  const theme = gatedOf(list)
  const values = measure(theme)
  const missed = new Set(missedRules(theme).map((rule) => rule.rule))

  return GATE_RULES.map((rule, i) => {
    const value = need(values[i], 'the measure of a contrast rule')
    const ok = Number.isNaN(value) ? undefined : !missed.has(rule.rule)

    return {
      ok,
      label: rule.short,
      value: shownOf(value),
      bound: boundOf(rule),
      slots: ok === false ? ruleSlots(list, rule.rule) : [],
    }
  })
}

const ALWAYS = new Set(['reset', 'reset-all', 'hex', 'paste', 'fix', 'open', 'follow', 'version'])

const JUMPS = new Set(['jump', 'hex', 'paste', 'reset'])

const NAME_CHAR = /^[a-z0-9@/-]$/

const C_MAX = CHANNELS[1].max

function handleOf(key: string, contrast: boolean): string | undefined {
  if (key === 'up' || key === 'down' || key === 'pgup' || key === 'pgdn') {
    return 'l'
  }

  if (key === 'left' || key === 'right' || key === 'shift-left' || key === 'shift-right') {
    return contrast ? 'ratio' : key.startsWith('shift') ? 'h' : 'c'
  }

  if (key === ',' || key === '.') {
    return contrast ? undefined : 'h'
  }

  return key === 'home' || key === 'end' || /^[0-9]$/.test(key) ? 'jump' : undefined
}

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']

const SPOT_WAYS = new Map<string, 'left' | 'right' | 'next' | 'previous'>([
  ['left', 'left'],
  ['right', 'right'],
  ['tab', 'next'],
  ['shift-tab', 'previous'],
])

function stepKey(key: string): string {
  const line = lineStep(key, true)

  return line === undefined ? key : line < 0 ? 'up' : 'down'
}

function alongside(range: { min: number; max: number; step: number; wraps?: boolean }, at: number): number {
  const top = range.wraps ? range.max - range.step : range.max

  return Math.min(top, Math.round((range.min + (range.max - range.min) * at) / range.step) * range.step)
}

export type Editing = Readonly<PaletteEditor>

export class PaletteEditor {
  seeds: Seeds = SEEDS
  field = 0
  list: Hex[]
  lch: Oklch[]
  start: Hex[]
  original: Hex[]
  row = 0
  col = 0
  channel = 0
  scope: Scope = 'this'
  view: 'slot' | 'relations' = 'slot'
  scene = 0
  modal: Modal | undefined
  inspect: { readonly spot: Spot | undefined } | undefined
  compare = false
  notice: string | undefined
  noticeTone: Tone = 'info'
  result: 'applied' | 'cancelled' | undefined
  wants: { start?: Start } | undefined
  pictures: number
  format: Format = 'hex'
  pic = true
  changedOnly = false
  where = false
  size: { cols: number; rows: number } | undefined
  copied: Copying | undefined
  readonly startPictures: number
  readonly options: EditorOptions
  readonly fresh: boolean
  readonly tone: boolean
  private seeded = false
  private tuning: Tuning | undefined
  private clip: Hex | undefined
  private history: Snapshot[] = []
  private future: Snapshot[] = []
  private lastEdit: string | undefined
  private links: Links

  constructor(options: EditorOptions) {
    this.options = options
    this.tone = options.tone === true
    this.fresh = options.colors === undefined
    this.list = listOf(options.colors ?? grow(this.seeds))
    this.lch = this.lchs()
    this.start = this.list
    this.original = options.original ? listOf(options.original) : this.list
    this.pictures = options.pictures ?? 0
    this.startPictures = this.pictures
    this.links = brightLinks(this.original)

    if (options.notice) {
      this.say(options.notice)
    }
  }

  get mode(): Mode {
    return this.tuning ? 'tune' : this.fresh && !this.seeded ? 'seeds' : 'list'
  }

  base(): Base {
    return this.mode === 'list' && this.inspect ? 'inspect' : this.mode
  }

  under(): 'before' | Base {
    return this.compare ? 'before' : this.base()
  }

  layer(): Layer {
    return this.modal?.kind ?? this.under()
  }

  pair(slot: number): { normal: number; bright: number; on: boolean; lift: number } | undefined {
    if (slot < BASE.length) {
      return undefined
    }

    const normal = BASE.length + ((slot - BASE.length) % 8)
    const bright = normal + 8

    return {
      normal,
      bright,
      on: this.links.has(bright),
      lift: this.lchAt(bright).l - this.lchAt(normal).l,
    }
  }

  linkOf(slot: number): number | undefined {
    return this.links.has(slot) ? slot - 8 : undefined
  }

  changed(slot: number): boolean {
    return this.list[slot] !== this.original[slot]
  }

  based(): string {
    return based(this.tone, this.options.against)
  }

  visible(slot: number): boolean {
    return !this.changedOnly || this.changed(slot)
  }

  changes(): number {
    return this.list.filter((_, slot) => this.changed(slot)).length
  }

  unsaved(): number {
    return this.list.filter((hex, slot) => hex !== this.start[slot]).length
  }

  private slotAt(row: number, col: number): number {
    return row < BASE.length ? row : row + (col === 1 ? 8 : 0)
  }

  get added(): number {
    return Math.max(0, this.pictures - this.startPictures)
  }

  found(found: Found): void {
    this.pictures = found.count
    this.say(found.note, 'ok')
  }

  say(text: string | undefined, tone: Tone = 'info'): void {
    this.notice = text === undefined ? undefined : inert(text)
    this.noticeTone = tone
  }

  get held(): number | undefined {
    return this.tuning?.holds.get(this.slot())
  }

  colors(): Colors {
    return colorsOf(this.list)
  }

  edited(): Edited {
    return { colors: this.colors() }
  }

  shown(): Hex[] {
    return this.compare ? this.start : this.list
  }

  slot(): number {
    return this.row < BASE.length ? this.row : this.row + (this.col === 1 ? 8 : 0)
  }

  dirty(): boolean {
    return (
      this.seeded ||
      this.options.against !== undefined ||
      this.pictures !== this.startPictures ||
      this.list.some((c, i) => c !== this.start[i])
    )
  }

  resettable(): boolean {
    return this.dirty() || (this.tone && this.list.some((c, i) => c !== this.original[i]))
  }

  misses(): Set<number> {
    return misses(this.list)
  }

  choices(): Choice[] {
    const needle = this.modal?.kind === 'open' ? this.modal.filter.toLowerCase() : ''

    return (this.options.palettes ?? []).filter((c) => c.name.toLowerCase().includes(needle))
  }

  paste(text: string): void {
    this.notice = undefined
    const modal = this.modal

    switch (modal?.kind) {
      case 'help':
        modal.help.paste(text)

        return
      case 'open': {
        const typed = characters(text.toLowerCase())
          .filter((ch) => NAME_CHAR.test(ch))
          .join('')

        this.modal = { kind: 'open', filter: modal.filter + typed, pick: 0 }

        return
      }

      case 'quit':
      case 'menu':
        return
      default:
        this.pasted(text)
    }
  }

  private pasted(text: string): void {
    if (!this.tone && text.trim() === '') {
      this.findPictures({ clipboard: true })

      return
    }

    if (!this.tone && isPicture(text)) {
      this.findPictures({ paste: text })

      return
    }

    if (this.mode === 'seeds') {
      return
    }

    const drawn = this.options.decode?.(text)

    if (drawn) {
      this.remember('open')
      this.list = listOf(drawn)
      this.lch = this.lchs()
      this.links = brightLinks(this.list)
      this.say(tookShareCode(), 'ok')

      return
    }

    const color = parseColor(text)

    if (!color) {
      this.say(notAColor(), 'error')

      return
    }

    this.modal = undefined
    this.take(color, 'paste')
  }

  press(key: string): void {
    this.notice = undefined

    if (key === 'ctrl-c') {
      this.interrupt()

      return
    }

    const modal = this.modal

    if (modal?.kind === 'help') {
      const answer = modal.help.key(key)

      if (answer !== 'stay') {
        const run = answer === 'run' ? modal.help.chosen()?.run : undefined
        this.modal = undefined
        run?.()
      }

      return
    }

    dispatch(this.focused().actions, modal ? key : stepKey(key))
  }

  describe(): ScreenSnapshot {
    const focused = this.focused()

    return { screen: 'edit', focused: focused.id, components: [focused] }
  }

  private focused(): Component {
    const modal = this.modal

    switch (modal?.kind) {
      case 'help':
        return { id: 'help', role: 'dialog', text: modal.help.filter.value, actions: modal.help.actions }
      case 'quit':
        return { id: 'quit', role: 'dialog', value: modal.focus, actions: this.quitActions(modal.focus) }
      case 'type':
        return { id: 'hex', role: 'textbox', text: modal.text, actions: this.hexActions(modal.text) }
      case 'open': {
        const choices = this.choices()

        return {
          id: 'open',
          role: 'listbox',
          value: choices[modal.pick]?.name ?? '',
          text: modal.filter,
          items: () => choices.map(({ name }) => ({ value: name, label: name })),
          actions: this.openActions(modal),
        }
      }

      case 'menu':
        return { id: modal.menu, role: 'listbox', value: String(modal.entry), actions: this.menuActions(modal) }
      default:
        return this.baseOf([...this.preludeActions(), ...this.modeActions()])
    }
  }

  private baseOf(actions: Action[]): Component {
    if (this.tuning) {
      return { id: 'tune', role: 'form', value: String(this.channel), text: this.hexAt(this.slot()), actions }
    }

    if (this.mode === 'seeds') {
      return {
        id: 'seeds',
        role: 'form',
        value: SEED_FIELDS[this.field]?.key ?? '',
        items: () => SEED_FIELDS.map(({ key, label }) => ({ value: key, label })),
        actions,
      }
    }

    return {
      id: this.base() === 'inspect' ? 'inspect' : 'slots',
      role: 'listbox',
      value: String(this.slot()),
      items: () => this.slotItems(),
      seek: ['bright', 'normal'],
      actions,
    }
  }

  private slotItems(): Item[] {
    return Array.from({ length: ROWS }, (_, row) =>
      row < BASE.length ? [row] : [this.slotAt(row, 0), this.slotAt(row, 1)],
    )
      .flat()
      .filter((slot) => this.visible(slot))
      .map((slot) => ({ value: String(slot), label: slotLabel(slot).name }))
  }

  private preludeActions(): Action[] {
    return [
      { name: 'help', keys: ['?'], run: () => this.openHelp() },
      { name: 'uncompare', keys: ['esc'], enabled: () => this.compare, run: () => this.uncompare() },
      ...(this.base() === 'inspect' ? this.inspectActions() : []),
      { name: 'paste-picture', keys: ['ctrl-v', 'alt-v'], run: () => this.pastePicture() },
      { name: 'pictures', keys: ['p'], enabled: () => this.tone || this.mode !== 'tune', run: () => this.pictureKey() },
      { name: 'compare', keys: [' '], enabled: () => this.mode !== 'seeds', run: () => this.toggleCompare() },
      { name: 'view', keys: ['g'], enabled: () => this.mode !== 'seeds', run: () => this.toggleView() },
    ]
  }

  private modeActions(): Action[] {
    if (this.tuning) {
      return this.tuneActions(this.tuning)
    }

    return this.mode === 'seeds' ? this.seedActions() : this.slotActions()
  }

  private seedActions(): Action[] {
    return [
      { name: 'move', keys: ['down', 'up', 'home', 'end'], run: (key) => this.seedField(key) },
      { name: 'nudge', keys: ['right', 'left', 'shift-right', 'shift-left'], run: (key) => this.seedNudge(key) },
      { name: 'start', keys: ['enter'], run: () => this.leaveSeeds() },
      { name: 'open', keys: ['o'], run: () => this.openPalettes() },
      { name: 'back', keys: ['esc'], run: () => this.leave() },
    ]
  }

  private slotActions(): Action[] {
    return [
      { name: 'move', keys: ['down', 'up'], run: (key) => this.moveRow(key) },
      { name: 'edge', keys: ['home', 'end'], run: (key) => this.edgeRow(key) },
      { name: 'page', keys: ['pgdn', 'pgup'], run: (key) => this.pageRow(key) },
      { name: 'normal', keys: ['left'], run: () => this.column(0) },
      { name: 'bright', keys: ['right'], run: () => this.column(1) },
      { name: 'unbuilt', keys: ['i', 'm', 'w', 'x', 'I'], enabled: () => !this.roomy, run: () => this.unbuilt() },
      { name: 'inspect', keys: ['i'], run: () => this.startInspect() },
      { name: 'link', keys: ['l'], run: () => this.linkKey() },
      { name: 'changed', keys: ['m'], run: () => this.toggleChanged() },
      { name: 'picture', keys: ['b'], run: () => this.togglePicture() },
      { name: 'where', keys: ['w'], run: () => this.toggleWhere() },
      {
        name: 'export',
        keys: ['x'],
        enabled: () => this.options.exports !== undefined,
        run: () => this.openMenu('export'),
      },
      { name: 'import', keys: ['I'], run: () => this.openMenu('import') },
      { name: 'scene', keys: ['shift-right', 'shift-left'], run: (key) => this.nextScene(key) },
      { name: 'miss', keys: ['n', 'N'], run: (key) => this.nextMiss(key === 'n' ? 1 : -1) },
      { name: 'tune', keys: ['enter', 'tab'], run: () => this.tune() },
      { name: 'hex', keys: ['#'], run: () => this.openHex() },
      { name: 'copy', keys: ['c'], run: () => this.copySlot() },
      { name: 'paste', keys: ['v'], run: () => this.pasteSlot() },
      { name: 'reset', keys: ['r'], run: () => this.set(this.slot(), this.originalAt(this.slot()), 'reset') },
      { name: 'reset-all', keys: ['R'], run: () => this.resetAll() },
      { name: 'follow', keys: ['='], run: () => this.follow() },
      { name: 'fix', keys: ['f'], run: () => this.fix() },
      { name: 'open', keys: ['o'], enabled: () => !this.tone, run: () => this.openPalettes() },
      { name: 'undo', keys: ['u'], run: () => this.undo() },
      { name: 'redo', keys: ['ctrl-r'], run: () => this.redo() },
      { name: 'version', keys: ['[', ']'], run: (key) => this.stepVersion(key === '[' ? 1 : -1) },
      { name: 'apply', keys: ['s', 'ctrl-s'], run: () => this.apply() },
      { name: 'back', keys: ['esc'], run: () => this.leave() },
    ]
  }

  private inspectActions(): Action[] {
    return [
      { name: 'relayout', keys: [ANY], run: () => this.relayout() },
      { name: 'close', keys: ['i', 'esc'], enabled: () => this.laid(), run: () => this.closeSpot() },
      {
        name: 'move',
        keys: ['down', 'up', 'right', 'left', 'tab', 'shift-tab'],
        enabled: () => this.laid(),
        run: (key) => this.stepSpot(key),
      },
      {
        name: 'scene',
        keys: ['shift-right', 'shift-left'],
        enabled: () => this.laid(),
        run: (key) => this.spotScene(key),
      },
      { name: 'jump', keys: ['enter'], enabled: () => this.laid(), run: () => this.jump() },
    ]
  }

  private tuneActions(tuning: Tuning): Action[] {
    return [
      {
        name: 'lightness',
        keys: ['up', 'down', 'pgup', 'pgdn'],
        run: (key) => this.adjust(tuning, key, () => this.stepLightness(tuning, key)),
      },
      {
        name: 'chroma',
        keys: ['right', 'left'],
        run: (key) => this.adjust(tuning, key, () => this.stepChroma(tuning, key)),
      },
      {
        name: 'hue',
        keys: ['shift-right', 'shift-left'],
        run: (key) => this.adjust(tuning, key, () => this.stepHue(tuning, key)),
      },
      {
        name: 'nudge-hue',
        keys: ['.', ','],
        enabled: () => this.channel !== CONTRAST,
        run: (key) => this.adjust(tuning, key, () => this.nudgeHue(tuning, key)),
      },
      {
        name: 'edge',
        keys: ['home', 'end'],
        run: (key) => this.adjust(tuning, key, () => this.edgeValue(tuning, key)),
      },
      { name: 'level', keys: DIGITS, run: (key) => this.adjust(tuning, key, () => this.setLevel(tuning, key)) },
      { name: 'channel', keys: ['tab', 'shift-tab'], run: () => this.flipChannel() },
      { name: 'scope', keys: ['a'], run: () => this.rescope() },
      { name: 'hex', keys: ['#'], run: () => this.openHex() },
      { name: 'link', keys: ['l'], run: () => this.linkKey() },
      { name: 'reset', keys: ['r'], run: () => this.take(this.originalAt(this.slot()), 'reset') },
      { name: 'undo', keys: ['u'], run: () => this.unstep(tuning) },
      { name: 'redo', keys: ['ctrl-r'], run: () => this.restep(tuning) },
      { name: 'apply', keys: ['s', 'ctrl-s'], run: () => this.apply() },
      { name: 'keep', keys: ['enter'], run: () => this.keep(tuning) },
      { name: 'cancel', keys: ['esc'], run: () => this.cancel(tuning) },
    ]
  }

  private quitActions(focus: 'yes' | 'no'): Action[] {
    return [
      { name: 'cancel', keys: ['esc'], run: () => this.closeModal() },
      {
        name: 'switch',
        keys: ['tab', 'shift-tab', 'left', 'right', 'h', 'l'],
        run: () => this.focusQuit(focus === 'yes' ? 'no' : 'yes'),
      },
      { name: 'yes', keys: ['y', 'Y'], run: () => this.quit(true) },
      { name: 'no', keys: ['n', 'N'], run: () => this.quit(false) },
      { name: 'confirm', keys: ['enter'], run: () => this.quit(focus === 'yes') },
    ]
  }

  private hexActions(typed: string): Action[] {
    return [
      { name: 'cancel', keys: ['esc'], run: () => this.closeModal() },
      { name: 'submit', keys: ['enter'], run: () => this.submitHex(typed) },
      { name: 'type', keys: [ANY], run: (key) => this.typeHex(typed, key) },
    ]
  }

  private openActions(modal: Modal & { kind: 'open' }): Action[] {
    return [
      { name: 'cancel', keys: ['esc'], run: () => this.closeModal() },
      { name: 'move', keys: ['down', 'up', 'ctrl-j', 'ctrl-k'], run: (key) => this.stepChoice(modal, key) },
      { name: 'edge', keys: ['home', 'end'], run: (key) => this.edgeChoice(modal, key) },
      { name: 'choose', keys: ['enter'], run: () => this.takeChoice(modal) },
      { name: 'filter', keys: [ANY], run: (key) => this.filterChoices(modal, key) },
    ]
  }

  private menuActions(modal: Modal & { kind: 'menu' }): Action[] {
    return [
      { name: 'close', keys: ['esc'], run: () => this.closeModal() },
      { name: 'move', keys: ['down', 'up', 'j', 'k', 'ctrl-j', 'ctrl-k'], run: (key) => this.stepMenu(modal, key) },
      { name: 'choose', keys: ['enter'], run: () => this.choose(modal.entry) },
    ]
  }

  private openHelp(): void {
    this.modal = { kind: 'help', help: new Help(editorTopics(this), editorLegend(this)) }
  }

  private uncompare(): boolean {
    if (!this.compare) {
      return false
    }

    this.compare = false

    return true
  }

  private pastePicture(): void {
    if (!this.tone) {
      this.findPictures({ clipboard: true })
    }
  }

  private pictureKey(): boolean {
    if (this.tone) {
      return true
    }

    if (this.mode === 'tune') {
      return false
    }

    this.findPictures()

    return true
  }

  private toggleCompare(): boolean {
    if (this.mode === 'seeds') {
      return false
    }

    this.compare = !this.compare

    return true
  }

  private toggleView(): boolean {
    if (this.mode === 'seeds') {
      return false
    }

    this.view = this.view === 'slot' ? 'relations' : 'slot'
    this.inspect = undefined

    return true
  }

  private seedField(key: string): void {
    const count = SEED_FIELDS.length

    if (key === 'up' || key === 'down') {
      this.field = (this.field + (key === 'up' ? count - 1 : 1)) % count
    } else {
      this.field = key === 'home' ? 0 : count - 1
    }
  }

  private seedNudge(key: string): void {
    const field = need(SEED_FIELDS[this.field], 'a seed field')
    const steps = (key.endsWith('left') ? -1 : 1) * (key.startsWith('shift') ? (field.wraps ? 10 : FAST) : 1)
    this.seeds = nudge(this.seeds, field, steps)
    this.list = listOf(grow(this.seeds))
    this.lch = this.lchs()
  }

  private moveRow(key: string): void {
    const step = key === 'up' ? -1 : 1
    this.land(this.row + step, step)
    this.lastEdit = undefined
  }

  private edgeRow(key: string): void {
    this.land(key === 'home' ? 0 : ROWS - 1, key === 'home' ? 1 : -1)
  }

  private pageRow(key: string): void {
    this.land(key === 'pgup' ? 0 : BASE.length, 1)
  }

  private column(col: number): void {
    if (this.row >= BASE.length && this.visible(this.slotAt(this.row, col))) {
      this.col = col
      this.lastEdit = undefined
    }
  }

  private unbuilt(): boolean {
    if (this.roomy) {
      return false
    }

    this.say(this.view === 'relations' ? backToBuilder() : UNBUILT, 'warn')

    return true
  }

  private toggleChanged(): void {
    this.changedOnly = !this.changedOnly
    this.reseat()
    this.say(this.changedOnly && this.changes() === 0 ? nothingChanged() : undefined)
  }

  private togglePicture(): void {
    this.pic = !this.pic
  }

  private toggleWhere(): void {
    this.where = !this.where
  }

  private openMenu(menu: Menu): boolean {
    if (menu === 'export' && !this.options.exports) {
      return false
    }

    this.modal = { kind: 'menu', menu, entry: 0 }

    return true
  }

  private nextScene(key: string): void {
    this.scene += key === 'shift-left' ? -1 : 1
  }

  private openHex(): void {
    this.modal = { kind: 'type', text: '' }
  }

  private copySlot(): void {
    const hex = this.list[this.slot()]
    this.clip = hex

    if (hex) {
      this.copied = { text: hex, told: (how) => copiedColor(hex, how) }
    }
  }

  private pasteSlot(): void {
    if (this.clip) {
      this.set(this.slot(), this.clip, 'paste')
    } else {
      this.say(nothingCopied())
    }
  }

  private resetAll(): void {
    this.remember('reset-all')
    this.list = this.original
    this.lch = this.lchs()
  }

  private laid(): boolean {
    return this.layout() !== undefined
  }

  private relayout(): boolean {
    if (!this.layout()) {
      this.inspect = undefined
    }

    return false
  }

  private closeSpot(): void {
    this.inspect = undefined
  }

  private stepSpot(key: string): boolean {
    const layout = this.layout()

    if (!layout) {
      return false
    }

    const line = lineStep(key, true)
    const way = line === undefined ? SPOT_WAYS.get(key) : line < 0 ? 'up' : 'down'

    if (!way) {
      return false
    }

    this.inspect = { spot: moveSpot(layout, validSpot(layout, this.inspect?.spot), way) }

    return true
  }

  private spotScene(key: string): boolean {
    if (!this.layout()) {
      return false
    }

    this.scene += key === 'shift-left' ? -1 : 1
    this.inspect = { spot: undefined }

    return true
  }

  private adjust(tuning: Tuning, key: string, change: () => void): boolean {
    const handle = handleOf(key, this.channel === CONTRAST)

    if (!handle) {
      return false
    }

    this.stepped(tuning, handle, change)

    return true
  }

  private flipChannel(): void {
    this.channel = this.channel === CONTRAST ? 0 : CONTRAST
  }

  private closeModal(): void {
    this.modal = undefined
  }

  private focusQuit(focus: 'yes' | 'no'): void {
    this.modal = { kind: 'quit', focus }
  }

  private quit(yes: boolean): void {
    this.modal = undefined

    if (yes) {
      this.apply()
    } else {
      this.result = 'cancelled'
    }
  }

  private submitHex(typed: string): void {
    const color = parseColor(typed)

    if (!color) {
      this.say(notAColor(), 'error')

      return
    }

    this.modal = undefined
    this.take(color, 'hex')
  }

  private typeHex(typed: string, key: string): void {
    const next = edit(typed, lowered(key), (ch) => /^[0-9a-z#(),.% ]$/.test(ch) && typed.length < 28)

    if (next !== undefined) {
      this.modal = { kind: 'type', text: next }
    }
  }

  private stepChoice(modal: Modal & { kind: 'open' }, key: string): void {
    const n = Math.max(1, this.choices().length)
    this.modal = { ...modal, pick: (modal.pick + ((lineStep(key) ?? 1) < 0 ? n - 1 : 1)) % n }
  }

  private edgeChoice(modal: Modal & { kind: 'open' }, key: string): void {
    this.modal = { ...modal, pick: key === 'home' ? 0 : Math.max(0, this.choices().length - 1) }
  }

  private takeChoice(modal: Modal & { kind: 'open' }): void {
    const choice = this.choices()[modal.pick]

    if (!choice) {
      return
    }

    this.remember('open')
    this.list = listOf(choice.colors)
    this.lch = this.lchs()
    this.links = brightLinks(this.list)
    this.modal = undefined
    this.say(tookPalette(choice.name), 'ok')

    if (this.mode === 'seeds') {
      this.leaveSeeds()
    }
  }

  private filterChoices(modal: Modal & { kind: 'open' }, key: string): void {
    const next = edit(modal.filter, lowered(key), (ch) => NAME_CHAR.test(ch))

    if (next !== undefined) {
      this.modal = { kind: 'open', filter: next, pick: 0 }
    }
  }

  private stepMenu(modal: Modal & { kind: 'menu' }, key: string): void {
    const count = modal.menu === 'export' ? 3 : 2
    this.modal = { ...modal, entry: (modal.entry + ((lineStep(key, true) ?? 1) < 0 ? count - 1 : 1)) % count }
  }

  select(slot: number): void {
    if (this.mode === 'seeds' || this.modal) {
      return
    }

    if (this.tuning) {
      if (slot === this.slot()) {
        return
      }

      this.keep(this.tuning)
    }

    this.notice = undefined
    this.seat(slot)
    this.lastEdit = undefined
  }

  private seat(slot: number): void {
    this.row = slot < BASE.length ? slot : BASE.length + ((slot - BASE.length) % 8)

    if (slot >= BASE.length) {
      this.col = slot - BASE.length >= 8 ? 1 : 0
    }
  }

  grip(channel: number): void {
    this.grasp(channel)
  }

  private grasp(channel: number): Tuning | undefined {
    if (this.mode === 'seeds' || this.modal) {
      return undefined
    }

    this.notice = undefined
    const tuning = this.tuning ?? this.tune()
    this.channel = channel

    return tuning
  }

  slide(channel: number, fraction: number): void {
    const tuning = this.grasp(channel)

    if (!tuning) {
      return
    }

    const at = Math.min(1, Math.max(0, fraction))

    this.stepped(tuning, 'point', () => {
      if (channel === CONTRAST) {
        this.reach(tuning, 21 ** at)
      } else {
        this.put(tuning, alongside(channelOf(channel), at))
      }
    })
  }

  touch(): void {
    if (this.tuning) {
      this.tuning.last = undefined
    }
  }

  sow(field: number, fraction: number): void {
    const seed = SEED_FIELDS[field]

    if (this.mode !== 'seeds' || this.modal || !seed) {
      return
    }

    this.notice = undefined
    this.field = field
    const at = Math.min(1, Math.max(0, fraction))
    this.seeds = nudge({ ...this.seeds, [seed.key]: alongside(seed, at) }, seed, 0)
    this.list = listOf(grow(this.seeds))
    this.lch = this.lchs()
  }

  scroll(step: number): void {
    const clamp = (value: number, last: number) => Math.min(last, Math.max(0, value + step))

    const modal = this.modal
    const tuning = this.tuning

    if (modal?.kind === 'open') {
      this.modal = { ...modal, pick: clamp(modal.pick, Math.max(0, this.choices().length - 1)) }
    } else if (modal) {
      return
    } else if (tuning) {
      this.channel = 0
      this.stepped(tuning, 'l', () => this.step(tuning, -step))
    } else if (this.mode === 'seeds') {
      this.field = clamp(this.field, SEED_FIELDS.length - 1)
    } else {
      this.row = clamp(this.row, ROWS - 1)
      this.lastEdit = undefined
    }
  }

  hexAt(slot: number): Hex {
    return need(this.list[slot], 'the color of a slot')
  }

  originalAt(slot: number): Hex {
    return need(this.original[slot], 'the original color of a slot')
  }

  lchAt(slot: number): Oklch {
    return need(this.lch[slot], 'the lightness, chroma and hue of a slot')
  }

  lchOf(hex: Hex): Oklch {
    return lchIn(this.list, hex)
  }

  private lchs(): Oklch[] {
    return this.list.map((hex) => this.lchOf(hex))
  }

  private leaveSeeds(): void {
    this.start = this.list
    this.original = this.list
    this.links = brightLinks(this.original)
    this.seeded = true
  }

  private leave(): void {
    if (this.dirty()) {
      this.modal = { kind: 'quit', focus: 'yes' }
    } else {
      this.result = 'cancelled'
    }
  }

  private interrupt(): void {
    const asked = this.modal?.kind === 'quit'
    this.modal = undefined

    if (asked) {
      this.result = 'cancelled'

      return
    }

    this.inspect = undefined
    this.compare = false

    if (this.tuning) {
      this.keep(this.tuning)
    }

    this.leave()
  }

  private findPictures(start?: Start): void {
    if (!this.options.find) {
      this.say(picturesNeed(), 'warn')

      return
    }

    this.wants = start ? { start } : {}
  }

  private openPalettes(): void {
    if ((this.options.palettes ?? []).length > 0) {
      this.modal = { kind: 'open', filter: '', pick: 0 }
    } else {
      this.say(noOtherPalettes())
    }
  }

  viewport(cols: number, rows: number): void {
    this.size = { cols, rows }
  }

  private layout(): Layout | undefined {
    return this.size && this.view === 'slot' ? layoutOf(this.size.cols, this.size.rows, this.scene) : undefined
  }

  get roomy(): boolean {
    return this.layout() !== undefined
  }

  private reseat(): void {
    if (!this.visible(this.slot())) {
      this.land(this.row, 1)
    }
  }

  private rowShown(row: number): boolean {
    return this.visible(this.slotAt(row, 0)) || (row >= BASE.length && this.visible(this.slotAt(row, 1)))
  }

  private land(row: number, step: number): void {
    for (let i = 0; i < ROWS; i++) {
      const at = (((row + step * i) % ROWS) + ROWS) % ROWS

      if (this.rowShown(at)) {
        this.row = at

        if (at >= BASE.length && !this.visible(this.slotAt(at, this.col))) {
          this.col = 1 - this.col
        }

        return
      }
    }
  }

  choose(entry: number): void {
    if (this.modal?.kind !== 'menu') {
      return
    }

    const menu = this.modal.menu
    this.modal = undefined

    if (menu === 'import') {
      if (entry === 0) {
        this.openPalettes()
      } else {
        this.say(this.options.decode ? pasteShareCode(CODE) : shareCodesUnread(), this.options.decode ? 'info' : 'warn')
      }

      return
    }

    const exports = this.options.exports

    if (!exports) {
      return
    }

    try {
      const edited = this.edited()
      const code = exports.code(edited)
      const what = entry === 0 ? 'code' : entry === 1 ? 'command' : 'file'

      this.copied = {
        text: entry === 0 ? code : entry === 1 ? `${exports.command} ${code}` : exports.toml(edited),
        told: (how) => copiedExport(what, how),
      }
    } catch (error) {
      this.say(error instanceof Error ? error.message : String(error), 'error')
    }
  }

  private startInspect(): void {
    const layout = this.layout()

    if (!layout) {
      this.say(UNBUILT, 'warn')

      return
    }

    this.inspect = { spot: firstSpot(layout, this.slot()) }
  }

  point(spot: Spot): void {
    if (this.mode === 'seeds' || this.modal || !this.layout()) {
      return
    }

    const at = this.inspect?.spot
    const again = at !== undefined && at.pane === spot.pane && at.line === spot.line && at.run === spot.run
    this.inspect = again ? undefined : { spot }
  }

  closeInspect(): void {
    if (!this.modal) {
      this.inspect = undefined
    }
  }

  slotsHere(): { text: number; ground: number } | undefined {
    const layout = this.layout()
    const spot = this.inspect?.spot

    return layout && spot ? slotsAt(layout, spot) : undefined
  }

  private jump(): void {
    const here = this.slotsHere()

    if (!here) {
      return
    }

    const slot = here.ground !== 0 ? here.ground : here.text
    this.inspect = undefined
    this.show(slot)
    this.select(slot)
  }

  private show(slot: number): void {
    if (!this.visible(slot)) {
      this.changedOnly = false
    }
  }

  openSlot(slot: number): void {
    if (this.mode === 'seeds' || this.modal) {
      return
    }

    const tuning = this.tuning
    const again = tuning !== undefined && slot === this.slot()

    if (tuning) {
      this.keep(tuning)
    }

    if (again) {
      return
    }

    this.inspect = undefined
    this.show(slot)
    this.select(slot)
    this.tune()
  }

  dismiss(): void {
    const tuning = this.tuning

    if (!tuning || (this.modal && this.modal.kind !== 'type')) {
      return
    }

    this.modal = undefined
    this.keep(tuning)
  }

  plane(lightness: number, chroma: number): void {
    const tuning = this.grasp(0)

    if (!tuning) {
      return
    }

    this.stepped(tuning, 'point', () => {
      this.channel = 0
      this.put(tuning, lightness)
      this.channel = 1
      this.put(tuning, chroma)
    })
  }

  private linkKey(): void {
    const slot = this.slot()

    if (slot < BASE.length) {
      this.say(linkNeedsAnsi(), 'warn')

      return
    }

    const normal = BASE.length + ((slot - BASE.length) % 8)
    const bright = normal + 8
    const names = [slotLabel(bright).name, slotLabel(normal).name] as const

    if (!this.tuning) {
      this.remember('link')
    }

    if (this.links.has(bright)) {
      this.unlink(bright)
      this.say(linkMoved(...names, false))

      return
    }

    this.link(normal, bright)
    this.say(linkMoved(...names, true))
  }

  private link(normal: number, bright: number): void {
    this.links = new Map(this.links).set(bright, offsetOf(this.lchAt(normal), this.lchAt(bright)))
  }

  private unlink(bright: number): void {
    this.links = new Map(this.links.entries().filter(([slot]) => slot !== bright))
  }

  private nextMiss(way: number): void {
    const order = gridOrder()
    const bad = this.misses()

    if (bad.size === 0) {
      this.say(passesEveryCheck(), 'ok')

      return
    }

    const at = order.indexOf(this.slot())

    for (let i = 1; i <= order.length; i++) {
      const slot = need(order[(((at + way * i) % order.length) + order.length) % order.length], 'a slot of the grid')

      if (bad.has(slot)) {
        this.seat(slot)

        return
      }
    }
  }

  private tune(): Tuning {
    const tuning: Tuning = { from: this.record(), holds: new Map(), steps: [], redos: [], last: undefined }
    this.lastEdit = 'tune'
    this.tuning = tuning
    this.hold(tuning)

    return tuning
  }

  private keep(tuning: Tuning): void {
    const { from } = tuning

    if (this.list.every((c, i) => c === from.list[i]) && sameLinks(this.links, from.links)) {
      this.history = this.history.filter((snap) => snap !== from)
    }

    this.tuning = undefined
  }

  private cancel(tuning: Tuning): void {
    const { from } = tuning
    const at = this.history.lastIndexOf(from)

    if (at >= 0) {
      this.history = this.history.slice(0, at)
    }

    this.restore(from)
    this.tuning = undefined
  }

  private hold(tuning: Tuning): void {
    for (const slot of this.scoped()) {
      if (!tuning.holds.has(slot)) {
        tuning.holds.set(slot, this.lchAt(slot).c)
      }
    }
  }

  scoped(): number[] {
    return scopeSlots(this.scope, this.slot())
  }

  private stepped(tuning: Tuning, handle: string, change: () => void): void {
    const before: Step = { ...this.snapshot(), holds: new Map(tuning.holds) }

    change()

    if (this.list.every((c, i) => c === before.list[i])) {
      return
    }

    if (handle !== tuning.last || JUMPS.has(handle)) {
      tuning.steps.push(before)
      tuning.redos = []
    }

    tuning.last = handle
  }

  private unstep(tuning: Tuning): void {
    const last = tuning.steps.pop()

    if (!last) {
      this.say(nothingToUndo())

      return
    }

    tuning.redos.push({ ...this.snapshot(), holds: tuning.holds })
    this.lay(tuning, last)
  }

  private restep(tuning: Tuning): void {
    const next = tuning.redos.pop()

    if (!next) {
      this.say(nothingToRedo())

      return
    }

    tuning.steps.push({ ...this.snapshot(), holds: tuning.holds })
    this.lay(tuning, next)
  }

  private lay(tuning: Tuning, step: Step): void {
    this.list = step.list
    this.lch = step.lch
    this.links = step.links
    tuning.holds = step.holds
    tuning.last = undefined
  }

  private stepLightness(tuning: Tuning, key: string): void {
    this.channel = 0
    this.step(tuning, (key === 'up' || key === 'pgup' ? 1 : -1) * (key.startsWith('pg') ? FAST : 1))
  }

  private stepChroma(tuning: Tuning, key: string): void {
    const sign = key === 'left' ? -1 : 1

    if (this.channel === CONTRAST) {
      this.reach(tuning, this.ratio() + sign * 0.1)
    } else {
      this.channel = 1
      this.step(tuning, sign)
    }
  }

  private stepHue(tuning: Tuning, key: string): void {
    const sign = key === 'shift-left' ? -1 : 1

    if (this.channel === CONTRAST) {
      this.reach(tuning, this.ratio() + sign * 0.5)
    } else {
      this.channel = 2
      this.step(tuning, sign * HUE_STEP)
    }
  }

  private nudgeHue(tuning: Tuning, key: string): void {
    if (this.channel !== CONTRAST) {
      this.channel = 2
      this.step(tuning, key === ',' ? -1 : 1)
    }
  }

  private edgeValue(tuning: Tuning, key: string): void {
    if (this.channel === CONTRAST) {
      this.reach(tuning, key === 'home' ? (this.partner().floor ?? 1) : 21)
    } else {
      const channel = channelOf(this.channel)
      this.put(tuning, key === 'home' ? channel.min : channel.wraps ? channel.max - channel.step : channel.max)
    }
  }

  private setLevel(tuning: Tuning, key: string): void {
    if (this.channel === CONTRAST) {
      if (key !== '0') {
        this.reach(tuning, Number(key))
      }
    } else {
      const channel = channelOf(this.channel)
      this.put(tuning, channel.min + ((channel.max - channel.min) * Number(key)) / 10)
    }
  }

  private rescope(): void {
    if (this.slot() < BASE.length) {
      this.say(baseMovesAlone(), 'warn')

      return
    }

    const at = SCOPES.indexOf(this.scope)

    for (let i = 1; i <= SCOPES.length; i++) {
      const next = need(SCOPES[(at + i) % SCOPES.length], 'a scope')

      if (next === 'this' || scopeSlots(next, this.slot()).length > 1) {
        this.scopeTo(next)

        return
      }
    }
  }

  scopeTo(scope: Scope): void {
    const tuning = this.tuning

    if (!tuning || this.modal || this.slot() < BASE.length) {
      return
    }

    if (scope !== 'this' && scopeSlots(scope, this.slot()).length <= 1) {
      return
    }

    this.scope = scope
    this.hold(tuning)
    const n = this.scoped().length
    this.say(scopeMoves(n))
  }

  entryTo(entry: number): void {
    if (this.modal?.kind === 'menu') {
      this.modal = { ...this.modal, entry }
    }
  }

  formatTo(format: Format): void {
    this.format = format
  }

  pickTo(pick: number): void {
    if (this.modal?.kind === 'open') {
      this.modal = { ...this.modal, pick }
    }
  }

  fieldTo(field: number): void {
    if (!this.modal && this.mode === 'seeds') {
      this.field = field
    }
  }

  viewTo(view: PaletteEditor['view']): void {
    if (!this.modal && this.mode !== 'seeds') {
      this.view = view
    }
  }

  sceneTo(scene: number): void {
    if (!this.modal) {
      this.scene = scene
    }
  }

  closeHelp(): void {
    if (this.modal?.kind === 'help') {
      this.modal = undefined
    }
  }

  takeCopied(): Copying | undefined {
    const copied = this.copied
    this.copied = undefined

    return copied
  }

  copiedAs(copied: Copying, how: Copied): void {
    this.say(copied.told(how), how === 'copied' ? 'ok' : 'info')
  }

  takeWants(): { start?: Start } | undefined {
    const wants = this.wants
    this.wants = undefined

    return wants
  }

  partner(): Partner {
    return partnerOf(this.list, this.slot())
  }

  ratio(): number {
    return contrast(this.hexAt(this.slot()), this.hexAt(this.partner().against))
  }

  origin(): { hex: Hex; lch: Oklch; ratio: number } | undefined {
    const slot = this.slot()
    const hex = this.originalAt(slot)

    if (hex === this.list[slot]) {
      return undefined
    }

    return { hex, lch: this.lchOf(hex), ratio: contrast(hex, this.originalAt(this.partner().against)) }
  }

  private reach(tuning: Tuning, target: number): void {
    const slot = this.slot()
    const at = this.lchAt(slot)
    const against = this.hexAt(this.partner().against)
    const solved = solveLightness(this.hexAt(slot), at, tuning.holds.get(slot) ?? at.c, against, target)

    if (solved.stops !== undefined) {
      this.say(ratioStops(solved.stops.toFixed(2)), 'warn')
    }

    this.lch = this.lch.with(slot, solved.lch)
    this.list = this.list.with(slot, solved.hex)
  }

  private step(tuning: Tuning, steps: number): void {
    const channel = channelOf(this.channel)
    const was = this.lchAt(this.slot())[channel.key]
    this.put(tuning, was + channel.step * steps)
  }

  private put({ holds }: Tuning, raw: number): void {
    const slot = this.slot()
    const channel = channelOf(this.channel)

    const value = channel.wraps
      ? ((raw % channel.max) + channel.max) % channel.max
      : clamp(raw, channel.min, channel.max)

    const rounded = Math.round(value * 10_000) / 10_000
    const at = this.lchAt(slot)
    const others = this.scoped().filter((s) => s !== slot)
    const round = (n: number) => Math.round(n * 10_000) / 10_000

    if (channel.key === 'c') {
      const most = room(at.l, at.h)

      if (rounded > most) {
        this.say(chromaStops(most.toFixed(3)), 'warn')
      }

      const next = Math.min(rounded, most)
      const delta = next - at.c
      holds.set(slot, next)
      this.place(slot, at.l, next, at.h)

      for (const s of others) {
        const o = this.lchAt(s)
        const want = round(clamp((holds.get(s) ?? o.c) + delta, 0, C_MAX))
        holds.set(s, want)
        this.place(s, o.l, want, o.h)
      }

      this.trail([slot, ...others])

      return
    }

    const delta = channel.key === 'h' ? ((((rounded - at.h) % 360) + 540) % 360) - 180 : rounded - at.l
    this.place(
      slot,
      channel.key === 'l' ? rounded : at.l,
      holds.get(slot) ?? at.c,
      channel.key === 'h' ? rounded : at.h,
    )

    if (channel.key === 'h' && grey(this.hexAt(slot))) {
      this.say(greyNeedsChroma(), 'warn')
    }

    for (const s of others) {
      const o = this.lchAt(s)
      this.place(
        s,
        channel.key === 'l' ? round(clamp(o.l + delta, 0, 1)) : o.l,
        holds.get(s) ?? o.c,
        channel.key === 'h' ? round((((o.h + delta) % 360) + 360) % 360) : o.h,
      )
    }

    this.trail([slot, ...others])
  }

  private trail(moved: number[]): void {
    const among = new Set(moved)

    for (const [bright, by] of this.links) {
      const normal = bright - 8

      if (among.has(bright) && !among.has(normal)) {
        this.unlink(bright)
      } else if (among.has(normal) && !among.has(bright)) {
        const moved = following(this.lchAt(normal), by)
        this.lch = this.lch.with(bright, moved.lch)
        this.list = this.list.with(bright, moved.hex)
      }
    }
  }

  private place(slot: number, l: number, c: number, h: number): void {
    const at = placed(l, c, h)
    this.lch = this.lch.with(slot, at.lch)
    this.list = this.list.with(slot, at.hex)
  }

  private take(color: Hex, edit: string): void {
    const tuning = this.tuning
    const slot = this.slot()

    if (!tuning) {
      this.set(slot, color, edit)

      return
    }

    this.stepped(tuning, edit, () => {
      this.list = this.list.with(slot, color)
      this.lch = this.lch.with(slot, this.lchOf(color))
      tuning.holds.set(slot, this.lchAt(slot).c)
      this.trail([slot])
    })
  }

  private snapshot(): Snapshot {
    return { list: this.list, lch: this.lch, links: this.links }
  }

  private record(): Snapshot {
    const now = this.snapshot()
    this.history.push(now)
    this.future = []

    return now
  }

  private remember(edit: string): void {
    if (edit !== this.lastEdit || ALWAYS.has(edit)) {
      this.record()
    }

    this.lastEdit = edit
  }

  private set(slot: number, color: Hex, edit: string): void {
    if (!isHex(color) || this.list[slot] === color) {
      return
    }

    this.remember(edit)
    this.list = this.list.with(slot, color)
    this.lch = this.lch.with(slot, this.lchOf(color))
    this.trail([slot])
  }

  private follow(): void {
    if (this.row < BASE.length) {
      this.say(followNeedsAnsi(), 'warn')

      return
    }

    const normal = this.row
    const bright = this.row + 8
    const from = this.lchAt(normal)
    this.remember('follow')
    this.place(bright, clamp(from.l + 0.06, 0, 1), from.c, from.h)
    this.link(normal, bright)
    this.seat(bright)
    this.say(follows(slotLabel(bright).name, slotLabel(normal).name), 'ok')
  }

  private fix(): void {
    const theme = gatedOf(this.list)

    const {
      theme: fixed,
      moves,
      left,
    } = fixGate({ ...theme, selectionBackground: need(theme.selectionBackground, 'the selection color of a draft') })

    if (moves.length === 0) {
      const passes = check(theme).length === 0
      this.say(passes ? alreadyPasses() : noColorFixes(), passes ? 'ok' : 'warn')

      return
    }

    this.remember('fix')

    const next = listOf({
      ...this.colors(),
      foreground: fixed.foreground,
      selection: fixed.selectionBackground,
      ansi: fixed.ansi,
    })

    const was = this.list
    this.list = next
    this.lch = next.map((c, i) => (c === was[i] ? this.lchAt(i) : this.lchOf(c)))
    this.say(fixMoved(moves.length, left.length === 0), left.length === 0 ? 'ok' : 'info')
  }

  apply(): void {
    if (this.modal) {
      return
    }

    if (this.tuning) {
      this.keep(this.tuning)
    }

    const problem = this.options.check(this.edited())

    if (problem) {
      this.say(problem, 'error')

      return
    }

    this.result = 'applied'
  }

  kept(): Kept[] {
    const versions = (this.options.versions ?? [])
      .toReversed()
      .map((version): Kept => ({ at: version.at, original: false, list: listOf(version.colors) }))
      .filter((one) => one.at !== undefined || !same(one.list, this.original))

    const latest = versions[0]?.list
    const hide = latest !== undefined && same(latest, this.original)

    return [...versions, ...(hide ? [] : [{ at: undefined, original: true, list: this.original }])]
  }

  keptAt(): number {
    return this.kept().findIndex((one) => same(one.list, this.list))
  }

  takeVersion(index: number): void {
    const one = this.kept()[index]

    if (!one || this.mode === 'seeds' || this.modal || same(one.list, this.list)) {
      return
    }

    if (this.tuning) {
      this.keep(this.tuning)
    }

    this.remember('version')
    this.list = one.list
    this.lch = this.lchs()
    this.links = brightLinks(this.list)
  }

  private stepVersion(way: number): void {
    const count = this.kept().length
    const at = this.keptAt()
    this.takeVersion(Math.max(0, Math.min(count - 1, at < 0 ? (way > 0 ? 0 : count - 1) : at + way)))
  }

  private undo(): void {
    const last = this.history.pop()

    if (!last) {
      this.say(nothingToUndo())

      return
    }

    this.future.push(this.snapshot())
    this.restore(last)
  }

  private redo(): void {
    const next = this.future.pop()

    if (!next) {
      this.say(nothingToRedo())

      return
    }

    this.history.push(this.snapshot())
    this.restore(next)
  }

  private restore(snap: Snapshot): void {
    this.list = snap.list
    this.lch = snap.lch
    this.links = snap.links
    this.lastEdit = undefined
  }
}
