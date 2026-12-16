import type { Readable, Writable } from 'node:stream'
import type { Work } from '../core/commons.ts'
import type { PaletteEntry } from '../core/manifest.ts'
import { characters } from '../core/text.ts'
import { slugOf } from '../core/theme.ts'
import * as wording from '../messages/tui/palette-prompt.ts'
import { editing, into, navigation } from './behaviors.ts'
import { Field } from './field.ts'
import { capped } from './keycaps.ts'
import type { Inbound } from './keys.ts'
import { type Action, dispatch } from './kit/action.ts'
import type { Snapshot } from './kit/component.ts'
import { listbox } from './kit/components.ts'
import { MIN_ITEMS, PaletteList, type Scrolled } from './palette-list.ts'
import type { Extra, PickerScope, PromptFx } from './palette-rows.ts'
import { moreOf, SEP } from './parts.ts'
import { Inline } from './screen.ts'
import { MARKS, painter } from './style.ts'
import { HIDE_CURSOR, PASTES, within } from './terminal.ts'

export function paletteExample<X extends Extra>(list: PaletteList<X>): string {
  const pal = list.entries[Math.floor(Math.random() * list.entries.length)]
  const work = list.workTitles[Math.floor(Math.random() * list.workTitles.length)]

  if (!pal) {
    return ''
  }

  return work ? `${slugOf(pal.name)} | ${work}` : slugOf(pal.name)
}

export class SearchHint {
  private fx: PromptFx
  private readonly make: () => string
  private readonly redraw: () => void
  private readonly roller: ReturnType<typeof setInterval>
  private example = ''
  private step = 0
  private seed = 0
  private timer?: ReturnType<typeof setTimeout>

  constructor(fx: PromptFx, make: () => string, redraw: () => void) {
    this.fx = fx
    this.make = make
    this.redraw = redraw
    this.roll()
    this.roller = setInterval(() => {
      this.roll()
      this.step = 8
      this.redraw()
    }, 3000)
    this.roller.unref?.()
  }

  stop(): void {
    clearInterval(this.roller)
    clearTimeout(this.timer)
  }

  restyle(fx: PromptFx): void {
    if (fx === this.fx) {
      return
    }

    this.fx = fx
    this.roll()
    this.step = 8
    this.redraw()
  }

  private roll(): void {
    const ex = this.make()
    this.example = ex.length > 30 ? `${ex.slice(0, 29)}…` : ex
    this.seed = Math.floor(Math.random() * 997)
  }

  unfold(): void {
    if (this.step === 0 || this.timer) {
      return
    }

    this.timer = setTimeout(() => {
      this.timer = undefined
      this.step -= 1
      this.redraw()
    }, 60)
    this.timer.unref?.()
  }

  text(): string {
    if (this.step === 0) {
      return this.example
    }

    const keep = Math.floor((this.example.length * (8 - this.step)) / 8)

    if (this.fx === 'typewriter') {
      return `${this.example.slice(0, keep)}▏`
    }

    const pool = this.fx === 'decode' ? 'abcdefghijklmnopqrstuvwxyz' : '▓▒░#*+=<>?/-_'
    const still = this.fx === 'decode' ? (ch: string) => !/[a-z0-9]/i.test(ch) : (ch: string) => ch === ' '
    const noise = (i: number) => (Math.imul(i + 1, 2654435761) ^ Math.imul(this.seed + this.step * 131, 40503)) >>> 0

    return characters(this.example)
      .map((ch, i) => (i + ((i * 7 + this.seed) % 3) < keep || still(ch) ? ch : (pool[noise(i) % pool.length] ?? ch)))
      .join('')
  }
}

interface PalettePromptOptions {
  entries: PaletteEntry[]
  works: readonly Work[]
  scope?: PickerScope
  installed?: Iterable<string>
  required?: boolean
  go?: string
  maxItems?: number
  color?: boolean
  fx?: PromptFx
  input?: Readable
  output?: Writable
  onFocus?: (entry: PaletteEntry) => void
}

type PromptState = 'active' | 'error' | 'submit' | 'cancel'

const FRAME_ROWS = 5

export class PalettePrompt {
  readonly picked: Set<string>
  private readonly list: PaletteList
  private readonly scope: PickerScope
  private readonly color: boolean
  private readonly required: boolean
  private readonly go: string | undefined
  private readonly most: number
  private readonly hint: SearchHint
  private readonly field = new Field()
  private readonly input: Readable | undefined
  private readonly output: Writable | undefined
  private state: PromptState = 'active'
  private error = ''
  private redraw: () => void = () => {}

