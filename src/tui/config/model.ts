import type { Writable } from 'node:stream'
import { messageOf } from '../../core/caught.ts'
import type { Hex } from '../../core/color.ts'
import { characters, inert } from '../../core/text.ts'
import * as say from '../../messages/tui/config.ts'
import { isPresetSetting } from '../../store/wiring.ts'
import type { Tone } from '../bar.ts'
import { choosing, clearing, editing, into, navigation } from '../behaviors.ts'
import { Field as Input } from '../field.ts'
import { Help } from '../help.ts'
import { History } from '../history.ts'
import { HUB_PRESET, HUB_UPDATE, hubGoto, hubSpan, type HubTab, hubTo } from '../hub.ts'
import { capsFor, useCaps } from '../keycaps.ts'
import type { Mouse } from '../keys.ts'
import { type Action, dispatch } from '../kit/action.ts'
import type { Component, Snapshot } from '../kit/component.ts'
import { chooser, type Choosing, dialog, listbox, textbox } from '../kit/components.ts'
import type { ReleaseLine } from '../notice.ts'
import { SearchHint } from '../palette-prompt.ts'
import { promptFx } from '../palette-rows.ts'
import { type Paint, painter } from '../style.ts'
import { Slides } from '../track.ts'
import { undoing } from '../undoing.ts'
import { type Hit, spotOf } from '../zones.ts'
import {
  cycled,
  defaultOf,
  editable,
  type Effect,
  type Field,
  fieldsFor,
  type Name,
  NEW_PRESET,
  PRESET,
  shown,
  stepped,
  ticked,
  ticks,
  typedValue,
} from './fields.ts'
import { Settings } from './list.ts'
import { choicesOf, type Shown, type Typing } from './panel.ts'
import { configLegend, configTopics, type TopicsHost } from './topics.ts'
import { type ConfigIo, type ConfigOptions, isSpot, type PresetsIo, type Report, type Saved } from './types.ts'
import { Values } from './values.ts'

export type Modal =
  | { readonly kind: 'help'; readonly help: Help }
  | { readonly kind: 'keys' }
  | { readonly kind: 'leave'; readonly to: number | undefined; readonly at: number }
  | { readonly kind: 'drop'; readonly name: string; readonly at: number }

type State = 'active' | 'cancel'

interface Settled {
  saved: Saved
  switched?: Saved
}

interface Entry {
  field: Field
  text: Input
  error?: string
}

const ROLES: Record<Field['kind'], Choosing | 'textbox'> = {
  switch: 'switch',
  choice: 'radiogroup',
  multi: 'group',
  number: 'spinbutton',
  text: 'textbox',
}

export type View = Readonly<Config>

export class Config {
  readonly p: Paint
  readonly color: boolean
  readonly hub: HubTab | undefined
  readonly slides = new Slides()
  readonly fields: readonly Field[]
  readonly values: Values
  private readonly history = new History<ReadonlyMap<Name, string>>({
    take: () => this.values.all(),
    put: (values) => this.restore(values),
    same: (one, other) => one.entries().every(([name, value]) => other.get(name) === value),
  })
  readonly list: Settings
  readonly filter = new Input()
  readonly hint: SearchHint
  readonly path: string
  readonly presetPath: string | undefined
  readonly owns: boolean
  readonly output: (Writable & { columns?: number; rows?: number }) | undefined
  readonly topicsHost: TopicsHost
  private readonly io: ConfigIo
  private readonly presets: PresetsIo | undefined
  private readonly release: (() => ReleaseLine) | undefined
  private readonly byName: ReadonlyMap<Name, Field>
  private readonly cursors = new Map<Name, number>()
  private goto: number | undefined
  private leaving: { to: number | undefined } | undefined
  private saving: Promise<void> = Promise.resolve()
  private keysShown: string
  private end: () => void = () => {}
  readonly ended = new Promise<'cancel'>((resolve) => {
    this.end = () => resolve('cancel')
  })
  standing: ReleaseLine | undefined
  inks: readonly Hex[] | undefined
  modal: Modal | undefined
  entry: Entry | undefined
  notice: { text: string; tone: Tone } | undefined
  busy: string | undefined
  state: State = 'active'
  beat = 0
  request: () => void = () => {}

