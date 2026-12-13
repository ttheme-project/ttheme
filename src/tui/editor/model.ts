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
} from '../../core/builder-layout.ts'
import { contrast, type Hex, isHex, type Oklch } from '../../core/color.ts'
import { boundOf, check, GATE_RULES, measure, missedRules, shownOf } from '../../core/contrast.ts'
import { CODE } from '../../core/draft.ts'
import { fixGate } from '../../core/fix.ts'
import { need } from '../../core/need.ts'
import { type Colors, grow, nudge, SEED_FIELDS, SEEDS, type Seeds } from '../../core/seeds.ts'
import { BASE, colorsOf, type Format, gatedOf, listOf, misses, PAIRS, ruleSlots, slotLabel } from '../../core/slots.ts'
import { characters, inert } from '../../core/text.ts'
import { type Partner, parseColor, partnerOf } from '../../core/tune.ts'
import type { Copied } from '../../messages/clip.ts'
import {
  alreadyPasses,
  backToBuilder,
  based,
  copiedColor,
  copiedExport,
  fixMoved,
  followNeedsAnsi,
  follows,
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
  shareCodesUnread,
  tookPalette,
  tookShareCode,
  unbuilt,
} from '../../messages/tui/palette-editor.ts'
import type { Tone } from '../bar.ts'
import { cycling, editing, LINE_KEYS } from '../behaviors.ts'
import { pastedRefs, type Start } from '../find/attach.ts'
import { Help } from '../help.ts'
import { lineStep } from '../keys.ts'
import { type Action, ANY, dispatch } from '../kit/action.ts'
import type { Component, Item, Snapshot as ScreenSnapshot } from '../kit/component.ts'
import { dialog, form, listbox, textbox } from '../kit/components.ts'
import { History } from './history.ts'
import { Swatches } from './swatches.ts'
import { editorLegend, editorTopics } from './topics.ts'
import { alongside, clamp, FAST, type Scope, Tuner } from './tuning.ts'
import type {
  Base,
  Choice,
  Copying,
  Edited,
  EditorOptions,
  Found,
  Kept,
  Layer,
  Menu,
  Modal,
  Mode,
  Tuning,
} from './types.ts'

const ROWS = BASE.length + PAIRS.length

const UNBUILT = unbuilt(TABS_COLS, TABS_ROWS)

function gridOrder(): number[] {
  return Array.from({ length: ROWS }, (_, row) => (row < BASE.length ? [row] : [row, row + 8])).flat()
}

function isPicture(text: string): boolean {
  const trimmed = text.trim()

  return /^https?:\/\/\S+$/i.test(trimmed) || pastedRefs(trimmed).length > 0
}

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

const NAME_CHAR = /^[a-z0-9@/-]$/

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

export type Editing = Readonly<PaletteEditor>

export class PaletteEditor {
  seeds: Seeds = SEEDS
  field = 0
  start: Hex[]
  original: Hex[]
  row = 0
  col = 0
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
  private clip: Hex | undefined
  private readonly swatches: Swatches
  private readonly history: History
  private readonly tuner: Tuner

  constructor(options: EditorOptions) {
    this.options = options
    this.tone = options.tone === true
    this.fresh = options.colors === undefined
    const list = listOf(options.colors ?? grow(this.seeds))
    this.start = list
    this.original = options.original ? listOf(options.original) : list
    this.swatches = new Swatches(list, this.original)
    this.history = new History(this.swatches)
    this.tuner = new Tuner({
      swatches: this.swatches,
      history: this.history,
      slot: () => this.slot(),
      say: (text, tone) => this.say(text, tone),
      partner: () => this.partner(),
      ratio: () => this.ratio(),
      originalAt: (slot) => this.originalAt(slot),
      set: (slot, color, edit) => this.set(slot, color, edit),
      openHex: () => this.openHex(),
      linkKey: () => this.linkKey(),
      apply: () => this.apply(),
    })
    this.pictures = options.pictures ?? 0
    this.startPictures = this.pictures

    if (options.notice) {
      this.say(options.notice)
    }
  }

  get list(): Hex[] {
    return this.swatches.list
  }

  get lch(): Oklch[] {
    return this.swatches.lch
  }

  get channel(): number {
    return this.tuner.channel
  }

  get scope(): Scope {
    return this.tuner.scope
  }

