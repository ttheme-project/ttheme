import { existsSync, mkdirSync, rmSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import type { Tone } from '../../core/backdrop-tone.ts'
import { extension } from '../../core/booru-parse.ts'
import type { Post, Rendition, Site } from '../../core/booru-terms.ts'
import { fileOf, postKey, rendition } from '../../core/booru.ts'
import type { PaletteEntry } from '../../core/manifest.ts'
import { need } from '../../core/need.ts'
import { type Edge, type EdgeBlocks, TUNE, TUNE_SIZE_LEAST } from '../../core/picture-panel.ts'
import { edgeBlocked } from '../../messages/images.ts'
import * as say from '../../messages/tui/find.ts'
import {
  canRemoveBackground,
  CutError,
  type CutFail,
  keepable,
  opaqueFile,
  removeBackground,
} from '../../pictures/cutout.ts'
import { fillSize, rescaled } from '../../pictures/drawing.ts'
import type { Pick } from '../../pictures/fit.ts'
import type { Lane, Renderer, Shown } from '../../pictures/render.ts'
import { type Box, stageOf } from '../../pictures/stage.ts'
import { DRAG, History } from '../history.ts'
import { type Action, dispatch } from '../kit/action.ts'
import { undoing } from '../undoing.ts'
import type { Hit } from '../zones.ts'
import type { Boards } from './boards.ts'
import { LinkKeys } from './credits.ts'
import type { Kept } from './kept.ts'
import type { Paint } from './paint.ts'
import { type Grid, heldPath, origPath, previewPath, reason } from './session.ts'
import type { Settings } from './settings.ts'
import type { Thumbs } from './thumbs.ts'
import { TryKeys } from './try.ts'
import { TuneKeys } from './tune.ts'
import type { FindSpot, FindView, Notice, Owns, Tile, TrialView, Tuning, Work } from './types.ts'

const SETTLE = 150

const PRELOAD = 2

const TRY_WIDTH = 1280

const TUNED_HELD = 16

const JPEG = new Set(['jpg', 'jpeg'])

export function sameTuning(a: Tuning, b: Tuning): boolean {
  return a.size === b.size && a.at === b.at && a.opacity === b.opacity
}

function sameLook(one: Look, other: Look): boolean {
  return changedField(one, other) === undefined
}

function changedField(one: Look, other: Look): number | undefined {
  if (one.coloring !== other.coloring) {
    return TUNE.colors
  }

  if ((one.current === other.current && one.using !== other.using) || one.sticker !== other.sticker) {
    return TUNE.edge
  }

  if (one.tune.size !== other.tune.size) {
    return TUNE.size
  }

  if (one.tune.at !== other.tune.at) {
    return TUNE.position
  }

  return one.tune.opacity !== other.tune.opacity || one.rescale !== other.rescale ? TUNE.opacity : undefined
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

interface Look {
  tune: Tuning
  base: number
  rescale?: number
  coloring: TrialView['coloring']
  sticker: boolean
  current?: Current
  using?: Current['using']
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
  private readonly history = new History<Look>({
    take: () => this.look(),
    put: (look) => this.restore(look),
    same: sameLook,
  })

  private readonly view: Owns<TrialView>
  private readonly grid: () => Grid
  private readonly entry: PaletteEntry
  private readonly tone: Tone
  private readonly blurring: number
  private readonly scratch: string
  private readonly signal: AbortSignal
  private readonly renders: Renderer
  private readonly kept: Kept
  private readonly paint: Paint
  private readonly boards: Boards
  private readonly thumbs: Thumbs
  private readonly settings: Settings
  private readonly inform: () => void
  private readonly tell: (notice?: Notice) => void
  private readonly focus: (index: number) => void
  private readonly install: () => void
  private readonly landed: () => void
  private readonly hint: (text: string) => void
  private readonly links: LinkKeys
  private readonly tunes: TuneKeys
  private readonly keys: TryKeys

  constructor(host: Host) {
    this.view = host.view
    this.grid = host.grid
    this.entry = host.entry
    this.tone = host.tone
    this.blurring = host.blurring
    this.scratch = host.scratch
    this.signal = host.signal
    this.renders = host.renders
    this.kept = host.kept
    this.paint = host.paint
    this.boards = host.boards
    this.thumbs = host.thumbs
    this.settings = host.settings
    this.inform = host.inform
    this.tell = host.tell
    this.focus = host.focus
    this.install = host.install
    this.landed = host.landed
    this.hint = host.hint
    this.links = new LinkKeys({ view: host.view, paint: host.paint, visit: host.visit })
    this.tunes = new TuneKeys({
      view: host.view,
      paint: host.paint,
      links: this.links,
      step: (key) => this.step(key),
      swap: () => this.swap(),
      recolor: () => this.recolor(),
      edge: (edge) => this.edge(edge),
      followEdge: () => this.followEdge(),
      tuned: (change, run) => this.tuned(change, run),
      install: () => this.install(),
      back: () => this.tryKey('esc'),
    })
    this.keys = new TryKeys({
      view: host.view,
      paint: host.paint,
      links: this.links,
      tunes: this.tunes,
      step: (key) => this.step(key),
      retry: () => this.retry(),
      inform: () => this.inform(),
      tell: (notice) => this.tell(notice),
      openPage: host.openPage,
      copyCredit: host.copyCredit,
      paste: () => void host.fromClipboard(),
      recolor: () => this.recolor(),
      swap: () => this.swap(),
      install: () => this.install(),
      leave: () => this.leave(),
    })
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

    this.tuned(() => {
      if (field === TUNE.size) {
        const top = Math.max(100, fill)
        const size = TUNE_SIZE_LEAST + Math.round(along * (top - TUNE_SIZE_LEAST + 1))
        view.tune.size = along === 1 || (fill > 0 && size >= fill) ? 'fill' : Math.min(top, size)
      } else {
        view.tune.opacity = Math.round(along * 100) / 100
      }
    }, DRAG)
  }

  grip(): void {
    this.history.pause()
  }

  tryKey(key: string): void {
    dispatch(this.tryActions(), key)
  }

  tryActions(): Action[] {
    return [
      ...this.keys.actions(),
      ...undoing({ undo: () => this.history.undo(), redo: () => this.history.redo(), say: (text) => this.hint(text) }),
    ]
  }

  step(key: string): void {
    this.direction = key === 'left' || key === 'h' || key === ',' ? -1 : 1
    this.focus(this.view.focus + this.direction)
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

  tuneKey(key: string): void {
    dispatch(this.tunes.actions(), key)
  }

  recolor(): void {
    const view = this.view
    const current = this.current

    if (!current || view.shown?.id !== current.key) {
      return
    }

    this.history.change(() => {
      view.rescale ??= scaleOf(view.tune.opacity, view.untuned.opacity)
      view.coloring = view.coloring === 'tone' ? 'original' : 'tone'
      view.tune.opacity = view.untuned.opacity
    })
    this.redrawn(current)
    this.paint.draw()
    this.reveal()
  }

  private tuned(change: () => void, run?: string): void {
    this.history.change(change, run)
    this.retune()
  }

  private redrawn(current: Current): void {
    this.view.redraw = { key: current.key, from: this.view.beat, done: false }
  }

  private look(): Look {
    const { tune, untuned, coloring, rescale, sticker } = this.view
    const current = this.current

    return {
      tune: { ...tune },
      base: untuned.opacity,
      coloring,
      sticker,
      ...(rescale === undefined ? {} : { rescale }),
      ...(current ? { current, using: current.using } : {}),
    }
  }

  private restore(look: Look): void {
    const view = this.view
    const current = this.current
    const field = changedField(this.look(), look)
    const recolored = view.coloring !== look.coloring
    view.tune = { ...look.tune }
    view.untuned.opacity = look.base
    view.coloring = look.coloring
    view.rescale = look.rescale

    if (current && look.using && look.current === current) {
      this.dress(current, look.using, look.sticker)
    }

    if (current && recolored) {
      this.redrawn(current)
    }

    if (view.mode.on === 'tune' && field !== undefined) {
      view.mode = { on: 'tune', field }
    }

    this.retune()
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
    this.history.clear()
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
    const source = await this.sourceOf(pick)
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

  private async sourceOf(pick: Pick): Promise<Source> {
    const { site, post } = pick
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
    const current = this.current

    if (!current) {
      return
    }

    if (this.history.change(() => this.dress(current, using, sticker))) {
      this.reveal()
    }
  }

  private dress(current: Current, using: Current['using'], sticker: boolean): void {
    const view = this.view

    if (!view.shown || (current.using === using && view.sticker === sticker)) {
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

    this.redrawn(current)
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
      void this.sourceOf(pick)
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