  constructor(opts: PalettePromptOptions) {
    this.scope = opts.scope ?? 'palette'
    this.picked = new Set(opts.installed ?? [])
    this.color = opts.color ?? true
    this.required = opts.required ?? false
    this.go = opts.go
    this.most = opts.maxItems ?? 12
    this.input = opts.input
    this.output = opts.output
    this.list = new PaletteList({
      entries: opts.entries,
      works: opts.works,
      picked: this.picked,
      scope: this.scope,
      maxItems: this.most,
      color: this.color,
      ...(opts.onFocus ? { onFocus: opts.onFocus } : {}),
    })
    this.hint = new SearchHint(
      opts.fx ?? 'typewriter',
      () => paletteExample(this.list),
      () => this.redraw(),
    )
  }

  prompt(): Promise<'submit' | 'cancel'> {
    return within({ input: this.input, output: this.output, modes: [HIDE_CURSOR, PASTES] }, async (terminal) => {
      const inline = new Inline(
        (text) => terminal.write(text),
        () => terminal.cols,
        () => this.describe(),
      )

      const fit = () => {
        this.list.maxItems = Math.max(MIN_ITEMS, Math.min(this.most, terminal.rows - FRAME_ROWS))
      }

      fit()
      this.redraw = () => inline.draw(this.frame())
      terminal.onResize(() => {
        fit()
        inline.redraw(this.frame())
      })
      this.redraw()

      try {
        const state = await terminal.loop(
          (event) => {
            this.take(event)

            return this.state === 'submit' || this.state === 'cancel' ? this.state : undefined
          },
          () => this.redraw(),
        )

        this.redraw = () => {}

        inline.end(this.draw().lines)

        return state
      } finally {
        this.hint.stop()
      }
    })
  }

  private take(event: Inbound): void {
    if (event.kind === 'paste') {
      this.field.paste(event.text)
      this.list.setFilter(this.field.value)

      return
    }

    if (event.kind !== 'key') {
      return
    }

    if (this.state === 'error') {
      this.state = 'active'
    }

    dispatch(this.actions, event.key)
  }

  private readonly actions: readonly Action[] = [
    ...navigation({ move: (delta) => this.list.move(delta), page: () => this.list.maxItems }),
    { name: 'cancel', keys: ['esc', 'ctrl-c'], run: () => this.end('cancel') },
    { name: 'submit', keys: ['enter'], run: () => this.submit() },
    { name: 'open', keys: ['right'], run: () => this.list.fold(true) },
    { name: 'collapse', keys: ['left'], run: () => this.list.fold(false) },
    { name: 'pick', keys: [' '], run: () => this.list.pick() },
    editing(into(this.field, () => this.list.setFilter(this.field.value))),
  ]

  describe(): Snapshot {
    return {
      screen: 'pick',
      focused: 'palettes',
      components: [listbox('palettes', this.list, this.actions, { text: this.field.value })],
    }
  }

  private end(state: 'submit' | 'cancel'): void {
    this.state = state
  }

  private submit(): void {
    if (this.required && this.picked.size === 0) {
      this.error = wording.pickAtLeastOne(this.scope)
      this.state = 'error'
    } else {
      this.state = 'submit'
    }
  }

  private frame(): string[] {
    const { lines, scroll } = this.draw()

    if (scroll) {
      this.list.scrolled(scroll)
      this.hint.unfold()
    }

    return lines
  }

  private draw(): Scrolled {
    const { dim, accent: bar, warn } = painter(this.color)
    const title = wording.title(this.scope)

    if (this.state === 'submit') {
      return { lines: [`${dim('◇')} ${title}  ${dim(wording.picked(this.list.pickedCount()))}`] }
    }

    if (this.state === 'cancel') {
      return { lines: [`${dim(`◇ ${title}${SEP}${wording.cancelled()}`)}`] }
    }

    const typed = this.field.value
    const head = `${bar(MARKS.current)} ${title} ${dim(`(${this.list.matched()}/${this.list.total()}${SEP}${wording.picked(this.list.pickedCount())})`)}`
    const example = this.hint.text()
    const search = `${bar('│')}    ${typed ? `${typed}_` : dim(wording.search(example))}`
    const { lines, above, below, scroll } = this.list.window()

    const body =
      lines.length > 0
        ? lines.map((line) => `${bar('│')} ${line}`)
        : [`${bar('│')} ${dim(wording.noMatch(this.scope, typed))}`]

    while (body.length < this.list.maxItems) {
      body.push(bar('│'))
    }

    const out = [above > 0 ? moreOf(-1, above) : '', below > 0 ? moreOf(1, below) : ''].filter(Boolean).join('  ')
    const more = out ? `${bar('│')} ${dim(out)}` : bar('│')

    const hint =
      this.state === 'error'
        ? `${bar('└')} ${warn(this.error)}`
        : `${bar('└')} ${dim(capped(wording.keys(this.scope, this.go)))}`

    return { lines: [head, search, ...body, more, hint], scroll }
  }
}