  constructor(opts: ConfigOptions) {
    this.color = opts.color ?? true
    this.p = painter(this.color)
    this.hub = opts.hub

    if (opts.hub && opts.from) {
      this.slides.seed('hub', hubSpan(opts.from))
    }

    this.inks = opts.mark
    this.release = opts.release
    this.standing = opts.release?.()
    this.path = opts.path
    this.presetPath = opts.presetPath
    this.io = opts.io
    this.presets = opts.presets
    this.owns = opts.owns ?? false
    this.output = opts.output
    const presets = opts.presets
    this.fields = fieldsFor(opts.modes, presets && { rows: presets.rows(), check: (typed) => presets.check(typed) })
    this.byName = new Map(this.fields.map((field) => [field.name, field]))
    this.values = new Values(this.fields, opts.saved, opts.held, opts.env)
    this.list = new Settings(this.fields)
    this.keysShown = this.valueOf('TTHEME_KEYS')
    this.hint = new SearchHint(
      promptFx(this.valueOf('TTHEME_FX')),
      () => this.example(),
      () => this.request(),
    )
    this.topicsHost = {
      hub: this.hub,
      key: (key) => this.key(key),
      tick: () => this.toggle(),
      save: () => this.save(),
      dirty: () => this.values.dirty(),
    }
  }

  next(): number | undefined {
    return this.goto
  }

  idle(): Promise<void> {
    return this.saving
  }

  focusedField(): Field | undefined {
    return this.list.focused()
  }

  valueOf(name: Name): string {
    const field = this.byName.get(name)

    return field ? this.values.value(field) : ''
  }

  keyed(): boolean {
    return this.valueOf('TTHEME_HELP_BOX') !== 'off'
  }

  pointing(): boolean {
    return this.valueOf('TTHEME_MOUSE') !== 'off'
  }

  cursor(field: Field): number {
    return Math.min(field.choices.length - 1, Math.max(0, this.cursors.get(field.name) ?? 0))
  }

  shownOf(field: Field): Shown {
    const typing: Typing | undefined =
      this.entry?.field === field
        ? { text: this.entry.text.value, ...(this.entry.error ? { error: this.entry.error } : {}) }
        : undefined

    const scope = this.scopeOf(field)

    return {
      p: this.p,
      field,
      value: this.values.value(field),
      saved: this.values.saved(field),
      locked: this.values.locked(field),
      cursor: this.cursor(field),
      ...(scope ? { scope } : {}),
      ...(typing ? { typing } : {}),
    }
  }

  fileOf(field: Field | undefined): string {
    return field && this.presetPath !== undefined && isPresetSetting(field.name) ? this.presetPath : this.path
  }

  private filesOf(names: readonly Name[]): string[] {
    return [...new Set(names.map((name) => this.fileOf(this.byName.get(name))))]
  }

  private scopeOf(field: Field): 'preset' | 'common' | undefined {
    const presets = this.byName.get(PRESET)?.choices.filter((choice) => choice.value !== NEW_PRESET) ?? []

    if (field.name === PRESET || presets.length < 2) {
      return undefined
    }

    return isPresetSetting(field.name) ? 'preset' : 'common'
  }

  hinting(): boolean {
    return this.filter.value === '' && this.entry === undefined
  }

  key(key: string): void {
    if (this.busy !== undefined) {
      dispatch(this.busyActions(), key)

      return
    }

    this.notice = undefined

    if (key === 'ctrl-c') {
      this.interrupt()

      return
    }

    const modal = this.modal

    if (modal?.kind === 'keys') {
      this.modal = undefined

      if (dispatch(this.tipsActions(), key)) {
        return
      }
    }

    if (modal?.kind === 'help') {
      const answer = modal.help.key(key)

      if (answer !== 'stay') {
        const run = answer === 'run' ? modal.help.chosen()?.run : undefined
        this.modal = undefined
        run?.()
      }

      return
    }

    dispatch(this.focused().actions, key)
  }

  pasted(text: string): void {
    if (this.busy !== undefined) {
      return
    }

    if (this.modal?.kind === 'help') {
      this.modal.help.paste(text)
    } else if (this.entry) {
      const { accept } = this.entry.field
      const kept = accept ? characters(text).filter((ch) => accept(ch)) : [text]
      this.entry.text.paste(kept.join(''))
      this.entry.error = undefined
    } else if (this.modal === undefined) {
      this.filter.paste(text)
      this.typed()
    }
  }