  get mode(): Mode {
    return this.tuner.tuning ? 'tune' : this.fresh && !this.seeded ? 'seeds' : 'list'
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
      on: this.swatches.links.has(bright),
      lift: this.lchAt(bright).l - this.lchAt(normal).l,
    }
  }

  linkOf(slot: number): number | undefined {
    return this.swatches.links.has(slot) ? slot - 8 : undefined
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
    return this.tuner.held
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
      this.history.remember('open')
      this.swatches.open(listOf(drawn))
      this.say(tookShareCode(), 'ok')

      return
    }

    const color = parseColor(text)

    if (!color) {
      this.say(notAColor(), 'error')

      return
    }

    this.modal = undefined
    this.tuner.take(color, 'paste')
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
        return modal.help.component()
      case 'quit':
        return dialog('quit', this.quitActions(modal.focus), { value: modal.focus })
      case 'type':
        return textbox('hex', modal.text, this.hexActions(modal.text))
      case 'open': {
        const choices = this.choices()

        const names = {
          value: () => choices[modal.pick]?.name ?? '',
          items: () => choices.map(({ name }) => ({ value: name, label: name })),
        }

        return listbox('open', names, this.openActions(modal), { text: modal.filter })
      }

      case 'menu':
        return dialog(modal.menu, this.menuActions(modal), { value: String(modal.entry) })
      default:
        return this.baseOf([...this.preludeActions(), ...this.modeActions()])
    }
  }

  private baseOf(actions: Action[]): Component {
    if (this.tuner.tuning) {
      return form('tune', actions, { value: String(this.channel), text: this.hexAt(this.slot()) })
    }

    if (this.mode === 'seeds') {
      return form('seeds', actions, {
        value: SEED_FIELDS[this.field]?.key ?? '',
        items: () => SEED_FIELDS.map(({ key, label }) => ({ value: key, label })),
      })
    }

    const slots = { value: () => String(this.slot()), items: () => this.slotItems() }

    return listbox(this.base() === 'inspect' ? 'inspect' : 'slots', slots, actions, { seek: ['bright', 'normal'] })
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
    if (this.tuner.tuning) {
      return this.tuner.actions(this.tuner.tuning)
    }

    return this.mode === 'seeds' ? this.seedActions() : this.slotActions()
  }

  private seedActions(): Action[] {
    return [
      ...cycling(
        { at: () => this.field, count: () => SEED_FIELDS.length, to: (field) => this.fieldAt(field) },
        ['down', 'up'],
        true,
      ),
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
      { name: 'tune', keys: ['enter', 'tab'], run: () => this.tuner.start() },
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
      editing({
        text: () => typed,
        set: (text) => this.typing(text),
        accept: (ch) => /^[0-9a-z#(),.% ]$/.test(ch) && typed.length < 28,
        typed: lowered,
      }),
    ]
  }

  private openActions(modal: Modal & { kind: 'open' }): Action[] {
    return [
      { name: 'cancel', keys: ['esc'], run: () => this.closeModal() },
      ...cycling(
        { at: () => modal.pick, count: () => this.choices().length, to: (pick) => this.pickChoice(modal, pick) },
        LINE_KEYS,
        true,
      ),
      { name: 'choose', keys: ['enter'], run: () => this.takeChoice(modal) },
      editing(
        {
          text: () => modal.filter,
          set: (filter) => this.filterTo(filter),
          accept: (ch) => NAME_CHAR.test(ch),
          typed: lowered,
        },
        'filter',
      ),
    ]
  }

  private menuActions(modal: Modal & { kind: 'menu' }): Action[] {
    return [
      { name: 'close', keys: ['esc'], run: () => this.closeModal() },
      ...cycling(
        {
          at: () => modal.entry,
          count: () => (modal.menu === 'export' ? 3 : 2),
          to: (entry) => this.entryAt(modal, entry),
        },
        ['down', 'up', 'j', 'k', 'ctrl-j', 'ctrl-k'],
      ),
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

  private seedNudge(key: string): void {
    const field = need(SEED_FIELDS[this.field], 'a seed field')
    const steps = (key.endsWith('left') ? -1 : 1) * (key.startsWith('shift') ? (field.wraps ? 10 : FAST) : 1)
    this.seeds = nudge(this.seeds, field, steps)
    this.swatches.take(listOf(grow(this.seeds)))
  }

  private fieldAt(field: number): void {
    this.field = field
  }

  private typing(text: string): void {
    this.modal = { kind: 'type', text }
  }

  private pickChoice(modal: Modal & { kind: 'open' }, pick: number): void {
    this.modal = { ...modal, pick }
  }

  private filterTo(filter: string): void {
    this.modal = { kind: 'open', filter, pick: 0 }
  }

  private entryAt(modal: Modal & { kind: 'menu' }, entry: number): void {
    this.modal = { ...modal, entry }
  }

  private moveRow(key: string): void {
    const step = key === 'up' ? -1 : 1
    this.land(this.row + step, step)
    this.history.lastEdit = undefined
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
      this.history.lastEdit = undefined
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
    this.history.remember('reset-all')
    this.swatches.take(this.original)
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
    this.tuner.take(color, 'hex')
  }

  private takeChoice(modal: Modal & { kind: 'open' }): void {
    const choice = this.choices()[modal.pick]

    if (!choice) {
      return
    }

    this.history.remember('open')
    this.swatches.open(listOf(choice.colors))
    this.modal = undefined
    this.say(tookPalette(choice.name), 'ok')

    if (this.mode === 'seeds') {
      this.leaveSeeds()
    }
  }

  select(slot: number): void {
    if (this.mode === 'seeds' || this.modal) {
      return
    }

    if (this.tuner.tuning) {
      if (slot === this.slot()) {
        return
      }

      this.tuner.keep(this.tuner.tuning)
    }

    this.notice = undefined
    this.seat(slot)
    this.history.lastEdit = undefined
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

    return this.tuner.grasp(channel)
  }

  slide(channel: number, fraction: number): void {
    const tuning = this.grasp(channel)

    if (!tuning) {
      return
    }

    this.tuner.slide(tuning, channel, fraction)
  }

  touch(): void {
    this.tuner.touch()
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
    this.swatches.take(listOf(grow(this.seeds)))
  }

  scroll(step: number): void {
    const clamp = (value: number, last: number) => Math.min(last, Math.max(0, value + step))

    const modal = this.modal
    const tuning = this.tuner.tuning

    if (modal?.kind === 'open') {
      this.modal = { ...modal, pick: clamp(modal.pick, Math.max(0, this.choices().length - 1)) }
    } else if (modal) {
      return
    } else if (tuning) {
      this.tuner.scroll(tuning, step)
    } else if (this.mode === 'seeds') {
      this.field = clamp(this.field, SEED_FIELDS.length - 1)
    } else {
      this.row = clamp(this.row, ROWS - 1)
      this.history.lastEdit = undefined
    }
  }

  hexAt(slot: number): Hex {
    return this.swatches.hexAt(slot)
  }

  originalAt(slot: number): Hex {
    return need(this.original[slot], 'the original color of a slot')
  }

  lchAt(slot: number): Oklch {
    return this.swatches.lchAt(slot)
  }

  lchOf(hex: Hex): Oklch {
    return this.swatches.lchOf(hex)
  }

  private leaveSeeds(): void {
    this.start = this.list
    this.original = this.list
    this.swatches.relink(this.original)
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

    if (this.tuner.tuning) {
      this.tuner.keep(this.tuner.tuning)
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

    const tuning = this.tuner.tuning
    const again = tuning !== undefined && slot === this.slot()

    if (tuning) {
      this.tuner.keep(tuning)
    }

    if (again) {
      return
    }

    this.inspect = undefined
    this.show(slot)
    this.select(slot)
    this.tuner.start()
  }

  dismiss(): void {
    const tuning = this.tuner.tuning

    if (!tuning || (this.modal && this.modal.kind !== 'type')) {
      return
    }

    this.modal = undefined
    this.tuner.keep(tuning)
  }

  plane(lightness: number, chroma: number): void {
    const tuning = this.grasp(0)

    if (!tuning) {
      return
    }

    this.tuner.plane(tuning, lightness, chroma)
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

    if (!this.tuner.tuning) {
      this.history.remember('link')
    }

    if (this.swatches.links.has(bright)) {
      this.swatches.unlink(bright)
      this.say(linkMoved(...names, false))

      return
    }

    this.swatches.link(normal, bright)
    this.say(linkMoved(...names, true))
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

  scoped(): number[] {
    return this.tuner.scoped()
  }

  scopeTo(scope: Scope): void {
    const tuning = this.tuner.tuning

    if (!tuning || this.modal || this.slot() < BASE.length) {
      return
    }

    this.tuner.scopeTo(tuning, scope)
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

  private set(slot: number, color: Hex, edit: string): void {
    if (!isHex(color) || this.list[slot] === color) {
      return
    }

    this.history.remember(edit)
    this.swatches.put(slot, color)
    this.swatches.trail([slot])
  }

  private follow(): void {
    if (this.row < BASE.length) {
      this.say(followNeedsAnsi(), 'warn')

      return
    }

    const normal = this.row
    const bright = this.row + 8
    const from = this.lchAt(normal)
    this.history.remember('follow')
    this.swatches.place(bright, clamp(from.l + 0.06, 0, 1), from.c, from.h)
    this.swatches.link(normal, bright)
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

    this.history.remember('fix')

    const next = listOf({
      ...this.colors(),
      foreground: fixed.foreground,
      selection: fixed.selectionBackground,
      ansi: fixed.ansi,
    })

    this.swatches.fixed(next)
    this.say(fixMoved(moves.length, left.length === 0), left.length === 0 ? 'ok' : 'info')
  }

  apply(): void {
    if (this.modal) {
      return
    }

    if (this.tuner.tuning) {
      this.tuner.keep(this.tuner.tuning)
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

    if (this.tuner.tuning) {
      this.tuner.keep(this.tuner.tuning)
    }

    this.history.remember('version')
    this.swatches.open(one.list)
  }

  private stepVersion(way: number): void {
    const count = this.kept().length
    const at = this.keptAt()
    this.takeVersion(Math.max(0, Math.min(count - 1, at < 0 ? (way > 0 ? 0 : count - 1) : at + way)))
  }

  private undo(): void {
    if (!this.history.undo()) {
      this.say(nothingToUndo())
    }
  }

  private redo(): void {
    if (!this.history.redo()) {
      this.say(nothingToRedo())
    }
  }
}
