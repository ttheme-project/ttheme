import { mkdtempSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { backdropTone } from '../../core/backdrop-tone.ts'
import { SITES } from '../../core/booru-sites.ts'
import type { Site } from '../../core/booru-terms.ts'
import { blockSet, kindSet, postRef, ratingSet, siteSet, tagList } from '../../core/booru.ts'
import type { Manifest, PaletteEntry } from '../../core/manifest.ts'
import { need } from '../../core/need.ts'
import { TUNE, TUNE_ROWS } from '../../core/picture-panel.ts'
import { SCENES } from '../../core/scenes.ts'
import { POSITIONS } from '../../core/theme.ts'
import * as say from '../../messages/tui/find.ts'
import { Renderer } from '../../pictures/render.ts'
import type { Padding } from '../../pictures/stage.ts'
import type { Homes } from '../../store/paths.ts'
import { blurOf, coloringFor, settingDefault, stickerOf } from '../../store/wiring.ts'
import { WIPE } from '../../terminals/graphics.ts'
import { CLEAR, paddingIn, reachProbe } from '../../terminals/terminal.ts'
import { Help } from '../help.ts'
import { CELL_QUERY, CellProbe, type Inbound, type Mouse } from '../keys.ts'
import { type Action, ANY, dispatch } from '../kit/action.ts'
import type { Component, Snapshot } from '../kit/component.ts'
import { dialog, form, listbox, textbox } from '../kit/components.ts'
import { FOCUS, HIDE_CURSOR, NO_WRAP, PASTES, pointing, type Terminal, within } from '../terminal.ts'
import { Slides } from '../track.ts'
import { type Hit, spotOf } from '../zones.ts'
import { Account } from './account.ts'
import { type Start, typedDrop } from './attach.ts'
import { Boards } from './boards.ts'
import { creditLinks, Credits, linkFocus } from './credits.ts'
import { GridKeys } from './grid.ts'
import { Installs } from './installs.ts'
import { Kept } from './kept.ts'
import { gridLayout, MIN } from './layout.ts'
import { Notices } from './notices.ts'
import { Own } from './own.ts'
import { Paint } from './paint.ts'
import { pageOf } from './panel.ts'
import type { Grid, Net } from './session.ts'
import { initial, narrowedBy, orderOf, SETTINGS, Settings, settingValues } from './settings.ts'
import { Tags } from './tags.ts'
import { heldOf, Thumbs } from './thumbs.ts'
import { FIND_MARKS, findTopics } from './topics.ts'
import { Trial } from './trial.ts'
import {
  type FinderView,
  type FindSpot,
  type FindView,
  isFindSpot,
  type Layer,
  layerOf,
  type Owns,
  type Panel,
  type Query,
  type Tuning,
} from './types.ts'

const ALL_ANSI = 4
const FEATURES = '\x1b[?5522$p\x1b]72;t=q\x1b\\\x1b[c'
const TOP_RIGHT = POSITIONS.indexOf('top-right') + 1

export interface FindIO {
  net: Net
  store: (pairs: [string, string][]) => void
  visit: (url: string) => boolean
  aligns: () => boolean
  refreshes: () => boolean
  refresh: () => Promise<void>
}

export class Finder {
  private readonly whole: FindView
  private readonly view: Owns<FinderView>
  private readonly session = new AbortController()
  private cell = { w: 0, h: 0 }
  private padding: Padding | undefined
  private cols = process.stdout.columns || 80
  private rows = process.stdout.rows || 24
  private tab = 0
  private readonly renders = new Renderer()
  private terminal?: Terminal
  private done?: (code: number) => void
  removed: Promise<void> = Promise.resolve()
  private readonly scratch = mkdtempSync(join(tmpdir(), 'ttheme-find-'))

  private readonly start: Start | undefined
  private readonly homes: Homes
  private readonly visit: (url: string) => boolean
  private readonly net: Net
  private readonly paint: Paint
  private readonly kept: Kept
  private readonly thumbs: Thumbs
  private readonly settings: Settings
  private readonly tags: Tags
  private readonly boards: Boards
  private readonly trial: Trial
  private readonly installing: Installs
  private readonly own: Own
  private readonly notices: Notices
  private readonly account: Account
  private readonly credits: Credits
  private readonly gridKeys: GridKeys

  constructor(homes: Homes, manifest: Manifest, entry: PaletteEntry, tag: string, io: FindIO, start?: Start) {
    this.start = start
    this.homes = homes
    this.visit = io.visit
    this.net = io.net
    const tone = backdropTone(entry)
    const blurring = blurOf(homes)
    const sticker = stickerOf(homes)
    const values = settingValues(process.env)
    const read = (name: string) => need(values.get(name), 'the value of a find setting')
    const untuned: Tuning = { size: 'fill', at: TOP_RIGHT, opacity: tone.opacity }
    this.whole = {
      palette: entry.name,
      tag,
      site: this.tabName,
      siteAnsi: this.tabAnsi,
      nextSite: this.nextTabName,
      preset: read('TTHEME_FIND_POSTS') === 'all' ? 'all' : 'cutouts',
      order: orderOf(read('TTHEME_FIND_ORDER')),
      solo: read('TTHEME_FIND_SOLO') === 'on',
      rating: ratingSet(read('TTHEME_FIND_RATING')),
      block: blockSet(read('TTHEME_FIND_BLOCK')),
      sets: read('TTHEME_FIND_SETS') === 'show' ? 'show' : 'fold',
      narrow: narrowedBy(read),
      enabled: siteSet(read('TTHEME_FIND_SITES')),
      hide: kindSet(read('TTHEME_FIND_HIDE')),
      hideTags: tagList(read('TTHEME_FIND_HIDE_TAGS')),
      settings: SETTINGS.map((setting) => ({
        label: setting.label,
        choices: [...setting.choices],
        value: read(setting.name),
        default: initial(setting, settingDefault(setting.name)),
        multi: setting.multi && { none: setting.multi.none },
        about: setting.about,
        entry: setting.entry,
        ...(setting.read ? { read: setting.read } : {}),
        ...(setting.unread ? { unread: setting.unread } : {}),
        advanced: setting.advanced,
        cursor: 0,
      })),
      colors: {
        cursor: entry.cursor,
        selection: entry.selection,
        background: entry.background,
        foreground: entry.foreground,
        ansi: entry.ansi,
      },
      tiles: [],
      installed: [],
      queue: [],
      held: heldOf(homes.dataHome, entry.name),
      checked: 0,
      total: 0,
      hunt: tag === '' ? undefined : { step: 'fetch' },
      sites: [],
      focus: 0,
      top: 0,
      scroll: 0,
      beat: 0,
      slides: new Slides(),
      mode: { on: 'grid' },
      help: undefined,
      scene: Math.max(
        0,
        SCENES.findIndex((scene) => scene.name.toLowerCase() === process.env.TTHEME_SCENE),
      ),
      details: false,
      tune: { ...untuned },
      untuned,
      coloring: coloringFor(homes),
      sticker,
      stickerDefault: sticker,
      query: tag === '' ? { text: '' } : undefined,
      chips: [],
      keyed: process.env.TTHEME_HELP_BOX !== 'off',
    }
    this.view = this.whole
    this.paint = new Paint({
      view: this.whole,
      grid: () => this.grid(),
      background: entry.background,
      renders: this.renders,
      scratch: this.scratch,
      signal: this.signal,
      write: (text) => this.write(text),
      snapshot: () => this.describe(),
    })
    this.notices = new Notices({ view: this.whole, paint: this.paint })
    this.kept = new Kept({
      homes,
      manifest,
      entry,
      signal: this.signal,
      net: this.net,
      credited: () => {
        this.boards.show()
        this.credits.inform()
        this.paint.draw()
      },
      quieted: (site) => this.notices.slow(site),
      arrived: (site) => this.thumbs.revive(site),
    })
    this.thumbs = new Thumbs({
      view: this.whole,
      grid: () => this.grid(),
      homes,
      entry,
      scratch: this.scratch,
      signal: this.signal,
      renders: this.renders,
      kept: this.kept,
      paint: this.paint,
      show: () => this.boards.show(),
    })
    this.settings = new Settings({
      view: this.whole,
      values,
      paint: this.paint,
      signal: this.signal,
      net: this.net,
      site: () => this.site,
      query: (site, terms) => this.tags.query(site, terms),
      adopted: () => {
        this.boards.clear()
        this.trial.forget()
        this.trial.leave()
        void this.boards.search()
      },
      tell: (notice) => this.notices.tell(notice),
      keep: io.store,
    })
    this.tags = new Tags({
      view: this.whole,
      paint: this.paint,
      signal: this.signal,
      net: this.net,
      manifest,
      entry,
      research: () => {
        this.boards.clear()
        void this.boards.search()
      },
      commit: (text) => this.commit(text),
      leave: (code) => this.installing.leave(code),
    })
    this.boards = new Boards({
      view: this.whole,
      grid: () => this.grid(),
      entry,
      scratch: this.scratch,
      signal: this.signal,
      net: this.net,
      renders: this.renders,
      kept: this.kept,
      paint: this.paint,
      thumbs: this.thumbs,
      tags: this.tags,
      site: () => this.site,
      sites: () => this.sites,
      tabName: () => this.tabName,
      tabTo: (site) => {
        this.tab = SITES.indexOf(site) + 1
        this.syncSite()
      },
      forget: () => this.trial.forget(),
      select: () => this.trial.select(),
      enter: () => this.trial.enter(),
      tell: (notice) => this.notices.tell(notice),
      asks: (account) => this.account.ask(account),
    })
    this.trial = new Trial({
      view: this.whole,
      grid: () => this.grid(),
      entry,
      tone,
      blurring,
      scratch: this.scratch,
      signal: this.signal,
      renders: this.renders,
      kept: this.kept,
      paint: this.paint,
      boards: this.boards,
      thumbs: this.thumbs,
      settings: this.settings,
      inform: () => this.credits.inform(),
      tell: (notice) => this.notices.tell(notice),
      focus: (index) => this.boards.focus(index),
      openPage: (post) => this.credits.openPage(post),
      visit: (url) => {
        this.visit(url)
      },
      copyCredit: () => this.credits.copy(),
      fromClipboard: () => this.own.fromClipboard(),
      install: () => this.installing.install(),
      landed: () => this.installing.landed(),
      hint: (text) => this.notices.hint(text),
    })
    this.installing = new Installs({
      view: this.whole,
      grid: () => this.grid(),
      homes,
      entry,
      tone,
      blurring,
      signal: this.signal,
      renders: this.renders,
      kept: this.kept,
      paint: this.paint,
      boards: this.boards,
      thumbs: this.thumbs,
      trial: this.trial,
      notice: (text, tone, ms) => this.notices.notice(text, tone, ms),
      tell: (notice) => this.notices.tell(notice),
      finish: (code) => this.finish(code),
      aligns: io.aligns,
      refreshes: io.refreshes,
      refresh: io.refresh,
    })
    this.own = new Own({
      view: this.whole,
      scratch: this.scratch,
      signal: this.signal,
      paint: this.paint,
      boards: this.boards,
      tags: this.tags,
      site: () => this.site,
      write: (text) => this.write(text),
      notice: (text, tone, ms) => this.notices.notice(text, tone, ms),
      hint: (text, ms) => this.notices.hint(text, ms),
      unhint: () => this.notices.unhint(),
      unhelp: () => {
        this.view.help = undefined
      },
      unsave: () => this.installing.unsave(),
      tell: (notice) => this.notices.tell(notice),
      fill: (said) => this.account.fill(said),
    })
    this.account = new Account({
      view: this.whole,
      paint: this.paint,
      signal: this.signal,
      lookup: (site, wanted, signal) => this.net.fetchWho(site, wanted, signal),
      skipped: () => this.boards.dismiss(),
      visit: this.visit,
      paste: () => void this.own.fromClipboard(),
      put: (setting, value) => this.settings.put(setting, value),
    })
    this.credits = new Credits({
      view: this.whole,
      boards: this.boards,
      kept: this.kept,
      signal: this.signal,
      visit: (url) => {
        this.visit(url)
      },
      write: (text) => this.write(text),
      notice: (text, tone) => this.notices.notice(text, tone),
      paint: this.paint,
    })
    this.gridKeys = new GridKeys({
      view: this.whole,
      grid: () => this.grid(),
      boards: this.boards,
      tags: this.tags,
      settings: this.settings,
      trial: this.trial,
      credits: this.credits,
      paint: this.paint,
      paste: () => void this.own.fromClipboard(),
      turn: (key) => this.turnTab(key),
      leave: () => this.installing.leave(2),
    })
  }

  private get signal(): AbortSignal {
    return this.session.signal
  }

  private grid(): Grid {
    return { cols: this.cols, rows: this.rows, cell: this.cell, ...(this.padding ? { padding: this.padding } : {}) }
  }

  private get site(): Site | undefined {
    return this.tab === 0 ? undefined : SITES[this.tab - 1]
  }

  private get sites(): Site[] {
    return this.site ? [this.site] : SITES.filter((site) => this.view.enabled.includes(site.name))
  }

  private get tabName(): string {
    return this.site?.name ?? 'all'
  }

  private get tabAnsi(): number {
    return this.site?.ansi ?? ALL_ANSI
  }

  private get nextTabName(): string {
    const next = (this.tab + 1) % (SITES.length + 1)

    return next === 0 ? 'all' : need(SITES[next - 1], 'a site').name
  }

  private syncSite(): void {
    const view = this.view
    view.site = this.tabName
    view.siteAnsi = this.tabAnsi
    view.nextSite = this.nextTabName
  }

  run(handing = false): Promise<number> {
    const burst = (typed: string) => layerOf(this.view).on !== 'query' && typedDrop(typed)

    return within({ modes: [PASTES, ...pointing()], assume: [HIDE_CURSOR, NO_WRAP], burst }, async (terminal) => {
      this.terminal = terminal
      terminal.onResize(this.onResize)
      terminal.onHover((event) => this.paint.hover(event))
      terminal.listen((events) => {
        for (const event of events) {
          this.inbound(event)
        }

        this.paint.soon()
      })
      terminal.write(CLEAR)

      const exit = new Promise<number>((resolve) => {
        this.done = resolve
      })

      const clock = setInterval(this.onClock, 250)
      let handed = false

      try {
        const probe = new CellProbe()
        let reaches = false

        const cell = await terminal.ask(
          `${reachProbe(process.env)}${CELL_QUERY}`,
          (event) => {
            reaches ||= event.kind === 'graphics' && event.text.includes(';E')

            return probe.see(event)
          },
          1000,
        )

        if (cell) {
          this.cell = cell
          this.padding = reaches ? paddingIn(process.env, { ...this.homes, home: homedir() }, cell) : undefined
          this.thumbs.holdThumbs()

          if (this.view.tag) {
            void this.boards.search()
            void this.tags.relate(this.view.tag)
          }
        } else {
          this.boards.still()
          this.view.notice = {
            text: say.noCellSize(),
            tone: 'warn',
          }
        }

        if (!process.env.TMUX) {
          await terminal.ask(FEATURES, (event) => (event.kind === 'attributes' ? true : undefined), 500, false)
        }

        for (const mode of this.own.grabber.modes()) {
          terminal.hold(mode)
        }

        terminal.hold(FOCUS)

        if (this.start && 'paste' in this.start) {
          this.own.pasted(this.start.paste)
        } else if (this.start) {
          void this.own.fromClipboard()
        } else {
          void this.own.peek()
        }

        this.paint.draw()

        const code = await terminal.until(exit)
        handed = handing

        return code
      } finally {
        this.session.abort()
        this.own.stop()
        this.notices.stop()
        this.trial.stop()
        this.tags.quiet()
        this.settings.quietCount()
        clearInterval(clock)
        this.paint.stop()

        if (!handed) {
          terminal.write(`${WIPE}${CLEAR}`)
        }

        this.renders.close()
        this.removed = rm(this.scratch, { recursive: true, force: true, maxRetries: 3 }).catch(() => {})
      }
    })
  }

  private write(text: string): void {
    this.terminal?.write(text)
  }

  get saved(): string | undefined {
    return this.view.saved?.text
  }

  get installs(): number {
    return this.view.installed.length
  }

  private finish(code: number): void {
    this.done?.(code === 2 && this.saved ? 0 : code)
  }

  private inbound(event: Inbound): void {
    if (event.kind === 'key') {
      this.key(event.key)
    } else if (event.kind === 'mouse') {
      this.pointer(event)
    } else if (event.kind === 'paste') {
      this.own.pasted(event.text)
    } else if (event.kind === 'mode') {
      if (event.mode === 5522) {
        this.own.grabber.clipboard = event.value !== 0 && event.value !== 4
      }
    } else if (event.kind === 'osc') {
      if (event.code === '72' && event.meta.t === 'q') {
        this.own.grabber.drops = true
      } else {
        this.own.grabber.take(event)
      }
    }
  }

  private readonly onClock = (): void => {
    const slow = this.sites.reduce((a, b) => (this.net.pausedUntil(b) > this.net.pausedUntil(a) ? b : a))
    const left = Math.ceil((this.net.pausedUntil(slow) - Date.now()) / 1000)
    const waiting = left > 0 ? left : undefined

    if (waiting !== this.view.waiting) {
      this.view.waiting = waiting
      this.view.slow = slow.name
      this.paint.draw()
    }
  }

  private readonly onResize = (): void => {
    this.cols = process.stdout.columns || this.cols
    this.rows = process.stdout.rows || this.rows
    this.paint.resized()
    this.thumbs.holdThumbs()
    this.boards.scroll()
    this.paint.snap()

    if (this.view.mode.on !== 'grid' && this.trial.current) {
      this.trial.reveal()
    }

    void this.boards.pump()
    this.paint.draw()
  }

  private key(key: string): void {
    if (this.view.tips) {
      this.view.tips = false

      if (dispatch(this.tipsActions(), key)) {
        return
      }
    }

    const layer = layerOf(this.view)

    if (layer.on === 'help') {
      if (!dispatch(this.sessionActions(), key)) {
        this.answerHelp(layer.help, key)
      }

      return
    }

    dispatch(this.focused().actions, key)
  }

  describe(): Snapshot {
    const focused = this.focused()

    return { screen: 'find', focused: focused.id, components: [focused] }
  }

  private focused(): Component {
    const view = this.view
    const layer = layerOf(view)

    switch (layer.on) {
      case 'closing':
        return dialog('closing', [this.quitAction(true)])
      case 'account':
        return form('account', [...this.sessionActions(), ...this.account.actions(layer.account)], {
          value: layer.account.focus,
          text: layer.account.typed,
        })
      case 'help': {
        const help = layer.help.component()

        return { ...help, actions: [...this.sessionActions(), ...help.actions] }
      }

      case 'query':
        return this.queryOf(layer.query)
      case 'panel':
        return this.settingsOf(layer.panel)
      default:
    }

    if (this.cols < MIN.cols || this.rows < MIN.rows) {
      return dialog('small', [
        ...this.sessionActions(),
        this.pasteAction(),
        { name: 'back', keys: ['esc'], run: () => this.installing.leave(2) },
      ])
    }

    const tile = view.tiles[view.focus]
    const value = tile ? String(tile.key) : ''

    if (layer.on === 'grid') {
      const tiles = {
        value: () => value,
        items: () => view.tiles.map((one) => ({ value: String(one.key), label: `${one.site} ${one.id}` })),
      }

      return listbox('grid', tiles, [
        ...this.sessionActions(),
        this.pasteAction(),
        this.helpAction(),
        ...this.gridKeys.actions(),
      ])
    }

    const actions = [
      ...this.sessionActions(),
      this.pasteAction(),
      this.helpAction(),
      { name: 'touch', keys: [ANY], run: () => this.touch() },
      ...this.trial.tryActions(),
    ]

    if (layer.on === 'tune') {
      return form('tune', actions, {
        value: String(layer.field),
        items: () => TUNE_ROWS.map(({ label }, field) => ({ value: String(field), label })),
      })
    }

    const at = linkFocus(view)
    const links = creditLinks(view.info)

    if (at !== undefined) {
      const credits = { value: () => links[at] ?? '', items: () => links.map((url) => ({ value: url, label: url })) }

      return listbox('links', credits, actions)
    }

    return form('try', actions, { value })
  }

  private queryOf(query: Query): Component {
    const shown = query.suggest
    const picked = shown?.pick === undefined ? undefined : shown.list[shown.pick]

    return textbox('query', query.text, [...this.sessionActions(), this.pasteAction(), ...this.tags.editActions()], {
      value: picked?.value,
      items: () => (shown?.list ?? []).map((suggestion) => ({ value: suggestion.value, label: suggestion.value })),
    })
  }

  private settingsOf(panel: Panel): Component {
    const settings = this.view.settings

    return form('settings', [...this.sessionActions(), ...this.settings.panelActions()], {
      value: String(panel.at),
      text: panel.typing,
      items: () =>
        pageOf(settings, panel.advanced).flatMap((index) => {
          const row = settings[index]

          return row ? [{ value: String(index), label: row.label }] : []
        }),
    })
  }

  private sessionActions(): Action[] {
    return [
      this.quitAction(false),
      { name: 'blur', keys: ['focus-out'], run: () => undefined },
      { name: 'focus', keys: ['focus-in'], run: () => void this.own.peek() },
    ]
  }

  private quitAction(closing: boolean): Action {
    return { name: 'quit', keys: ['ctrl-c'], run: () => (closing ? this.finish(2) : this.installing.leave(2)) }
  }

  private pasteAction(): Action {
    return { name: 'paste-picture', keys: ['ctrl-v', 'alt-v'], run: () => void this.own.fromClipboard() }
  }

  private helpAction(): Action {
    return { name: 'help', keys: ['?'], run: () => this.openTips() }
  }

  private answerHelp(help: Help, key: string): void {
    const answer = help.key(key)

    if (answer !== 'stay') {
      const run = answer === 'run' ? help.chosen()?.run : undefined
      this.view.help = undefined
      run?.()
    }

    this.paint.draw()
  }

  private tipsActions(): Action[] {
    return [
      { name: 'help', keys: ['?'], run: () => this.openHelp() },
      { name: 'close', keys: ['esc'], run: () => this.paint.draw() },
    ]
  }

  private openTips(): void {
    this.view.tips = true
    this.paint.draw()
  }

  private openHelp(): void {
    const view = this.view
    view.help = new Help(
      findTopics(view, (pressed) => this.key(pressed)),
      FIND_MARKS,
    )
    this.paint.draw()
  }

  private touch(): boolean {
    this.installing.touches++

    return false
  }

  private pointer(event: Mouse): void {
    if (this.view.tips && event.action !== 'move') {
      this.view.tips = false
    }

    const layer = layerOf(this.view)
    const hit = this.paint.point(event)
    const spot = spotOf(hit, isFindSpot)

    if (layer.on === 'closing') {
      return
    }

    if (layer.on === 'help') {
      this.helpPoint(layer.help, spot, hit, event)

      return
    }

    if (layer.on === 'account') {
      if (event.action !== 'release' || !hit?.inside) {
        return
      }

      if (spot?.kind === 'account') {
        this.account.point(layer.account, spot.act)
      } else if (spot?.kind === 'key' || spot?.kind === 'link') {
        this.released(layer, spot, event)
      }

      return
    }

    if (event.action === 'wheel') {
      if (!event.sideways) {
        this.wheel(layer, event.wheel)
      }

      return
    }

    if ((event.action === 'press' || event.action === 'drag') && event.button !== 'left') {
      return
    }

    if (spot?.kind === 'track' && hit && event.action !== 'release') {
      if (layer.on === 'try' || layer.on === 'tune') {
        if (event.action === 'press') {
          this.trial.grip()
        }

        this.trial.slide(spot.field, hit)
      }
    } else if (event.action === 'press') {
      this.pressed(layer, spot)
    } else if (event.action === 'release' && hit?.inside) {
      this.released(layer, spot, event)
    }
  }

  private helpPoint(help: Help, spot: FindSpot | undefined, hit: Hit | undefined, event: Mouse): void {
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
      this.view.help = undefined
    }

    this.paint.draw()
  }

  private pressed(layer: Layer, spot: FindSpot | undefined): void {
    if (spot === undefined) {
      return
    }

    switch (layer.on) {
      case 'panel':
        if (spot.kind === 'setting' && spot.index < this.view.settings.length && layer.panel.typing === undefined) {
          this.settings.point(spot.index)
          this.paint.draw()
        }

        break
      case 'try':
      case 'tune':
        this.installing.touches++
        this.trial.tryPoint(spot)
        break
      case 'grid':
        if (spot.kind === 'tile') {
          this.boards.focus(spot.index)
        } else if (spot.kind === 'query') {
          this.gridKeys.key('/')
        } else if (spot.kind === 'site') {
          this.tab = spot.tab
          this.syncSite()
          void this.boards.turn()
        }

        break
      default:
    }
  }

  private released(layer: Layer, spot: FindSpot | undefined, event: Mouse): void {
    if (spot?.kind === 'key') {
      this.key(spot.key)

      return
    }

    if (spot?.kind === 'link') {
      if (!event.shift && !event.alt && !event.ctrl) {
        this.visit(spot.url)
      }

      return
    }

    switch (layer.on) {
      case 'query':
        if (spot?.kind === 'suggest') {
          this.tags.point(spot.index)
          this.tags.editKey('enter')
        }

        break
      case 'panel':
        this.settings.panelPoint(spot)
        break
      case 'try':
      case 'tune':
        if (spot?.kind === 'place') {
          this.trial.tuneOn(TUNE.position, true)
          this.trial.tuneKey(String(spot.at))
        } else if (spot?.kind === 'reset') {
          this.trial.tuneOn(spot.field, true)
          this.trial.tuneKey('=')
        } else if (spot?.kind === 'coloring') {
          this.trial.tuneOn(TUNE.colors)

          if (spot.coloring === this.view.coloring) {
            this.paint.draw()
          } else {
            this.trial.recolor()
          }
        } else if (spot?.kind === 'edge') {
          this.trial.tuneOn(TUNE.edge)
          this.trial.edge(spot.edge)
          this.paint.draw()
        }

        break
      case 'grid':
        if (spot?.kind === 'tile' && event.count === 2) {
          this.gridKeys.key('enter')
        } else if (spot?.kind === 'chip') {
          this.tags.toggle(spot.index)
        }

        break
      default:
    }
  }

  private wheel(layer: Layer, step: number): void {
    const key = step < 0 ? 'up' : 'down'

    switch (layer.on) {
      case 'query':
        if (layer.query.suggest) {
          this.tags.editKey(key)
        }

        break
      case 'panel':
        if (layer.panel.typing === undefined) {
          this.settings.panelKey(key)
        }

        break
      case 'tune':
        this.trial.tuneKey(key)
        break
      case 'try':
        this.trial.tryKey(step < 0 ? ',' : '.')
        break
      case 'grid':
        this.boards.focus(this.view.focus + step * gridLayout(this.cols, this.rows).perRow)
        break
      default:
    }
  }

  private turnTab(key: string): void {
    const tabs = SITES.length + 1
    this.tab = (this.tab + (key === 'tab' ? 1 : tabs - 1)) % tabs
    this.syncSite()
    void this.boards.turn()
  }

  private async commit(text: string): Promise<void> {
    const ref = postRef(text, this.site ?? need(SITES[0], 'the first site'))

    if (ref) {
      await this.boards.jump(ref.site, ref.id)

      return
    }

    if (this.own.picture(text)) {
      await this.own.attach(text)

      return
    }

    this.tags.retag(text)
    void this.tags.relate(text)
    this.boards.clear()
    await this.boards.search()
  }
}