  describe(): Snapshot {
    const focused = this.focused()
    const field = this.list.focused()

    return {
      screen: 'config',
      focused: focused.id,
      components: this.modal || !field ? [focused] : [focused, this.choicesOf(field)],
    }
  }

  private choicesOf(field: Field): Component {
    const value = this.values.value(field)
    const role = ROLES[field.kind]

    if (role === 'textbox') {
      return textbox('choices', value, [], { value })
    }

    return chooser(
      'choices',
      role,
      {
        value: () => value,
        items: () => choicesOf(field, value).map((choice) => ({ value: choice.value, label: choice.label })),
      },
      [],
      { text: shown(field, value) },
    )
  }

  private focused(): Component {
    const modal = this.modal

    if (modal?.kind === 'help') {
      return modal.help.component()
    }

    if (modal?.kind === 'keys') {
      return dialog('keys', this.tipsActions())
    }

    if (modal?.kind === 'leave') {
      return dialog('leave', this.leaveActions(modal.to, modal.at), { value: String(modal.at) })
    }

    if (modal?.kind === 'drop') {
      return dialog('drop', this.dropActions(modal.name, modal.at), { value: String(modal.at) })
    }

    if (this.entry) {
      return textbox('entry', this.entry.text.value, this.entryActions(this.entry))
    }

    return listbox('settings', this.list, this.listActions(), { text: this.filter.value })
  }

  private listActions(): Action[] {
    return [
      ...navigation({ move: (delta) => this.move(delta) }),
      { name: 'section', keys: ['pgdn', 'pgup'], run: (key) => this.list.jump(key === 'pgdn' ? 1 : -1) },
      { name: 'edge', keys: ['home', 'end'], run: (key) => this.list.edge(key === 'end') },
      this.updateAction(),
      ...choosing({ step: (by) => this.step(by) }),
      { name: 'toggle', keys: [' '], enabled: () => this.filter.value === '', run: () => this.toggle() },
      { name: 'edit', keys: ['enter'], enabled: () => this.typeable(), run: () => this.begin() },
      { name: 'save', keys: ['enter'], enabled: () => this.values.dirty(), run: () => this.save() },
      clearing(
        () => this.filter.value,
        () => this.clear(),
      ),
      { name: 'leave', keys: ['esc'], run: () => this.leave(undefined) },
      { name: 'help', keys: ['?'], run: () => this.openTips() },
      ...undoing(
        {
          undo: () => this.history.undo(),
          redo: () => this.history.redo(),
          say: (text) => {
            this.notice = { text, tone: 'info' }
          },
        },
        false,
      ),
      this.switchAction(),
      {
        name: 'drop',
        keys: ['backspace', 'delete'],
        enabled: () => this.filter.value === '' && this.droppable() !== undefined,
        run: () => this.askDrop(),
      },
      editing(into(this.filter, () => this.typed())),
    ]
  }

  droppable(): string | undefined {
    const field = this.list.focused()

    if (field?.name !== PRESET || this.busy !== undefined) {
      return undefined
    }

    const name = this.values.value(field)
    const known = field.choices.some((choice) => choice.value === name && choice.value !== NEW_PRESET)

    return known && name !== this.values.saved(field) && name !== defaultOf(field) ? name : undefined
  }

  private askDrop(): void {
    const name = this.droppable()

    if (name !== undefined) {
      this.modal = { kind: 'drop', name, at: 1 }
    }
  }

  private dropActions(name: string, at: number): Action[] {
    return [
      { name: 'choose', keys: ['left', 'right'], run: (key) => this.chooseAnswer(key === 'left' ? -1 : 1, 2) },
      { name: 'confirm', keys: ['enter'], run: () => this.answerDrop(name, at === 0) },
      { name: 'yes', keys: ['y', 'Y'], run: () => this.answerDrop(name, true) },
      { name: 'no', keys: ['n', 'N', 'esc'], run: () => this.answerDrop(name, false) },
    ]
  }

  private answerDrop(name: string, yes: boolean): void {
    this.modal = undefined
    const field = this.byName.get(PRESET)

    if (!yes || !field || !this.presets) {
      return
    }

    const { written, note } = this.presets.drop(name)

    if (written) {
      field.choices = field.choices.filter((choice) => choice.value !== name)
      this.values.set(field, this.values.saved(field))
      this.history.clear()
    }

    this.notice = { text: inert(note ?? say.dropped(name)), tone: written ? 'ok' : 'error' }
    this.relive()
  }

