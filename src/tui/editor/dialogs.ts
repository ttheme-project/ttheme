import type { Hex } from '../../core/color.ts'
import { CODE } from '../../core/draft.ts'
import { need } from '../../core/need.ts'
import { parseColor } from '../../core/tune.ts'
import { copiedExport, notAColor, pasteShareCode, shareCodesUnread } from '../../messages/tui/palette-editor.ts'
import type { Tone } from '../bar.ts'
import { cycling, editing, LINE_KEYS } from '../behaviors.ts'
import type { Action } from '../kit/action.ts'
import {
  type Choice,
  type Copying,
  type Edited,
  type EditorOptions,
  type Modal,
  QUIT_ANSWERS,
  type QuitAnswer,
} from './types.ts'

export const NAME_CHAR = /^[a-z0-9@/-]$/

function lowered(key: string): string {
  return key.length === 1 ? key.toLowerCase() : key
}

interface State {
  modal: Modal | undefined
  result: 'applied' | 'cancelled' | undefined
  copied: Copying | undefined
}

interface Host {
  state: State
  options: EditorOptions
  choices: () => Choice[]
  say: (text: string | undefined, tone?: Tone) => void
  take: (color: Hex, edit: string) => void
  adopt: (choice: Choice) => void
  edited: () => Edited
  openPalettes: () => void
  apply: () => void
}

export class Dialogs {
  private readonly state: State
  private readonly options: EditorOptions
  private readonly choices: () => Choice[]
  private readonly say: (text: string | undefined, tone?: Tone) => void
  private readonly take: (color: Hex, edit: string) => void
  private readonly adopt: (choice: Choice) => void
  private readonly edited: () => Edited
  private readonly openPalettes: () => void
  private readonly apply: () => void

  constructor(host: Host) {
    this.state = host.state
    this.options = host.options
    this.choices = host.choices
    this.say = host.say
    this.take = host.take
    this.adopt = host.adopt
    this.edited = host.edited
    this.openPalettes = host.openPalettes
    this.apply = host.apply
  }

  quitActions(focus: QuitAnswer): Action[] {
    const at = QUIT_ANSWERS.indexOf(focus)
    const n = QUIT_ANSWERS.length
    const to = (step: number) => need(QUIT_ANSWERS[(at + step + n) % n], 'a quit answer')

    return [
      { name: 'cancel', keys: ['esc'], run: () => this.close() },
      {
        name: 'switch',
        keys: ['tab', 'shift-tab', 'left', 'right', 'h', 'l'],
        run: (key) => this.focusQuit(to(['shift-tab', 'left', 'h'].includes(key) ? -1 : 1)),
      },
      { name: 'yes', keys: ['y', 'Y'], run: () => this.quit(true) },
      { name: 'no', keys: ['n', 'N'], run: () => this.quit(false) },
      { name: 'confirm', keys: ['enter'], run: () => (focus === 'keep' ? this.close() : this.quit(focus === 'yes')) },
    ]
  }

  hexActions(typed: string): Action[] {
    return [
      { name: 'cancel', keys: ['esc'], run: () => this.close() },
      { name: 'submit', keys: ['enter'], run: () => this.submitHex(typed) },
      editing({
        text: () => typed,
        set: (text) => this.typing(text),
        accept: (ch) => /^[0-9a-z#(),.% ]$/.test(ch) && typed.length < 28,
        typed: lowered,
      }),
    ]
  }

  openActions(modal: Modal & { kind: 'open' }): Action[] {
    return [
      { name: 'cancel', keys: ['esc'], run: () => this.close() },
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

  menuActions(modal: Modal & { kind: 'menu' }): Action[] {
    return [
      { name: 'close', keys: ['esc'], run: () => this.close() },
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

  choose(entry: number): void {
    const state = this.state

    if (state.modal?.kind !== 'menu') {
      return
    }

    const menu = state.modal.menu
    state.modal = undefined

    if (menu === 'import') {
      if (entry === 0) {
        this.openPalettes()
      } else {
        this.say(this.options.decode ? pasteShareCode(CODE) : shareCodesUnread(), this.options.decode ? 'info' : 'warn')
      }

      return
    }

    const exporter = this.options.exports

    if (!exporter) {
      return
    }

    try {
      const edited = this.edited()
      const code = exporter.code(edited)
      const what = entry === 0 ? 'code' : entry === 1 ? 'command' : 'file'

      state.copied = {
        text: entry === 0 ? code : entry === 1 ? `${exporter.command} ${code}` : exporter.toml(edited),
        told: (how) => copiedExport(what, how),
      }
    } catch (error) {
      this.say(error instanceof Error ? error.message : String(error), 'error')
    }
  }

  private typing(text: string): void {
    this.state.modal = { kind: 'type', text }
  }

  private pickChoice(modal: Modal & { kind: 'open' }, pick: number): void {
    this.state.modal = { ...modal, pick }
  }

  private filterTo(filter: string): void {
    this.state.modal = { kind: 'open', filter, pick: 0 }
  }

  private entryAt(modal: Modal & { kind: 'menu' }, entry: number): void {
    this.state.modal = { ...modal, entry }
  }

  private close(): void {
    this.state.modal = undefined
  }

  private focusQuit(focus: QuitAnswer): void {
    this.state.modal = { kind: 'quit', focus }
  }

  private quit(yes: boolean): void {
    this.state.modal = undefined

    if (yes) {
      this.apply()
    } else {
      this.state.result = 'cancelled'
    }
  }

  private submitHex(typed: string): void {
    const color = parseColor(typed)

    if (!color) {
      this.say(notAColor(), 'error')

      return
    }

    this.state.modal = undefined
    this.take(color, 'hex')
  }

  private takeChoice(modal: Modal & { kind: 'open' }): void {
    const choice = this.choices()[modal.pick]

    if (choice) {
      this.adopt(choice)
    }
  }
}
