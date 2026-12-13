import { existsSync, mkdirSync, rmSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import type { Tone } from '../../core/backdrop-tone.ts'
import { extension, fileOf, type Post, postKey, type Rendition, rendition, type Site } from '../../core/booru.ts'
import type { PaletteEntry } from '../../core/manifest.ts'
import { need } from '../../core/need.ts'
import { type Edge, type EdgeBlocks, resized, TUNE, TUNE_EDGES, TUNE_SIZE_LEAST } from '../../core/picture-panel.ts'
import { edgeBlocked } from '../../messages/images.ts'
import * as say from '../../messages/tui/find.ts'
import { fillSize, rescaled } from '../../pictures/backdrop.ts'
import {
  CutError,
  type CutFail,
  canRemoveBackground,
  keepable,
  opaqueFile,
  removeBackground,
} from '../../pictures/cutout.ts'
import type { Pick } from '../../pictures/fit.ts'
import type { Lane, Renderer, Shown } from '../../pictures/render.ts'
import { type Box, stageOf } from '../../pictures/stage.ts'
import { lineStep } from '../keys.ts'
import { type Action, dispatch } from '../kit/action.ts'
import type { Hit } from '../zones.ts'
import type { Boards } from './boards.ts'
import type { Kept } from './kept.ts'
import type { Paint } from './paint.ts'
import {
  creditLinks,
  creditRows,
  creditStep,
  type FindSpot,
  type FindView,
  linkFocus,
  type Mode,
  type Notice,
  type Owns,
  type Tile,
  type TrialView,
  type Tuning,
  type Work,
} from './screen.ts'
import { type Grid, heldPath, type Net, origPath, previewPath, reason } from './session.ts'
import type { Settings } from './settings.ts'
import type { Thumbs } from './thumbs.ts'

const SETTLE = 150

const PRELOAD = 2

const TRY_WIDTH = 1280

const TUNED_HELD = 16

const JPEG = new Set(['jpg', 'jpeg'])

const PLACE_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9']

const STEPS = new Map([
  ['left', -1],
  ['right', 1],
  ['shift-left', -10],
  ['shift-right', 10],
])

export function sameTuning(a: Tuning, b: Tuning): boolean {
  return a.size === b.size && a.at === b.at && a.opacity === b.opacity
}

function scaleOf(opacity: number, base: number): number | undefined {
  return opacity === base || base <= 0 ? undefined : opacity / base
}

interface Whole {
  site: Site
  path: string
  url: string
  ext: string
}

type Cut = { path: string } | { why: CutFail }

export interface Current {
  site: Site
  id: number
  key: number
  path: string
  ext: string
  size: number
  cut?: string
  using: 'plain' | 'cut'
  failed: false | CutFail
  fill?: number
  whole?: Whole
}

interface Source extends Whole {
  whole?: Whole
}

function clarityKey(
  current: Current,
  using: Current['using'],
  coloring: FindView['coloring'],
  sticker: boolean,
  width: number,
  height: number,
  tag = '',
): string {
  return `${current.site.key}:${current.id}${tag}:${using}:${coloring}:${sticker ? 'sticker' : 'bare'}:${width}x${height}`
}

interface Host {
  view: Owns<TrialView>
  grid: () => Grid
  entry: PaletteEntry
  tone: Tone
  blurring: number
  scratch: string
  signal: AbortSignal
  net: Net
  renders: Renderer
  kept: Kept
  paint: Paint
  boards: Boards
  thumbs: Thumbs
  settings: Settings
  inform: () => void
  tell: (notice?: Notice) => void
  focus: (index: number) => void
  openPage: (post: boolean) => void
  visit: (url: string) => void
  copyCredit: () => void
  fromClipboard: () => Promise<void>
  install: () => void
  landed: () => void
  hint: (text: string) => void
}

interface Job {
  key: number
  control: AbortController
  timer?: NodeJS.Timeout
  work?: Work
}

interface Showing {
  again: boolean
  over: Promise<Error | undefined>
}

export class Trial {
  current?: Current
  private job?: Job
  private showing?: Showing
  private direction = 1
  private prefetching = 0
  private readonly clarity = new Map<string, Shown>()
  private readonly rendering = new Map<string, Promise<Shown>>()
  private readonly tunedFiles: string[] = []
  private aheadTail: Promise<unknown> = Promise.resolve()
  private readonly twins = new Map<string, boolean>()

  private readonly view: Owns<TrialView>
  private readonly grid: () => Grid
  private readonly entry: PaletteEntry
  private readonly tone: Tone
  private readonly blurring: number
  private readonly scratch: string
  private readonly signal: AbortSignal
  private readonly net: Net
  private readonly renders: Renderer
  private readonly kept: Kept
  private readonly paint: Paint
  private readonly boards: Boards
  private readonly thumbs: Thumbs
  private readonly settings: Settings
  private readonly inform: () => void
  private readonly tell: (notice?: Notice) => void
  private readonly focus: (index: number) => void
  private readonly openPage: (post: boolean) => void
  private readonly visit: (url: string) => void
  private readonly copyCredit: () => void
  private readonly fromClipboard: () => Promise<void>
  private readonly install: () => void
  private readonly landed: () => void
  private readonly hint: (text: string) => void

  constructor(host: Host) {
    this.view = host.view
    this.grid = host.grid
    this.entry = host.entry
    this.tone = host.tone
    this.blurring = host.blurring
    this.scratch = host.scratch
    this.signal = host.signal
    this.net = host.net
    this.renders = host.renders
    this.kept = host.kept
    this.paint = host.paint
    this.boards = host.boards
    this.thumbs = host.thumbs
    this.settings = host.settings
    this.inform = host.inform
    this.tell = host.tell
    this.focus = host.focus
    this.openPage = host.openPage
    this.visit = host.visit
    this.copyCredit = host.copyCredit
    this.fromClipboard = host.fromClipboard
    this.install = host.install
    this.landed = host.landed
    this.hint = host.hint
  }

  get presenting(): boolean {
    return this.showing !== undefined
  }

  bringing(key: number): boolean {
    return this.job?.key === key || (this.showing !== undefined && this.current?.key === key)
  }

  enter(): void {
    if (this.view.mode.on === 'grid') {
      this.view.mode = { on: 'try' }
    }

    this.select(0)
  }

  leave(): void {
    this.cancel()

    if (this.view.work?.step === 'failed') {
      this.view.work = undefined
    }

    this.view.mode = { on: 'grid' }
    this.kept.letGo(new Set())
  }

  tuneOn(field: number, keep = false): void {
    if (this.view.mode.on === 'try' || (this.view.mode.on === 'tune' && !keep)) {
      this.view.mode = { on: 'tune', field }
    }
  }

  forget(): void {
    this.cancel()
    this.current = undefined
    this.view.shown = undefined
    this.view.sketch = undefined
  }

  stop(): void {
    this.cancel()
  }

  private cancel(): void {
    const job = this.job

    if (job) {
      this.job = undefined
      job.control.abort()
      clearTimeout(job.timer)
      this.cleared(job.work)
    }
  }

  private doing(job: Job, work?: Work): void {
    if (this.job === job) {
      this.cleared(job.work)
      job.work = work

      if (work) {
        this.view.work = work
      }
    }
  }

  private cleared(work: Work | undefined): void {
    if (work && this.view.work === work) {
      this.view.work = undefined
    }
  }

  tryPoint(spot: FindSpot): void {
    const view = this.view

    if (spot.kind === 'scene') {
      view.scene = spot.scene
      view.details = false
      this.paint.draw()
    } else if (spot.kind === 'field') {
      view.mode = spot.field < 0 ? { on: 'try' } : { on: 'tune', field: spot.field }
      this.paint.draw()
    } else if (spot.kind === 'tile') {
      view.mode = { on: 'try' }

      if (spot.index === view.focus) {
        this.paint.draw()
      } else {
        this.direction = spot.index < view.focus ? -1 : 1
        this.focus(spot.index)
      }
    }
  }

  slide(field: number, hit: Hit): void {
    const view = this.view

    if (view.mode.on === 'grid') {
      return
    }

    const along = Math.min(1, Math.max(0, hit.width > 1 ? hit.x / (hit.width - 1) : 0))
    const fill = view.fill ?? 0
    view.mode = { on: 'tune', field }

    if (field === TUNE.size) {
      const top = Math.max(100, fill)
      const size = TUNE_SIZE_LEAST + Math.round(along * (top - TUNE_SIZE_LEAST + 1))
      view.tune.size = along === 1 || (fill > 0 && size >= fill) ? 'fill' : Math.min(top, size)
    } else {
      view.tune.opacity = Math.round(along * 100) / 100
    }

    this.retune()
  }

  tryKey(key: string): void {
    dispatch(this.tryActions(), key)
  }

  tryActions(): Action[] {
    return [
      ...this.linkActions(),
      { name: 'retry', keys: ['enter'], enabled: () => this.failedHere(), run: () => this.retry() },
      { name: 'details', keys: ['i'], run: () => this.toggleDetails() },
      { name: 'open', keys: ['o', 'O'], run: (key) => this.openPage(key === 'O') },
      { name: 'copy', keys: ['y'], run: () => this.copyCredit() },
      { name: 'paste', keys: ['v'], run: () => void this.fromClipboard() },
      ...(this.view.mode.on === 'tune' ? this.tuneActions() : this.trialActions()),
    ]
  }

  private trialActions(): Action[] {
    return [
      { name: 'scene', keys: ['shift-right', 'shift-left'], run: (key) => this.turnScene(key) },
      { name: 'next', keys: ['right', 'left', 'l', 'h', '.', ','], run: (key) => this.stepTile(key) },
      { name: 'tune', keys: ['down', 'up', 'ctrl-j', 'ctrl-k'], run: (key) => this.tuneFrom(key) },
      { name: 'recolor', keys: ['c'], run: () => this.recolor() },
      { name: 'swap', keys: ['x'], run: () => this.swap() },
      { name: 'install', keys: ['enter'], run: () => this.install() },
      { name: 'back', keys: ['esc'], run: () => this.leaveTry() },
    ]
  }

  private failedHere(): boolean {
    const tile = this.view.tiles[this.view.focus]

    return tile !== undefined && this.view.work?.step === 'failed' && this.view.work.key === tile.key
  }

  private retry(): boolean {
    const view = this.view
    const tile = view.tiles[view.focus]

    if (!tile || view.work?.step !== 'failed' || view.work.key !== tile.key) {
      return false
    }

    view.work = undefined
    this.tell()
    this.begin(tile, 0)

    return true
  }

  private toggleDetails(): void {
    this.view.details = !this.view.details
    this.inform()
    this.paint.draw()
  }

  private turnScene(key: string): void {
    this.view.scene += key === 'shift-left' ? -1 : 1
    this.view.details = false
    this.paint.draw()
  }

  private stepTile(key: string): void {
    this.direction = key === 'left' || key === 'h' || key === ',' ? -1 : 1
    this.focus(this.view.focus + this.direction)
  }

  private tuneFrom(key: string): void {
    this.view.mode =
      (lineStep(key) ?? 0) < 0
        ? this.sources({ on: 'tune', field: TUNE.opacity }, true)
        : { on: 'tune', field: TUNE.colors }
    this.paint.draw()
  }

  private leaveTry(): void {
    this.leave()
    this.tell()
    this.paint.draw()
  }

  private sources(otherwise: Mode, last = false): Mode {
    const view = this.view
    const tile = view.tiles[view.focus]
    const rows = creditRows(view.info)
    const at = last ? creditLinks(view.info).length - (rows.at(-1)?.length ?? 0) : 0

    return tile && rows.length > 0 ? { on: 'try', link: { at, key: tile.key } } : otherwise
  }

  private linkActions(): Action[] {
    const at = linkFocus(this.view)

    if (at === undefined) {
      return []
    }

    return [
      { name: 'move', keys: ['down', 'up', 'ctrl-j', 'ctrl-k'], run: (key) => this.linkLine(at, key) },
      { name: 'across', keys: ['right', 'left', 'l', 'h'], run: (key) => this.linkAcross(at, key) },
      { name: 'visit', keys: ['enter'], run: () => this.visitLink(at) },
      { name: 'close', keys: ['esc'], run: () => this.unlink() },
    ]
  }

  private linkAcross(at: number, key: string): void {
    const view = this.view
    const tile = view.tiles[view.focus]
    const step = creditStep(view.info, at, 0, key === 'left' || key === 'h' ? -1 : 1)

    if (tile && step !== undefined) {
      view.mode = { on: 'try', link: { at: step, key: tile.key } }
    }

    this.paint.draw()
  }

  private linkLine(at: number, key: string): void {
    const view = this.view
    const tile = view.tiles[view.focus]
    const line = lineStep(key) ?? 0
    const step = creditStep(view.info, at, line < 0 ? -1 : 1, 0)

    view.mode =
      tile && step !== undefined
        ? { on: 'try', link: { at: step, key: tile.key } }
        : line < 0
          ? { on: 'tune', field: TUNE.opacity }
          : { on: 'try' }
    this.paint.draw()
  }

  private visitLink(at: number): void {
    const url = creditLinks(this.view.info)[at]

    if (url) {
      this.visit(url)
    }
  }

  private unlink(): boolean {
    this.view.mode = { on: 'try' }

    return false
  }

  tuneKey(key: string): void {
    dispatch(this.tuneActions(), key)
  }

  private tuneActions(): Action[] {
    const panel = this.view.mode

    if (panel.on !== 'tune') {
      return []
    }

    const field = panel.field

    return [
      { name: 'next', keys: ['.', ','], run: (key) => this.stepTile(key) },
      { name: 'swap', keys: ['x'], run: () => this.swap() },
      { name: 'move', keys: ['down', 'up', 'ctrl-j', 'ctrl-k'], run: (key) => this.moveField(field, key) },
      { name: 'adjust', keys: ['right', 'left', 'shift-right', 'shift-left'], run: (key) => this.adjust(field, key) },
      { name: 'place', keys: PLACE_KEYS, run: (key) => this.placeAt(key) },
      { name: 'reset', keys: ['='], run: () => this.resetField(field) },
      { name: 'reset-all', keys: ['+'], run: () => this.resetTune() },
      { name: 'install', keys: ['enter'], run: () => this.installTuned() },
      { name: 'recolor', keys: ['c'], run: () => this.recolor() },
      { name: 'back', keys: ['esc'], run: () => this.closeTune() },
    ]
  }

  private moveField(field: number, key: string): void {
    const next = field + ((lineStep(key) ?? 0) < 0 ? -1 : 1)
    this.view.mode =
      next < TUNE.colors
        ? { on: 'try' }
        : next > TUNE.opacity
          ? this.sources({ on: 'try' })
          : { on: 'tune', field: next }

    this.paint.draw()
  }

  private adjust(field: number, key: string): void {
    const view = this.view
    const tune = view.tune
    const step = STEPS.get(key) ?? 0

    if (field === TUNE.colors) {
      this.recolor()

      return
    }

    if (field === TUNE.edge) {
      const edges = TUNE_EDGES.map(([edge]) => edge)
      const next = edges[edges.indexOf(view.shown?.outline ?? 'whole') + Math.sign(step)]

      if (next) {
        this.edge(next)
      }

      return
    }

    if (field === TUNE.size) {
      tune.size = resized(tune.size, step, view.fill ?? 0)
    } else if (field === TUNE.position) {
      tune.at = ((tune.at - 1 + Math.sign(step) + 9) % 9) + 1
    } else {
      tune.opacity = Math.max(0, Math.min(100, Math.round(tune.opacity * 100) + step)) / 100
      view.rescale = undefined
    }

    this.retune()
  }

  private placeAt(key: string): void {
    this.view.mode = { on: 'tune', field: TUNE.position }
    this.view.tune.at = Number(key)
    this.retune()
  }

  private resetField(field: number): boolean {
    if (field === TUNE.edge) {
      this.followEdge()

      return true
    }

    if (field === TUNE.colors) {
      return false
    }

    const view = this.view
    const tune = view.tune
    const base = view.untuned

    if (field === TUNE.size) {
      tune.size = base.size
    } else if (field === TUNE.position) {
      tune.at = base.at
    } else {
      tune.opacity = base.opacity
      view.rescale = undefined
    }

    this.retune()

    return true
  }

  private resetTune(): void {
    this.view.tune = { ...this.view.untuned }
    this.view.rescale = undefined
    this.retune()
  }

  private installTuned(): void {
    this.view.mode = { on: 'try' }
    this.install()
    this.paint.draw()
  }

  private closeTune(): void {
    this.view.mode = { on: 'try' }
    this.tryKey('esc')
  }

  recolor(): void {
    const view = this.view

    if (!this.current || view.shown?.id !== this.current.key) {
      return
    }

    view.rescale ??= scaleOf(view.tune.opacity, view.untuned.opacity)
    view.coloring = view.coloring === 'tone' ? 'original' : 'tone'
    view.tune.opacity = view.untuned.opacity
    view.redraw = { key: this.current.key, from: view.beat, done: false }
    this.paint.draw()
    this.reveal()
  }

  private retune(): void {
    this.paint.draw()

    if (this.current && (this.view.shown?.id === this.current.key || this.showing)) {
      this.reveal()
    }
  }

  select(wait = SETTLE): void {
    const view = this.view
    const tile = view.tiles[view.focus]
    this.cancel()

    if (view.work?.step === 'failed') {
      view.work = undefined
      this.tell()
    }

    this.inform()

    if (!tile) {
      return
    }

    if (this.current?.key === tile.key) {
      this.reveal()

      return
    }

    this.begin(tile, wait)
    this.paint.draw()
  }

  private begin(tile: Tile, wait: number): void {
    this.cancel()
    this.view.sticker = this.view.stickerDefault
    const job: Job = { key: tile.key, control: new AbortController() }
    this.job = job

    if (wait > 0) {
      job.timer = setTimeout(() => void this.load(tile, job), wait)
    } else {
      void this.load(tile, job)
    }
  }

  private near(): Set<number> {
    const { tiles, focus } = this.view

    return new Set([focus, focus + this.direction, focus - this.direction].flatMap((at) => tiles[at]?.key ?? []))
  }

  private async load(tile: Tile, job: Job): Promise<void> {
    const view = this.view
    const pick = this.boards.posts.get(tile.key)
    const { signal } = job.control
    this.kept.letGo(this.near())

    if (!pick) {
      this.ended(job)

      return
    }

    void this.kept.profile(pick, signal)

    if (!rendition(pick.post)) {
      this.ended(job)

      return
    }

    if (view.shown?.id !== tile.key) {
      void this.sketch(tile, pick, job)
    }

    const { site } = pick
    let instead: Pick | undefined

    try {
      instead = await this.loaded(tile, pick, job)
    } catch (error) {
      if (this.job === job && !this.signal.aborted) {
        view.work = {
          step: 'failed',
          key: tile.key,
          reason: reason(site.name, error instanceof Error ? error : String(error)),
        }
        this.ended(job)
      }
    }

    this.doing(job)
    this.paint.draw()
    const next = instead && this.job === job ? this.swapIn(instead) : undefined

    if (next) {
      await this.load(next, job)
    } else {
      this.ended(job)
    }
  }

  private ended(job: Job): void {
    if (this.job === job) {
      this.job = undefined
      this.landed()
    }
  }

  private async loaded(tile: Tile, pick: Pick, job: Job): Promise<Pick | undefined> {
    const view = this.view
    const { site } = pick
    const { signal } = job.control
    const source = await this.sourceOf(pick, signal)
    const { path } = source
    const fetching: Work = { step: 'fetch', key: tile.key, got: 0, size: 0 }

    if (this.job !== job) {
      return undefined
    }

    if (!existsSync(path)) {
      this.doing(job, fetching)
      this.paint.draw()
    }

    const size = await this.kept.cached(
      source.site,
      path,
      source.url,
      (got, total) => {
        if (view.work === fetching) {
          fetching.got = got
          fetching.size = total
          this.paint.draw()
        }
      },
      tile.key,
    )

    if (this.job !== job) {
      return undefined
    }

    const current: Current = {
      site,
      id: tile.id,
      key: tile.key,
      path,
      ext: source.ext,
      size: source.whole ? 0 : size,
      using: 'plain',
      failed: false,
      ...(source.whole ? { whole: source.whole } : {}),
    }

    const cuts = canRemoveBackground() && this.settings.setting('TTHEME_FIND_REMOVE_BG') !== 'off'
    const early = new AbortController()

    const cutting =
      cuts && opaqueFile(path, source.ext)
        ? this.cutOut(site, tile.id, path, AbortSignal.any([signal, early.signal]))
        : undefined

    this.doing(job, { step: 'prepare', key: tile.key })
    this.paint.flush()

    let plain: Awaited<ReturnType<Trial['render']>>

    try {
      plain = await this.render(current, 'plain')
    } catch (error) {
      early.abort()
      throw error
    }

    if (this.job !== job) {
      return undefined
    }

    const twin = plain.clear === 0 ? await this.twinOf(pick, path, job) : undefined

    if (twin || this.job !== job || plain.clear > 0) {
      early.abort()
    }

    if (twin || this.job !== job) {
      return twin
    }

    if (plain.clear === 0 && cuts) {
      this.doing(job, { step: 'cut', key: tile.key })
      this.paint.flush()
      const got = await (cutting ?? this.cutOut(site, tile.id, path, signal))

      if (this.job !== job) {
        return undefined
      }

      this.doing(job)

      if ('why' in got) {
        current.failed = got.why
      } else {
        current.cut = got.path
        this.doing(job, { step: 'prepare', key: tile.key })
        this.paint.flush()
        const made = await this.render(current, 'cut').catch(() => undefined)

        if (this.job !== job) {
          return undefined
        }

        if (made && keepable(made.clear)) {
          current.using = 'cut'
        } else {
          rmSync(got.path, { force: true })
          current.cut = undefined
          current.failed = 'empty'
        }
      }
    }

    this.current = current

    if (view.tiles[view.focus]?.key === tile.key) {
      const failure = await this.show()

      if (failure) {
        throw failure
      }
    }

    this.fetchWhole(current)
    this.preload()

    return undefined
  }

  private async sourceOf(pick: Pick, signal: AbortSignal): Promise<Source> {
    const { site, post } = pick
    await this.net.locate(site, post, signal)
    const version = need(rendition(post), 'a small enough copy of the post')
    const own = fileOf(site, post, version)

    const whole: Whole = {
      site: own.site,
      path: origPath(this.scratch, site, post.id, version.ext),
      url: own.url,
      ext: version.ext,
    }

    const copy = existsSync(whole.path) ? undefined : this.copyOf(post, version)

    if (!copy || !(JPEG.has(version.ext) || (await this.kept.alpha(site, post)) === false)) {
      return whole
    }

    const small = fileOf(site, post, copy)

    return {
      site: small.site,
      path: heldPath(this.scratch, site, 'copy', `${post.id}.${copy.ext}`),
      url: small.url,
      ext: copy.ext,
      whole,
    }
  }

  private copyOf(post: Post, version: Rendition): Rendition | undefined {
    const { width, height } = this.tryBox()

    return post.smaller
      .filter(
        (v) =>
          JPEG.has(v.ext) &&
          v.width >= width &&
          v.height >= height &&
          2 * v.width * v.height <= version.width * version.height,
      )
      .sort((a, b) => a.width * a.height - b.width * b.height)[0]
  }

  private fetchWhole(current: Current): void {
    const whole = current.whole

    if (!whole) {
      return
    }

    this.kept
      .cached(whole.site, whole.path, whole.url, undefined, current.key)
      .then((size) => {
        current.size = size
        const shown = this.view.shown

        if (shown?.id === current.key) {
          this.view.shown = { ...shown, bytes: size }
          this.paint.draw()
        }
      })
      .catch(() => {})
  }

  async whole(current: Current): Promise<Current> {
    const whole = current.whole

    if (!whole) {
      return current
    }

    const size = await this.kept.cached(whole.site, whole.path, whole.url)
    const { cut: _cut, whole: _whole, ...rest } = current
    const own: Current = { ...rest, path: whole.path, ext: whole.ext, size }

    if (current.using === 'cut') {
      const got = await this.cutOut(current.site, current.id, whole.path, this.signal)
      own.cut = 'path' in got ? got.path : undefined
      own.using = own.cut ? 'cut' : 'plain'
    }

    return own
  }

  private async sketch(tile: Tile, pick: Pick, job: Job): Promise<void> {
    const preview = previewPath(this.scratch, pick)

    if (!existsSync(preview)) {
      return
    }

    const stand: Current = {
      site: pick.site,
      id: tile.id,
      key: tile.key,
      path: preview,
      ext: extension(preview),
      size: 0,
      using: 'plain',
      failed: false,
    }

    try {
      const made = await this.render(stand, 'plain', undefined, 's')

      if (this.job === job && this.view.shown?.id !== tile.key) {
        this.view.sketch = { id: tile.key, path: made.path }
        this.paint.draw()
      }
    } catch {}
  }

  private async twinOf(pick: Pick, whole: string, job: Job): Promise<Pick | undefined> {
    const view = this.view
    const group = this.boards.board.groups.find((held) => !held.open && held.posts[0] === pick)

    for (const other of group?.posts.slice(1) ?? []) {
      const key = postKey(other.site, other.post.id)
      const verdict = `${postKey(pick.site, pick.post.id)}>${key}`

      if (this.twins.get(verdict) === false || !(await this.kept.transparent(other.site, other.post))) {
        continue
      }

      const version = rendition(other.post)

      if (this.job !== job || version?.ext !== 'png') {
        continue
      }

      try {
        const path = origPath(this.scratch, other.site, other.post.id, version.ext)
        const from = fileOf(other.site, other.post, version)
        const fetching: Work = { step: 'fetch', key, got: 0, size: 0 }
        this.doing(job, fetching)
        await this.kept.cached(
          from.site,
          path,
          from.url,
          (got, total) => {
            if (view.work === fetching) {
              fetching.got = got
              fetching.size = total
              this.paint.draw()
            }
          },
          postKey(pick.site, pick.post.id),
        )
        this.doing(job, { step: 'prepare', key })
        this.paint.flush()
        const same = this.twins.get(verdict) ?? (await this.renders.run({ job: 'twin', cut: path, whole }))
        this.twins.set(verdict, same)

        if (same && group?.posts.includes(other) && this.job === job) {
          group.posts.splice(group.posts.indexOf(other), 1)
          group.posts.unshift(other)

          return other
        }
      } catch {
        if (this.job === job) {
          this.twins.set(verdict, false)
        }
      } finally {
        this.doing(job)
      }
    }

    return undefined
  }

  private swapIn(twin: Pick): Tile | undefined {
    const view = this.view
    const key = postKey(twin.site, twin.post.id)

    if (!this.thumbs.known(key)) {
      this.thumbs.want(twin)
    }

    this.boards.show()
    this.inform()
    const tile = view.tiles[view.focus]

    if (tile?.key !== key) {
      return undefined
    }

    this.hint(say.tryingTwin(twin.site.name, twin.post.id))

    return tile
  }

  private async cutOut(site: Site, id: number, path: string, signal: AbortSignal): Promise<Cut> {
    const out = heldPath(this.scratch, site, 'cut', `${id}${basename(dirname(path)) === 'copy' ? '-copy' : ''}.png`)

    if (existsSync(out)) {
      return { path: out }
    }

    try {
      mkdirSync(dirname(out), { recursive: true })
      await removeBackground(path, out, signal)

      return { path: out }
    } catch (error) {
      rmSync(out, { force: true })

      return { why: error instanceof CutError ? error.why : 'vision' }
    }
  }

  private swap(): void {
    const view = this.view
    const current = this.current

    if (!current?.cut || view.shown?.id !== current.key || view.tiles[view.focus]?.key !== current.key) {
      return
    }

    this.wear(current.using === 'cut' ? 'plain' : 'cut', view.sticker)
  }

  edge(edge: Edge): void {
    const view = this.view
    const current = this.current

    if (!current || view.shown?.id !== current.key || view.tiles[view.focus]?.key !== current.key) {
      return
    }

    const why = view.shown.blocks[edge]

    if (why) {
      this.hint(edgeBlocked(why))

      return
    }

    if (edge === 'whole' ? !current.cut : !current.cut && view.shown.outline === 'whole') {
      return
    }

    this.wear(edge !== 'whole' && current.cut ? 'cut' : 'plain', edge === 'whole' ? view.sticker : edge === 'sticker')
  }

  followEdge(): void {
    const view = this.view
    const current = this.current

    if (!current || view.shown?.id !== current.key || view.tiles[view.focus]?.key !== current.key) {
      return
    }

    this.wear(current.cut ? 'cut' : 'plain', view.stickerDefault)
  }

  private wear(using: Current['using'], sticker: boolean): void {
    const view = this.view
    const current = this.current

    if (!current || !view.shown || (current.using === using && view.sticker === sticker)) {
      return
    }

    current.using = using
    view.sticker = sticker
    const { width, height } = this.tryBox()
    const known = this.clarity.get(clarityKey(current, using, view.coloring, sticker, width, height))
    const stands = using === 'cut' || (!current.cut && view.shown.outline !== 'whole')

    view.shown = {
      ...view.shown,
      cut: current.cut ? (using === 'cut' ? 'on' : 'off') : view.shown.cut,
      clear: known?.clear ?? view.shown.clear,
      outline: known?.outline ?? (stands ? (sticker ? 'sticker' : 'cut') : 'whole'),
    }

    view.redraw = { key: current.key, from: view.beat, done: false }
    this.reveal()
  }

  private stage(): Box {
    const { cols, rows, cell, padding } = this.grid()

    return stageOf(cols, rows, cell, padding).box
  }

  private tryBox() {
    const { w: W, h: H } = this.stage()
    const width = Math.min(W, TRY_WIDTH)

    return { width, height: Math.max(1, Math.round((H * width) / W)) }
  }

  private inTurn<T>(work: () => Promise<T>): Promise<T> {
    const run = this.aheadTail.then(work)
    this.aheadTail = run.catch(() => undefined)

    return run
  }

  private preload(): void {
    const view = this.view

    if (view.mode.on === 'grid') {
      return
    }

    for (const index of [view.focus + this.direction, view.focus - this.direction]) {
      const tile = view.tiles[index]
      const pick = tile && this.boards.posts.get(tile.key)

      if (pick) {
        void this.kept.profile(pick, this.signal)
      }

      if (this.prefetching >= PRELOAD || !pick || !rendition(pick.post)) {
        continue
      }

      const { site, post } = pick
      this.prefetching++
      void this.sourceOf(pick, this.signal)
        .then(async (source) => {
          const { path } = source
          await this.kept.cached(source.site, path, source.url, undefined, tile.key)

          return this.inTurn(() =>
            this.render(
              { site, id: post.id, key: tile.key, path, ext: source.ext, size: 0, using: 'plain', failed: false },
              'plain',
              'ahead',
            ),
          )
        })
        .catch(() => {})
        .finally(() => {
          this.prefetching--
        })
    }
  }

  private async render(
    current: Current,
    using: 'plain' | 'cut',
    lane?: Lane,
    tag = '',
  ): Promise<{ clear: number; path: string; opacity: number; outline: Edge; stands: boolean; touched: boolean }> {
    const { w: W, h: H } = this.stage()
    const { width, height } = this.tryBox()
    const tune = { ...this.view.tune }
    const { coloring, sticker } = this.view
    const touched = tune.opacity !== this.view.untuned.opacity
    const scale = touched ? undefined : this.view.rescale
    const tuned = !sameTuning(tune, this.view.untuned) || scale !== undefined

    const strength = touched
      ? `-${Math.round(tune.opacity * 100)}`
      : scale === undefined
        ? ''
        : `-x${Math.round(scale * 100)}`

    const mark = tuned ? `-${tune.size}-${tune.at}${strength}` : ''

    const path = join(
      this.scratch,
      `${current.site.key}-${current.id}${tag}${using === 'cut' ? 'c' : ''}${coloring === 'original' ? 'o' : ''}${sticker ? 'w' : ''}-${width}x${height}${mark}.png`,
    )

    const key = clarityKey(current, using, coloring, sticker, width, height, tag)
    const known = this.clarity.get(key)

    if (known && existsSync(path)) {
      current.fill = known.fill

      return { clear: known.clear, path, opacity: known.opacity, outline: known.outline, stands: known.stands, touched }
    }

    let job = this.rendering.get(path)

    if (!job) {
      job = this.renders
        .run(
          {
            job: 'show',
            from: using === 'cut' ? need(current.cut, 'the cut of a picture') : current.path,
            cut: using === 'cut',
            to: path,
            width,
            height,
            colors: this.entry,
            tone: this.tone,
            blur: (this.blurring * width) / fillSize(W, H).width,
            sticker,
            coloring,
            ...(tuned
              ? {
                  tune: {
                    size: tune.size,
                    at: tune.at,
                    ...(touched ? { opacity: tune.opacity } : {}),
                    ...(scale === undefined ? {} : { scale }),
                  },
                }
              : {}),
          },
          lane,
        )
        .then((shown) => {
          this.clarity.set(key, shown)

          if (tuned) {
            this.keepTuned(path)
          }

          return shown
        })
        .finally(() => {
          this.rendering.delete(path)
        })

      this.rendering.set(path, job)
    }

    const made = await job
    current.fill = made.fill

    return { clear: made.clear, path, opacity: made.opacity, outline: made.outline, stands: made.stands, touched }
  }

  private keepTuned(path: string): void {
    this.tunedFiles.push(path)

    while (this.tunedFiles.length > TUNED_HELD) {
      const at = this.tunedFiles.findIndex((file) => file !== this.view.shown?.path && file !== path)

      if (at === -1) {
        return
      }

      rmSync(need(this.tunedFiles.splice(at, 1)[0], 'a tuned file'), { force: true })
    }
  }

  private async present(): Promise<void> {
    const current = this.current

    if (!current) {
      return
    }

    const using = current.using
    const { coloring, sticker } = this.view
    const asked = this.view.tune.opacity
    const { clear, path, opacity, outline, stands, touched } = await this.render(current, using)

    if (
      this.current !== current ||
      current.using !== using ||
      this.view.coloring !== coloring ||
      this.view.sticker !== sticker
    ) {
      return
    }

    if (!touched && this.view.tune.opacity === asked) {
      this.view.untuned.opacity = opacity
      this.view.tune.opacity = this.view.rescale === undefined ? opacity : rescaled(this.view.rescale, 1, opacity)
      this.view.rescale = undefined
    }

    if (current.fill) {
      this.view.fill = current.fill
    }

    this.view.shown = {
      id: current.key,
      clear,
      bytes: current.size,
      path,
      cut: current.cut ? (using === 'cut' ? 'on' : 'off') : current.failed ? 'failed' : 'none',
      outline,
      blocks: this.blocksOf(current, outline, stands),
    }
  }

  private blocksOf(current: Current, outline: Edge, stands: boolean): EdgeBlocks {
    const fills: EdgeBlocks = outline !== 'whole' && !stands ? { sticker: 'fills' } : {}

    if (current.cut) {
      return fills
    }

    if (outline !== 'whole') {
      return { whole: 'bare', ...fills }
    }

    const why = current.failed
      ? current.failed === 'empty'
        ? 'empty'
        : 'failed'
      : !canRemoveBackground()
        ? 'uncut'
        : this.settings.setting('TTHEME_FIND_REMOVE_BG') === 'off'
          ? 'off'
          : 'partial'

    return { cut: why, sticker: why }
  }

  reveal(): void {
    if (this.showing) {
      this.showing.again = true

      return
    }

    void this.show().then((failure) => {
      if (failure) {
        this.tell({ text: failure.message, tone: 'error' })
        this.paint.draw()
      }
    })
  }

  private show(): Promise<Error | undefined> {
    if (this.showing) {
      this.showing.again = true

      return this.showing.over
    }

    const showing: Showing = { again: false, over: Promise.resolve(undefined) }
    this.showing = showing
    showing.over = this.shows(showing)

    return showing.over
  }

  private async shows(showing: Showing): Promise<Error | undefined> {
    const view = this.view
    let failure: Error | undefined

    do {
      showing.again = false
      failure = undefined
      const work: Work | undefined = this.current && { step: 'prepare', key: this.current.key }

      if (work && !view.work) {
        view.work = work
      }

      this.paint.flush()

      try {
        await this.present()
      } catch (error) {
        failure = error instanceof Error ? error : new Error(String(error))
      }

      this.cleared(work)
    } while (showing.again)

    this.showing = undefined

    if (view.redraw) {
      view.redraw.done = true
    }

    this.landed()
    this.paint.draw()

    return failure
  }
}