  private entryActions(entry: Entry): Action[] {
    return [
      { name: 'done', keys: ['enter'], run: () => this.done(entry) },
      { name: 'cancel', keys: ['esc'], run: () => this.drop() },
      editing({
        text: () => entry.text.value,
        set: (next) => {
          entry.text.value = next
          entry.error = undefined
        },
        accept: (ch) => entry.field.accept?.(ch) ?? true,
      }),
    ]
  }

  private busyActions(): Action[] {
    return [
      { name: 'leave', keys: ['esc', 'ctrl-c'], run: () => this.leaveAfter(undefined) },
      {
        name: 'switch',
        keys: ['tab', 'shift-tab'],
        run: (key) => {
          if (this.hub) {
            this.leaveAfter(hubGoto(this.hub, key === 'tab' ? 1 : -1))
          }
        },
      },
    ]
  }

  private leaveAfter(to: number | undefined): void {
    this.leaving = { to }
  }

  private leaveActions(to: number | undefined, at: number): Action[] {
    const answers = [true, false, undefined]

    return [
      {
        name: 'choose',
        keys: ['left', 'right'],
        run: (key) => this.chooseAnswer(key === 'left' ? -1 : 1, answers.length),
      },
      { name: 'confirm', keys: ['enter'], run: () => this.answerLeave(answers[at], to) },
      { name: 'cancel', keys: ['esc'], run: () => this.answerLeave(undefined, to) },
      { name: 'yes', keys: ['y', 'Y'], run: () => this.answerLeave(true, to) },
      { name: 'no', keys: ['n', 'N'], run: () => this.answerLeave(false, to) },
    ]
  }

  private updateAction(): Action {
    return {
      name: 'update',
      keys: ['alt-u'],
      enabled: () => this.hub !== undefined && this.standing?.standing === 'newer',
      run: () => this.leave(HUB_UPDATE),
    }
  }

  private switchAction(): Action {
    return {
      name: 'switch',
      keys: ['tab', 'shift-tab'],
      run: (key) => {
        if (this.hub) {
          this.leave(hubGoto(this.hub, key === 'tab' ? 1 : -1))
        }
      },
    }
  }

  private tipsActions(): Action[] {
    return [
      { name: 'help', keys: ['?'], run: () => this.openHelp() },
      { name: 'close', keys: ['esc'], run: () => {} },
    ]
  }

  private openTips(): void {
    this.modal = { kind: 'keys' }
  }

  private openHelp(): void {
    this.modal = { kind: 'help', help: new Help(configTopics(this.topicsHost), configLegend()) }
  }

  private move(delta: number, wrap = true): void {
    this.list.move(delta, wrap)
  }

  private editableField(): Field | undefined {
    const field = this.list.focused()

    return field && !this.values.locked(field) ? field : undefined
  }

  private typeable(): boolean {
    const field = this.editableField()

    return (
      field?.kind === 'text' ||
      field?.kind === 'number' ||
      (field?.name === PRESET && this.values.value(field) === NEW_PRESET)
    )
  }

  private step(by: -1 | 1): void {
    const field = this.editableField()

    if (!field || field.kind === 'text') {
      return
    }

    if (field.kind === 'multi') {
      this.cursors.set(field.name, Math.min(field.choices.length - 1, Math.max(0, this.cursor(field) + by)))

      return
    }

    this.change(field, stepped(field, this.values.value(field), by), field.name)
  }

  private toggle(): void {
    const field = this.editableField()

    if (!field || field.kind === 'text') {
      return
    }

    if (field.kind === 'multi') {
      this.flip(field, this.cursor(field))
    } else {
      this.change(field, cycled(field, this.values.value(field)))
    }
  }

  private flip(field: Field, at: number): void {
    const choice = field.choices[at]?.value

    if (choice === undefined) {
      return
    }

    const on = ticks(field, this.values.value(field))
    const next = on.includes(choice) ? on.filter((value) => value !== choice) : [...on, choice]

    if (next.length === 0 && field.none === undefined) {
      this.notice = { text: say.oneStays(), tone: 'warn' }

      return
    }

    this.change(field, ticked(field, next))
  }

