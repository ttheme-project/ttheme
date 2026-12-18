import type { Writable } from 'node:stream'
import type { Hex } from '../../core/color.ts'
import type { PaletteEntry } from '../../core/manifest.ts'
import { marksOf } from '../../core/mark.ts'
import { inert } from '../../core/text.ts'
import * as say from '../../messages/tui/browse.ts'
import type { Tone } from '../bar.ts'
import { clearing, editing, into, navigation } from '../behaviors.ts'
import { Field } from '../field.ts'
import { Help } from '../help.ts'
import { HUB_UPDATE, hubGoto, hubSpan, type HubTab, hubTo } from '../hub.ts'
import type { Mouse } from '../keys.ts'
import { type Action, ANY, dispatch } from '../kit/action.ts'
import type { Component, Snapshot } from '../kit/component.ts'
import { dialog, form, listbox } from '../kit/components.ts'
import type { ReleaseLine } from '../notice.ts'
import { PaletteList, type Scroll } from '../palette-list.ts'
import { paletteExample, SearchHint } from '../palette-prompt.ts'
import type { RowSpot } from '../palette-rows.ts'
import { type Paint, painter } from '../style.ts'
import { Slides } from '../track.ts'
import { type Hit, spotOf } from '../zones.ts'
import { MIN_ITEMS, more } from './draw.ts'
import { AddForm } from './form.ts'
import { Network } from './network.ts'
import { Panel } from './panel.ts'
import { type Phase, Review } from './review.ts'
import { Search } from './search.ts'
import { Staged } from './staged.ts'
import { browseLegend, browseTopics, type TopicsHost } from './topics.ts'
import {
  type BrowseIo,
  type BrowseOptions,
  type BrowseResult,
  type Found,
  isSpot,
  type Marketplace,
  type Row,
} from './types.ts'
import { about, badge, heads, mark } from './view.ts'

export type Place = 'cards' | 'panel' | 'form' | 'search'

export type Modal =
  | { readonly kind: 'help'; readonly help: Help }
  | { readonly kind: 'keys' }
  | { readonly kind: 'leave'; readonly to: number | undefined; readonly at: number }
  | { readonly kind: 'remove'; readonly marketplace: Marketplace; readonly at: number }

export type Layer = Modal['kind'] | Exclude<Phase, 'browse'> | Place

type State = 'active' | 'submit' | 'cancel'

export interface Laid {
  split?: number
  offset?: number
  help?: number
  hinted?: boolean
  scrolls: [PaletteList<Row>, Scroll][]
}

export type Shown = Readonly<Browse>

const LEAVE_ANSWERS = ['apply', 'review', 'discard', 'stay'] as const

type LeaveAnswer = (typeof LEAVE_ANSWERS)[number]

export class Browse {
  readonly staged: Staged
  readonly field = new Field()
  readonly form: AddForm
  readonly tuned: Set<string>
  readonly network: Network
  private readonly startup: string | undefined
  private readonly io: BrowseIo
  readonly color: boolean
  readonly p: Paint
  readonly hub: HubTab | undefined
  readonly slides = new Slides()
  private leaving: { to: number | undefined } | undefined
  private end: () => void = () => {}
  readonly ended = new Promise<'submit'>((resolve) => {
    this.end = () => resolve('submit')
  })
  private readonly release: (() => ReleaseLine) | undefined
  standing: ReleaseLine | undefined
  readonly owns: boolean
  readonly output: (Writable & { columns?: number; rows?: number }) | undefined
  private readonly paint: ((entry: PaletteEntry) => void) | undefined
  inks: readonly Hex[] | undefined
  readonly list: PaletteList<Row>
  readonly panel: Panel
  readonly search: Search
  readonly topicsHost: TopicsHost
  place: Place = 'cards'
  modal: Modal | undefined
  private open: string | undefined
  private split = 0
  readonly hint: SearchHint
  state: State = 'active'
  readonly review: Review
  beat = 0
  notice: { text: string; tone: Tone } | undefined
  private goto: number | undefined
  readonly keyed: boolean
  private readonly live: boolean
  request: () => void = () => {}

  constructor(opts: BrowseOptions) {
    this.staged = new Staged(opts)
    this.tuned = new Set(opts.tuned ?? [])
    this.startup = opts.startup
    this.io = opts.io
    this.network = new Network(opts.io, () => this.redraw())
    this.color = opts.color ?? true
    this.p = painter(this.color)
    this.form = new AddForm(this.network, this.p)
    this.hub = opts.hub

    if (opts.hub && opts.from) {
      this.slides.seed('hub', hubSpan(opts.from))
    }

    this.inks = opts.mark
    this.release = opts.release
    this.standing = opts.release?.()
    this.owns = opts.owns ?? false
    this.output = opts.output
    this.live = opts.lookups ?? true
    this.keyed = opts.help ?? true
    this.paint = opts.onFocus
    this.review = new Review({
      staged: this.staged,
      p: this.p,
      hub: this.hub,
      color: this.color,
      inks: () => this.inks,
      span: () => this.span(),
      columns: () => this.columns(),
      beat: () => this.beat,
      more: (step, count) => more(this.p, step, count),
      redraw: () => this.redraw(),
      apply: (result, report) => {
        const run = this.network.track(this.io.apply(result, report))

        run.then(
          () => this.moveOn(),
          () => {},
        )

        return run
      },
    })
    this.list = new PaletteList<Row>({
      entries: this.staged.entries(),
      works: this.staged.works(),
      picked: this.staged.picked,
      layout: 'marketplaces',
      mode: 'cards',
      color: this.color,
      note: (entry) => mark(this, entry),
      badge: (id) => badge(this, id),
      about: (top, members, matching) => about(this, top, members, matching),
      tops: () => this.staged.tops(),
      heads: () => heads(this),
      onFocus: (entry) => this.focus(entry),
    })
    this.panel = new Panel({
      staged: this.staged,
      network: this.network,
      p: this.p,
      color: this.color,
      startup: this.startup,
      open: () => this.open,
      source: () => this.focusedMarketplace()?.source ?? '',
      mark: (entry) => mark(this, entry),
      focus: (entry) => {
        if (this.place === 'panel') {
          this.focus(entry)
        }
      },
    })
    this.search = new Search({
      staged: this.staged,
      network: this.network,
      p: this.p,
      color: this.color,
      redraw: () => this.redraw(),
      index: () => this.network.track(this.io.index()),
      ...(this.io.names ? { names: this.io.names.bind(this.io) } : {}),
      visit: (url) => this.io.visit(url),
    })
    this.topicsHost = {
      hub: this.hub,
      list: this.list,
      staged: this.staged,
      search: this.search,
      review: this.review,
      place: () => this.place,
      key: (key) => this.key(key),
      take: (back) => this.take(back),
      back: () => this.back(),
      openSearch: () => this.openSearch(),
      openForm: () => this.openForm(),
      closeSearch: () => this.closeSearch(),
    }
    this.follow()

    if (opts.search?.trim()) {
      this.place = 'search'
      this.search.open(opts.search.trim(), this.live)
    }

    this.hint = new SearchHint(
      opts.fx ?? 'typewriter',
      () => paletteExample(this.list),
      () => this.redraw(),
    )

    for (const source of opts.due) {
      this.update(source)
    }
  }

  applied(): boolean {
    return this.review.started
  }

  lines(): string[] {
    return this.review.log
  }

  failure(): Error | undefined {
    return this.review.stopped
  }

  next(): number | undefined {
    return this.goto
  }

  idle(): Promise<void> {
    return this.network.idle()
  }

  result(): BrowseResult {
    return this.staged.result()
  }

  reviewing(): boolean {
    return this.review.phase !== 'browse'
  }

  layer(): Layer {
    return this.modal?.kind ?? (this.review.phase === 'browse' ? this.place : this.review.phase)
  }

  free(): boolean {
    return this.layer() === this.place
  }