  private choose(at: number): void {
    const field = this.editableField()

    if (!field) {
      return
    }

    if (field.kind === 'multi') {
      this.cursors.set(field.name, at)
      this.flip(field, at)
    } else if (field.kind === 'text') {
      this.begin()
    } else {
      const choice = choicesOf(field, this.values.value(field))[at]

      if (choice) {
        this.change(field, choice.value)
      }
    }
  }

  private change(field: Field, value: string, run?: string): void {
    if (this.history.change(() => this.values.set(field, value), run)) {
      this.relive()
    }
  }

  undoable(): boolean {
    return this.history.undoable()
  }

  private restore(values: ReadonlyMap<Name, string>): void {
    const moved = this.fields.find((field) => values.get(field.name) !== this.values.value(field))
    this.values.restore(values)

    if (moved && !this.list.select(moved.name)) {
      this.clear()
      this.list.select(moved.name)
    }

    this.relive()
  }

  private relive(): void {
    const keys = this.valueOf('TTHEME_KEYS')

    if (keys !== this.keysShown) {
      this.keysShown = keys
      useCaps(capsFor({ ...process.env, TTHEME_KEYS: keys }, process.platform))
    }

    this.hint.restyle(promptFx(this.valueOf('TTHEME_FX')))
    this.request()
  }

  private begin(): void {
    const field = this.editableField()

    if (field?.name === PRESET) {
      this.entry = { field, text: new Input('') }
    } else if (field && (field.kind === 'text' || field.kind === 'number')) {
      this.entry = { field, text: new Input(editable(field, this.values.value(field))) }
    }
  }

  private done(entry: Entry): void {
    const error = entry.field.check?.(entry.text.value)

    if (error) {
      entry.error = error

      return
    }

    this.entry = undefined
    this.change(entry.field, typedValue(entry.field, entry.text.value))
  }

  private drop(): void {
    this.entry = undefined
  }

  private typed(): void {
    this.list.filter(this.filter.value)
  }

  private clear(): void {
    this.filter.value = ''
    this.typed()
  }

  private example(): string {
    const fields = this.fields.filter((one) => one.label !== say.section(one.section))
    const field = fields[Math.floor(Math.random() * fields.length)]

    return field ? `${field.label.toLowerCase()} | ${say.section(field.section).toLowerCase()}` : ''
  }

  private save(): void {
    if (this.busy !== undefined) {
      return
    }

    const named = this.byName.get(PRESET)

    if (named && this.values.value(named) === NEW_PRESET) {
      this.values.set(named, this.values.saved(named))
      this.history.clear()
    }

    if (!this.values.dirty()) {
      this.finish()

      return
    }

    const pairs = this.values.pairs()
    const preset = pairs.find(([name]) => name === PRESET)?.[1]
    const settings = pairs.filter(([name]) => name !== PRESET)
    const names = settings.map(([name]) => name)
    const effects = new Set<Effect>(settings.flatMap(([name]) => this.byName.get(name)?.effect ?? []))
    const switching = preset !== undefined && this.presets !== undefined
    this.busy = say.saving()
    this.request()

    const report: Report = {
      say: (line) => {
        this.busy = line
        this.request()
      },
      status: (text) => {
        this.busy = text || say.saving()
        this.request()
      },
    }

    this.saving = this.settle(settings, effects, switching ? preset : undefined, report)
      .catch((): Settled => ({ saved: { written: false } }))
      .then(({ saved, switched }) => {
        this.busy = undefined

        if (switched?.written) {
          this.quit(HUB_PRESET)

          return
        }

        if (saved.written) {
          this.values.commit(new Set(names))
        }

        if (!saved.written || switched) {
          this.leaving = undefined
        }

        const files = saved.paths ?? this.filesOf(names)
        const note = saved.written ? (saved.note ?? switched?.note) : (saved.note ?? say.notWritten(files.join(', ')))

        this.notice = note ? { text: inert(note), tone: 'error' } : { text: inert(say.saved(files)), tone: 'ok' }
        this.finish()
      })
  }

  private async settle(
    settings: readonly [Name, string][],
    effects: ReadonlySet<Effect>,
    preset: string | undefined,
    report: Report,
  ): Promise<Settled> {
    const saved = settings.length > 0 ? await this.io.save(settings, effects, report) : { written: true }

    if (!saved.written || preset === undefined || !this.presets) {
      return { saved }
    }

    report.status(say.switching(preset))

    try {
      return { saved, switched: await this.presets.use(preset, report) }
    } catch (error) {
      return { saved, switched: { written: false, note: messageOf(error) } }
    }
  }