  key(key: string): void {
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

  describe(): Snapshot {
    const focused = this.focused()
    const lists = this.modal === undefined && !this.reviewing() && (this.place === 'cards' || this.place === 'panel')

    return {
      screen: 'browse',
      focused: focused.id,
      components: lists ? [this.listOf(false), this.listOf(true)] : [focused],
    }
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

    if (modal?.kind === 'remove') {
      return dialog('remove', this.removeActions(modal.marketplace, modal.at), { value: String(modal.at) })
    }

    if (this.reviewing()) {
      return dialog('review', this.reviewActions())
    }

    switch (this.place) {
      case 'search':
        return listbox('search', this.search.results, this.searchActions(), { text: this.search.query.value })
      case 'form':
        return form('add', this.formActions(), { text: this.form.address.value })
      default:
        return this.listOf(this.place === 'panel')
    }
  }

  private listOf(panel: boolean): Component {
    const list = panel ? this.panel.inside : this.list

    return listbox(panel ? 'palettes' : 'marketplaces', list, this.listActions(list, panel), { text: this.field.value })
  }

  private listActions(list: PaletteList<Row>, panel: boolean): Action[] {
    return [
      ...navigation({ move: (delta) => this.move(delta), page: () => list.page() }),
      this.updateAction(),
      { name: 'select', keys: ['enter'], run: () => this.select(panel) },
      clearing(
        () => this.field.value,
        () => this.clear(),
      ),
      { name: 'back', keys: ['esc'], run: () => (panel ? this.back() : this.leave(undefined)) },
      this.helpAction(),
      { name: 'open', keys: ['right'], run: () => this.forward(panel) },
      { name: 'collapse', keys: ['left'], run: () => this.collapse(panel) },
      this.switchAction(),
      { name: 'pick', keys: [' '], run: () => this.pickRow(panel) },
      { name: 'renew', keys: ['ctrl-r'], run: () => this.renew(panel) },
      editing(into(this.field, () => this.typed())),
    ]
  }

  private searchActions(): Action[] {
    const results = this.search.results

    return [
      ...navigation({ move: (delta) => this.move(delta), page: () => results.page() }),
      this.updateAction(),
      { name: 'select', keys: ['enter'], run: () => this.take(true) },
      { name: 'pick', keys: [' '], run: () => this.take(false) },
      clearing(
        () => this.search.query.value,
        () => this.search.clear(),
      ),
      { name: 'back', keys: ['esc', 'left'], run: () => this.closeSearch() },
      this.helpAction(),
      this.switchAction(),
      { name: 'reload', keys: ['ctrl-r'], run: () => this.search.load() },
      editing(into(this.search.query, () => this.search.typed())),
    ]
  }

  private formActions(): Action[] {
    return [
      this.updateAction(),
      { name: 'back', keys: ['esc', 'left'], run: () => this.back() },
      this.helpAction(),
      this.switchAction(),
      { name: 'busy', keys: [ANY], enabled: () => this.form.fetching(), run: () => true },
      { name: 'submit', keys: ['enter'], run: () => this.submit() },
      editing(into(this.form.address, () => this.form.edited())),
    ]
  }

  private leaveActions(to: number | undefined, at: number): Action[] {
    const answers = LEAVE_ANSWERS

    return [
      { name: 'choose', keys: ['left', 'right'], run: (key) => this.choose(key === 'left' ? -1 : 1, answers.length) },
      { name: 'confirm', keys: ['enter'], run: () => this.answerLeave(answers[at] ?? 'stay', to) },
      { name: 'cancel', keys: ['esc'], run: () => this.answerLeave('stay', to) },
      { name: 'yes', keys: ['y', 'Y'], run: () => this.answerLeave('apply', to) },
      { name: 'review', keys: ['r', 'R'], run: () => this.answerLeave('review', to) },
      { name: 'no', keys: ['n', 'N'], run: () => this.answerLeave('discard', to) },
    ]
  }

  private removeActions(marketplace: Marketplace, at: number): Action[] {
    return [
      { name: 'choose', keys: ['left', 'right'], run: (key) => this.choose(key === 'left' ? -1 : 1, 2) },
      { name: 'confirm', keys: ['enter'], run: () => this.answer(marketplace, at === 0) },
      { name: 'yes', keys: ['y', 'Y'], run: () => this.answer(marketplace, true) },
      { name: 'no', keys: ['n', 'N', 'esc'], run: () => this.answer(marketplace, false) },
    ]
  }

  private reviewActions(): Action[] {
    return [
      { name: 'apply', keys: ['enter'], run: () => this.closeReview(this.review.confirm()) },
      { name: 'cancel', keys: ['esc'], run: () => this.closeReview(this.review.dismiss()) },
      {
        name: 'scroll',
        keys: ['down', 'up', 'ctrl-j', 'ctrl-k', 'pgdn', 'pgup', 'home', 'end'],
        run: (key) => this.review.page(key),
      },
    ]
  }

  private closeReview(closed: boolean): void {
    if (closed) {
      this.state = 'submit'
    } else if (this.review.phase === 'browse') {
      this.leaving = undefined
    }
  }

  private updateAction(): Action {
    return {
      name: 'update',
      keys: ['alt-u'],
      enabled: () => this.hub !== undefined && this.standing?.standing === 'newer',
      run: () => this.leave(HUB_UPDATE),
    }
  }

  private helpAction(): Action {
    return { name: 'help', keys: ['?'], run: () => this.openTips() }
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

  tipsList(): PaletteList<Row> | undefined {
    return this.place === 'panel' ? this.panel.inside : this.place === 'cards' ? this.list : undefined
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

  private select(panel: boolean): void {
    const found = panel ? undefined : this.focusedFound()

    if (this.onAction()) {
      this.act()
    } else if (panel && this.panel.inside.foldable()) {
      this.panel.inside.flip()
    } else if (!panel && this.list.focusedRow()?.kind === 'top') {
      this.enter()
    } else if (opens(found)) {
      this.activate()
    } else {
      this.review.open()
    }
  }

  private forward(panel: boolean): void {
    if (panel) {
      this.panel.inside.fold(true)
    } else if (opens(this.focusedFound())) {
      this.activate()
    } else {
      this.enter()
    }
  }

  private collapse(panel: boolean): void {
    if (panel && this.panel.inside.outer()) {
      this.back()
    } else if (panel) {
      this.panel.inside.fold(false)
    }
  }

  private pickRow(panel: boolean): void {
    if (this.onAction()) {
      this.act()
    } else if (panel) {
      this.panel.inside.pick()
    } else {
      this.activate()
    }
  }

  private renew(panel: boolean): void {
    if (panel) {
      this.panel.renew()
    }
  }

  private choose(step: number, count: number): void {
    const modal = this.modal

    if (modal?.kind === 'leave' || modal?.kind === 'remove') {
      this.modal = { ...modal, at: (modal.at + step + count) % count }
    }
  }

  answerAt(index: number): void {
    const modal = this.modal

    if (modal?.kind === 'leave' || modal?.kind === 'remove') {
      this.modal = { ...modal, at: index }
      this.key('enter')
    }
  }

  private answerLeave(answer: LeaveAnswer, to: number | undefined): void {
    this.modal = undefined

    if (answer === 'apply' || answer === 'review') {
      this.leaving = { to }
    }

    if (answer === 'apply') {
      this.review.begin()
    } else if (answer === 'review') {
      this.review.open()
    } else if (answer === 'discard') {
      this.goto = to
      this.state = 'cancel'
    }
  }

  private moveOn(): void {
    const leaving = this.leaving

    if (leaving && this.state === 'active') {
      this.goto = leaving.to
      this.state = 'submit'
      this.end()
    }
  }

  private openHelp(): void {
    this.modal = { kind: 'help', help: new Help(browseTopics(this.topicsHost), browseLegend()) }
  }

  private openForm(): void {
    this.form.seed(this.field.value.trim())
    this.place = 'form'
    this.list.focus = 'held'
  }

  private submit(): void {
    const source = this.form.parse()

    if (source === undefined) {
      return
    }

    const known = this.staged.known(source)

    if (known) {
      this.form.address.value = ''
      this.unremove(known)
      this.reveal(known.id)

      return
    }

    this.form.adding = source
    this.load(source)
  }

  private reveal(id: string): void {
    this.back()

    if (this.field.value) {
      this.clear()
    }

    this.list.select(`top ${id}`)
    this.enter()
  }

  private take(back: boolean): void {
    const found = this.search.focused()

    if (found?.kind === 'back') {
      this.closeSearch()

      return
    }

    if (found?.kind === 'state') {
      this.search.load()

      return
    }

    if (back && this.search.visitFocused()) {
      return
    }

    const source =
      found?.kind === 'listed' ? found.listed.source : found?.kind === 'offer' ? found.offer.source : undefined

    if (source === undefined) {
      return
    }

    const known = this.staged.known(source)

    if (!known) {
      this.search.landing = back ? source : undefined
      this.load(source)
    } else if (back) {
      this.unremove(known)
      this.closeSearch()
      this.list.select(`top ${known.id}`)
    } else if (this.staged.removes.has(known.source)) {
      this.unremove(known)
    } else if (this.staged.adds.has(known.source)) {
      this.staged.drop(known.source)
      this.reload()
    }
  }

  private openSearch(): void {
    this.place = 'search'
    this.search.open(this.field.value.trim(), this.live)
  }

  private closeSearch(): void {
    this.back()
    this.follow()
  }

  private enter(): boolean {
    this.follow()

    if (this.place === 'panel') {
      return true
    }

    if (this.list.focusedRow()?.kind !== 'top' || this.panel.inside.size() === 0) {
      return false
    }

    this.place = 'panel'
    this.list.focus = 'held'
    this.panel.inside.focus = 'lit'
    this.panel.inside.refocus()

    return true
  }

  private back(): void {
    if (this.place === 'form') {
      this.form.drop()
    } else if (this.place === 'search') {
      this.search.landing = undefined
    }

    this.place = 'cards'
    this.list.focus = 'lit'
    this.panel.inside.focus = 'off'
  }

  follow(fresh = false): void {
    const row = this.list.focusedRow()
    const top = row?.kind === 'top' ? row.name : undefined

    if (fresh || top !== this.open) {
      this.open = top
      this.panel.inside.setEntries(top === undefined ? [] : this.staged.membersOf(top), this.staged.works())
    }

    if (this.place === 'panel' && this.panel.inside.size() === 0) {
      this.back()
    }
  }

  pasted(text: string): void {
    if (this.modal?.kind === 'help') {
      this.modal.help.paste(text)

      return
    }

    switch (this.layer()) {
      case 'search':
        this.search.paste(text)

        return
      case 'form':
        if (!this.form.fetching()) {
          this.form.address.paste(text)
          this.form.edited()
        }

        return
      case 'cards':
      case 'panel':
        this.field.paste(text)
        this.typed()

        return
      default:
        return
    }
  }

  mouse(event: Mouse, hit: Hit | undefined): void {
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

    const free = this.free()
    const reviewing = this.reviewing()

    if (event.action === 'wheel') {
      if (!event.sideways && (free || reviewing)) {
        this.wheel(event.wheel, reviewing, this.split > 0 && event.col >= this.split)
      }

      return
    }

    if (!spot) {
      return
    }

    if (event.action === 'press' && event.button === 'left') {
      if (free && spot.kind === 'row') {
        this.point(spot)
      } else if (free && spot.kind === 'form') {
        this.openForm()
      }
    } else if (event.action === 'release' && hit?.inside) {
      if (spot.kind === 'key') {
        this.key(spot.key)
      } else if (spot.kind === 'answer') {
        this.answerAt(spot.index)
      } else if (spot.kind === 'page') {
        if (reviewing) {
          this.review.scroll(spot.step * this.span())
        } else if (free && (spot.pane ? this.place === 'panel' : this.place === 'cards' || this.place === 'search')) {
          this.move(spot.step * (spot.pane ? this.panel.inside : this.current()).page())
        }
      } else if (spot.kind === 'hub') {
        if (free && this.hub && spot.tab !== this.hub) {
          this.leave(hubTo(spot.tab))
        }
      } else if (spot.kind === 'notes') {
        if (!this.io.visit(spot.url)) {
          this.notice = { text: spot.url, tone: 'info' }
        }
      } else if (spot.kind === 'row' && free) {
        this.openRow(spot, event.count)
      }
    }
  }

  private point(spot: RowSpot): void {
    if (this.place === 'search') {
      this.search.results.point(spot.at)

      return
    }

    if (spot.pane) {
      if (this.enter()) {
        this.panel.inside.point(spot.at)
      }

      return
    }

    this.back()
    this.list.point(spot.at)
  }

  private wheel(step: number, reviewing: boolean, panel: boolean): void {
    if (reviewing) {
      this.review.scroll(step)

      return
    }

    if (this.place === 'search') {
      this.move(step, false)

      return
    }

    if (panel && !this.enter()) {
      return
    }

    if (!panel) {
      this.back()
    }

    this.move(step, false)
  }

  private openRow(spot: RowSpot, count: number): void {
    if (this.place === 'search') {
      if (spot.part === 'box' || count === 2) {
        this.take(count === 2)
      }
    } else if (spot.pane) {
      if (this.onAction()) {
        if (spot.part === 'box' || count === 2) {
          this.act()
        }
      } else if (spot.part === 'box') {
        this.panel.inside.pick()
      } else if (spot.part === 'fold') {
        this.panel.inside.flip()
      } else if (count === 2) {
        this.panel.inside.open()
      }
    } else if (this.list.focusedRow()?.kind === 'extra') {
      if (spot.part === 'box' || count === 2) {
        this.activate()
      }
    } else if (spot.part === 'fold' || count === 2) {
      this.enter()
    }
  }

  private typed(): void {
    const query = this.field.value
    const was = this.list.focusedRow()
    this.list.setFilter(query)

    if (was?.kind === 'top') {
      this.list.select(`top ${was.name}`)
    }

    this.panel.inside.setFilter(query)
    this.follow()

    if (query.trim() && this.list.focusedRow()?.kind === 'top' && this.panel.inside.matched() > 0) {
      this.enter()
    } else if (query.trim()) {
      this.back()
    }
  }

  private clear(): void {
    this.field.value = ''
    const was = this.list.focusedRow()
    this.panel.inside.clear()
    this.list.setFilter('')

    if (was?.kind === 'top') {
      this.list.select(`top ${was.name}`)
    }

    this.follow()
  }

  private redraw(): void {
    if (this.state === 'active') {
      this.follow()
      this.request()
    }
  }

  private focus(entry: PaletteEntry): void {
    if (this.paint && this.state !== 'submit' && this.state !== 'cancel') {
      this.paint(entry)
      this.inks = marksOf(entry.background, entry.foreground, entry.cursor, entry.selection)
    }
  }

  private reload(): void {
    this.list.setEntries(this.staged.entries(), this.staged.works())
    this.follow(true)
  }

  private focusedMarketplace(): Marketplace | undefined {
    const row = this.list.focusedRow()

    return row?.kind === 'top' ? this.staged.named(row.name) : undefined
  }

  current(): PaletteList<Row> {
    return this.place === 'search' ? this.search.results : this.list
  }

  private move(delta: number, wrap = true): void {
    ;(this.place === 'panel' ? this.panel.inside : this.current()).move(delta, wrap)
  }

  private onAction(): boolean {
    return this.place === 'panel' && this.panel.onAction()
  }

  private act(): void {
    const marketplace = this.focusedMarketplace()
    const action = this.panel.action()

    if (!marketplace || action === undefined) {
      return
    }

    if (action === 'update') {
      this.update(marketplace.source)
    } else if (action === 'auto') {
      this.staged.toggleAuto(marketplace)
    } else if (this.staged.adds.has(marketplace.source)) {
      this.staged.drop(marketplace.source)
      this.back()
      this.reload()
    } else {
      this.modal = { kind: 'remove', marketplace, at: 1 }
    }
  }

  private activate(): void {
    const row = this.list.focusedRow()

    if (row?.kind !== 'extra') {
      this.list.pick()

      return
    }

    const found = row.extra.found

    if (found?.kind === 'new') {
      this.openForm()
    } else if (found?.kind === 'search') {
      this.openSearch()
    }
  }

  private remove(marketplace: Marketplace): void {
    const at = this.staged.tops().indexOf(marketplace.id)
    this.staged.remove(marketplace.source)
    this.back()
    this.reload()
    const tops = this.staged.tops()
    const next = tops[Math.min(at, tops.length - 1)]

    if (next !== undefined) {
      this.list.select(`top ${next}`)
    }
  }

  private unremove(known: Marketplace): void {
    if (this.staged.unremove(known.source)) {
      this.reload()
    }
  }

  private load(source: string): void {
    this.network.fetch(
      source,
      (marketplace) => this.arrive(source, marketplace),
      () => {
        this.search.landing = undefined
      },
    )
  }

  private arrive(source: string, marketplace: Marketplace): void {
    const clash = this.staged.named(marketplace.id)

    if (clash) {
      this.network.fail(source, say.nameClash(marketplace.id, clash.shown))
      this.search.landing = undefined
    } else {
      this.stage(marketplace)
    }

    this.redraw()
  }

  private focusedFound(): Found | undefined {
    const row = this.list.focusedRow()

    return row?.kind === 'extra' ? row.extra.found : undefined
  }

  private answer(marketplace: Marketplace, yes: boolean): void {
    this.modal = undefined

    if (yes) {
      this.remove(marketplace)
    } else {
      this.notice = { text: inert(say.kept(marketplace.id)), tone: 'ok' }
    }
  }

  private stage(marketplace: Marketplace): void {
    this.staged.add(marketplace)
    this.reload()

    if (this.form.lands(marketplace.source)) {
      this.form.done()
      this.reveal(marketplace.id)

      return
    }

    if (this.place === 'search') {
      this.list.select(`top ${marketplace.id}`)
    }

    if (this.search.lands(marketplace.source)) {
      this.closeSearch()
    } else {
      this.search.results.refresh()
    }
  }

  private update(source: string): void {
    this.network.refresh(source, ({ marketplace, updates }) => {
      this.staged.refresh(source, marketplace, updates)
      this.reload()
    })
  }

  private leave(to: number | undefined): void {
    if (this.staged.dirty()) {
      this.modal = { kind: 'leave', to, at: 0 }

      return
    }

    this.goto = to
    this.state = 'cancel'
  }

  private interrupt(): void {
    if (this.modal?.kind === 'leave') {
      this.goto = this.modal.to
      this.state = 'cancel'
    } else if ((this.review.phase === 'browse' || this.review.phase === 'review') && this.staged.dirty()) {
      this.modal = { kind: 'leave', to: undefined, at: 0 }
    } else {
      this.state = 'cancel'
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
    this.search.close()
  }

  private span(): number {
    return Math.max(MIN_ITEMS, this.rows() - (this.hub ? 1 : 0) - 4)
  }

  query(): string {
    return (this.place === 'search' ? this.search.query : this.field).value
  }

  hinting(): boolean {
    return !this.query() && this.place !== 'search'
  }

  columns(): number {
    return (this.output ?? process.stdout).columns ?? 100
  }

  rows(): number {
    return (this.output ?? process.stdout).rows ?? 24
  }

  lay({ split, offset, help, hinted, scrolls }: Laid): void {
    if (hinted) {
      this.hint.unfold()
    }

    if (split !== undefined) {
      this.split = split
    }

    if (offset !== undefined) {
      this.review.scrolled(offset)
    }

    if (help !== undefined && this.modal?.kind === 'help') {
      this.modal.help.scrolled(help)
    }

    for (const [list, scroll] of scrolls) {
      list.scrolled(scroll)
    }
  }
}

function opens(found: Found | undefined): boolean {
  return found?.kind === 'new' || found?.kind === 'search'
}