  private finish(): void {
    const leaving = this.leaving

    if (leaving) {
      this.leaving = undefined
      this.quit(leaving.to)
    }

    this.request()
  }

  private quit(to: number | undefined): void {
    this.goto = to
    this.state = 'cancel'
    this.end()
  }

  private leave(to: number | undefined): void {
    if (this.values.dirty()) {
      this.modal = { kind: 'leave', to, at: 0 }

      return
    }

    this.quit(to)
  }

  private chooseAnswer(step: number, count: number): void {
    const modal = this.modal

    if (modal?.kind === 'leave' || modal?.kind === 'drop') {
      this.modal = { ...modal, at: (modal.at + step + count) % count }
    }
  }

  answerAt(index: number): void {
    const modal = this.modal

    if (modal?.kind === 'leave' || modal?.kind === 'drop') {
      this.modal = { ...modal, at: index }
      this.key('enter')
    }
  }

  private answerLeave(yes: boolean | undefined, to: number | undefined): void {
    this.modal = undefined

    if (yes === true) {
      this.leaving = { to }
      this.save()
    } else if (yes === false) {
      this.values.discard()
      this.relive()
      this.quit(to)
    }
  }

  private interrupt(): void {
    if (this.modal?.kind === 'drop') {
      this.modal = undefined
    } else if (this.modal?.kind === 'leave') {
      this.quit(this.modal.to)
    } else if (this.values.dirty()) {
      this.modal = { kind: 'leave', to: undefined, at: 0 }
    } else {
      this.quit(undefined)
    }
  }

  mouse(event: Mouse, hit: Hit | undefined): void {
    if (this.busy !== undefined) {
      return
    }

    const spot = spotOf(hit, isSpot)

    if (event.action === 'press') {
      this.notice = undefined
    }

    if (this.modal?.kind === 'keys' && event.action !== 'move') {
      this.modal = undefined
    }

    if (this.modal?.kind === 'help') {
      const { help } = this.modal

      if (event.action === 'wheel') {
        help.wheel(event.wheel)
      } else if (event.action === 'press' && event.button === 'left' && spot?.kind === 'topic') {
        help.point(spot.index)
      } else if (event.action === 'release' && spot?.kind === 'key' && hit?.inside) {
        this.key(spot.key)
      } else if (event.action === 'release' && spot?.kind === 'topic') {
        if (hit?.inside && event.count >= 2 && help.point(spot.index)) {
          this.key('enter')
        }
      } else if (event.action === 'release' && spot?.kind !== 'help') {
        this.modal = undefined
      }

      return
    }

    if (event.action === 'wheel') {
      if (!event.sideways && this.modal === undefined && this.entry === undefined) {
        this.move(event.wheel, false)
      }

      return
    }

    if (!spot) {
      return
    }

    const free = this.modal === undefined && this.entry === undefined

    if (event.action === 'press' && event.button === 'left' && free && spot.kind === 'setting') {
      this.list.point(spot.at)
    } else if (event.action === 'release' && hit?.inside) {
      if (spot.kind === 'key') {
        this.key(spot.key)
      } else if (spot.kind === 'answer') {
        this.answerAt(spot.index)
      } else if (spot.kind === 'page' && free) {
        this.move(spot.step * this.list.page(), false)
      } else if (spot.kind === 'section' && free) {
        this.list.reach(spot.section)
      } else if (spot.kind === 'hub' && free && this.hub && spot.tab !== this.hub) {
        this.leave(hubTo(spot.tab))
      } else if (spot.kind === 'choice' && free) {
        this.choose(spot.at)
      }
    }
  }

  tick(): void {
    this.beat += 1

    if (this.standing?.standing === 'checking') {
      this.standing = this.release?.()
    }
  }

  stop(): void {
    this.hint.stop()
  }

  ticking(): boolean {
    return this.busy !== undefined || this.standing?.standing === 'checking'
  }

  columns(): number {
    return (this.output ?? process.stdout).columns ?? 100
  }

  rows(): number {
    return (this.output ?? process.stdout).rows ?? 24
  }
}
