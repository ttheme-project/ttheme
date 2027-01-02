import { TUNE } from '../../core/picture-panel.ts'
import { sceneAt, sceneParts, SCENES, WIDE } from '../../core/scenes.ts'
import * as say from '../../messages/tui/find-screen.ts'
import { keysBox, keysWidth } from '../help.ts'
import { lineStep } from '../keys.ts'
import type { Action } from '../kit/action.ts'
import type { Placement } from '../kitty.ts'
import { partsWidth } from '../line.ts'
import { SEP } from '../parts.ts'
import { megabytes } from '../pending.ts'
import { open, painter, slotBg, slotFg } from '../style.ts'
import { spanOf } from '../track.ts'
import { cover } from '../zones.ts'
import type { LinkKeys } from './credits.ts'
import { credits, linkFocus } from './credits.ts'
import {
  B,
  badge,
  bg,
  D,
  dims,
  fg,
  type FindLine,
  installState,
  lineAt,
  type Part,
  reference,
  type Seen,
  siteColor,
  trackParts,
  TRY_BADGE,
  width,
} from './draw.ts'
import { SAMPLE_REACH, TRY_ID } from './layout.ts'
import { failedOn, foot, noteLine, status, TIPS_FOOT, transparent } from './notes.ts'
import type { Paint } from './paint.ts'
import { KEYS, pictureHint } from './topics.ts'
import type { TuneKeys } from './tune.ts'
import { edgePicked, type PanelDrawn, TUNE_BESIDE, TUNE_WIDEST, tunePanel } from './tune.ts'
import type { Notice, Owns, TrialView } from './types.ts'
import { layerOf } from './types.ts'

const BELOW_BG = -1073741826

function roleSgr(role: string, view: Seen): string {
  if (role === 'd') {
    return D
  }

  if (role === 'b') {
    return B
  }

  if (role === 's') {
    return bg(view.colors.selection)
  }

  if (role === 'c') {
    return bg(view.colors.cursor)
  }

  const m = /^([BK]?)(\d+)$/.exec(role)

  if (!m) {
    return ''
  }

  const n = Number(m[2])

  if (m[1] === 'K') {
    return `${slotFg(0)}${slotBg(n)}`
  }

  return `${m[1] === 'B' ? B : ''}${slotFg(n)}`
}

function sceneTabs(line: FindLine | undefined, col: number, room: number, view: Seen, accent: string): void {
  const at = SCENES.indexOf(sceneAt(view.scene))
  const labels = SCENES.map((scene) => scene.name)
  const target = spanOf(labels, at)

  const strip = trackParts(labels, at, open('pill'), (scene) => ({ kind: 'scene', scene }), {
    thumb: view.slides?.thumb('scene', target) ?? target,
  })

  const fits = partsWidth(strip) <= room
  line?.run(
    col,
    fits
      ? strip
      : [
          [sceneAt(view.scene).name, B + accent],
          [`  ${at + 1}/${SCENES.length}`, D],
        ],
  )
}

function specimen(
  lines: FindLine[],
  row: number,
  col: number,
  sw: number,
  maxRow: number,
  view: Seen,
  accent: string,
): void {
  const { ansi, cursor } = view.colors
  sceneTabs(lines[row - 2], col, sw, view, accent)
  let cw = sw < WIDE ? 3 : 4

  if (sw >= 56) {
    cw = Math.min(7, Math.floor((sw + 1) / 8) - 1)
  }

  let c = col

  for (let i = 0; i < 8; i++) {
    c = (lines[row]?.put(c, '▀'.repeat(cw), fg(ansi[i] ?? cursor) + bg(ansi[i + 8] ?? cursor)) ?? c) + 1
  }

  let r = row + 2

  for (const text of sceneAt(view.scene).lines) {
    const parts = sceneParts(text, sw)

    if (!parts) {
      continue
    }

    if (r > maxRow) {
      return
    }

    lines[r]?.run(
      col,
      parts.map(([t, role]): Part => [t, roleSgr(role, view)]),
    )
    r++
  }
}

function tagLines(tags: string[], room: number, most: number): string[] {
  let last: string[] = []
  const out: string[][] = [last]

  for (const tag of tags) {
    if (last.length === 0 || width([...last, tag].join('  ')) <= room) {
      last.push(tag)
    } else if (out.length < most) {
      last = [tag]
      out.push(last)
    } else {
      break
    }
  }

  let kept = out.reduce((n, line) => n + line.length, 0)

  while (kept < tags.length && last.length > 0 && width([...last, `+${tags.length - kept}`].join('  ')) > room) {
    last.pop()
    kept--
  }

  if (kept < tags.length) {
    last.push(`+${tags.length - kept}`)
  }

  return out.flatMap((line) => (line.length > 0 ? [line.join('  ')] : []))
}

function details(lines: FindLine[], row: number, col: number, room: number, maxRow: number, view: Seen): void {
  const info = view.info
  const tile = view.tiles[view.focus]

  if (!info || !tile) {
    return
  }

  const shown = view.shown?.id === tile.key ? view.shown : undefined
  const at = col + 12
  const text = Math.max(12, room - 12)

  const file = [
    `${tile.width}×${tile.height}${info.ext ? ` ${info.ext.toUpperCase()}` : ''}`,
    ...(shown && shown.bytes > 0 ? [megabytes(shown.bytes)] : []),
  ].join(SEP)

  const rated = [info.rating ?? '—', tile.score > 0 ? `★${tile.score}` : '', info.posted ?? '']
    .filter(Boolean)
    .join(SEP)

  const tagRows = (tags: string[], most: number): Part[][] =>
    tags.length > 0 ? tagLines(tags, text, most).map((line): Part[] => [[line, '']]) : [[['—', D]]]

  const said: [string, Part[][]][] = [
    ['Characters', tagRows(info.characters, 2)],
    ['Work', tagRows(info.series, 1)],
    ['Tags', tagRows(info.tags, 3)],
    ['Rating', [[[rated, rated === '—' ? D : '']]]],
    ['File', [[[file, ''], ...(shown ? ([['  ', '']] as Part[]) : []), ...(shown ? transparent(shown) : [])]]],
    ['Uploader', [[info.uploader ? [info.uploader, ''] : ['—', D]]]],
  ]

  let r = row

  for (const [label, values] of said) {
    if (r + values.length - 1 > maxRow) {
      return
    }

    lines[r]?.put(col, label, D)

    for (const parts of values) {
      lines[r]?.run(at, parts)
      r++
    }
  }
}

export function trial(
  lines: FindLine[],
  images: Placement[],
  cols: number,
  rows: number,
  view: Seen,
  accent: string,
): void {
  const tile = view.tiles[view.focus]

  if (!tile) {
    return
  }

  const shown = view.shown?.id === tile.key ? view.shown : undefined

  const meta: Part[] = [
    badge(view, tile.site, tile.siteAnsi),
    ['  ', ''],
    ...reference(String(tile.id), B, tile.page || undefined, siteColor(tile.siteAnsi)),
    ['  ', ''],
    dims(tile),
    ...installState(view, tile.key),
  ]

  if (tile.score > 0) {
    meta.push([`${SEP}★${tile.score}`, D])
  }

  if (shown && shown.bytes > 0) {
    meta.push([`${SEP}${megabytes(shown.bytes)}`, D])
  }

  if (shown) {
    meta.push(['  ', ''], ...transparent(shown))

    if (view.coloring === 'original') {
      meta.push([`${SEP}${say.originalColors()}`, D])
    }
  }

  lines[0]?.run(0, meta)

  if (tile.mates.length > 0) {
    lines[0]?.right(cols, [
      ['≈ ', accent],
      [tile.mates.join(' '), D],
    ])
  }

  const beside = cols >= TUNE_BESIDE
  const wide = Math.min(TUNE_WIDEST, cols - SAMPLE_REACH - 4)
  const layer = layerOf(view)
  const tuning = view.mode.on === 'tune' ? view.mode : undefined
  const enter = failedOn(view, tile.key) ? 'try again' : 'install'

  const panel =
    beside || tuning
      ? tunePanel(
          lines,
          images,
          beside ? 1 : 5,
          beside ? cols - 2 - wide : 2,
          beside ? wide : Math.min(cols - 4, 60),
          rows,
          view,
          accent,
        )
      : ({ spun: false, sourced: false } satisfies PanelDrawn)

  const lift = panel.sourced && beside ? 3 : 0

  if (!panel.sourced) {
    credits(lines, 1, 0, 14, cols - 1, view, accent)
  }

  if (view.details && (beside || !tuning)) {
    details(lines, 5 - lift, 2, Math.min(cols - 4, Math.max(48, Math.floor(cols * 0.55))), rows - 3, view)
  } else if (beside || !tuning) {
    specimen(lines, 7 - lift, 2, (beside ? cols - wide - 2 : cols) - 4, rows - 3, view, accent)
  }

  const { spun } = panel

  noteLine(lines, rows, cols, status(view, undefined, spun))

  const laid = shown ?? (view.sketch?.id === tile.key ? view.sketch : view.shown)

  if (laid) {
    images.push({ id: TRY_ID + laid.id, path: laid.path, row: 0, col: 0, cols, rows, z: BELOW_BG, at: view.tune.at })
  }

  if (view.tips && layer.on !== 'closing') {
    foot(lineAt(lines, rows - 1), cols, TIPS_FOOT)

    return
  }

  if (tuning) {
    foot(lineAt(lines, rows - 1), cols, {
      badge: TRY_BADGE,
      keys: [
        ['↑↓', 'move'],
        ['←→', 'change'],
        ...(tuning.field === TUNE.colors || (tuning.field === TUNE.edge && !edgePicked(view))
          ? []
          : ([['=', 'reset']] as [string, string][])),
        ['u', 'undo'],
        ['+', 'reset all'],
        ...(tuning.field === TUNE.position
          ? ([['1-9', 'place']] as [string, string][])
          : tuning.field === TUNE.colors || tuning.field === TUNE.edge
            ? []
            : ([['shift+←→', 'by 10']] as [string, string][])),
        ['c', 'colors'],
        ...(view.shown?.cut === 'on' || view.shown?.cut === 'off' ? [['x', 'cut out'] as [string, string]] : []),
        ...pictureHint(', .', view),
        ['enter', enter],
      ],
      right: ['esc', 'back'],
    })

    return
  }

  foot(lineAt(lines, rows - 1), cols, {
    badge: TRY_BADGE,
    keys:
      layer.on === 'closing'
        ? []
        : linkFocus(view) !== undefined
          ? [
              ['←→', 'link'],
              ['enter', 'open'],
              ['↑↓', 'move'],
              ['y', 'copy credit'],
              ['?', 'keys'],
            ]
          : [
              ...pictureHint('←→', view),
              ['↑↓', 'move'],
              ['enter', enter],
              ['c', 'colors'],
              ['i', 'details'],
              ...(view.details ? [] : [['shift+←→', 'sample'] as [string, string]]),
              ...(view.shown?.cut === 'on' || view.shown?.cut === 'off' ? [['x', 'cut out'] as [string, string]] : []),
              ['?', 'keys'],
            ],
    right: layer.on === 'closing' ? undefined : ['esc', 'back'],
  })
}

export function trialKeys(drawn: string[], cols: number, rows: number, view: Seen): string[] {
  const reach = view.details ? 2 + Math.max(48, Math.floor(cols * 0.55)) : SAMPLE_REACH
  const wide = Math.min(keysWidth(KEYS.try), cols - reach - 2)
  const box = keysBox(painter(true), KEYS.try, wide)
  const top = rows - 1 - box.length

  return drawn.map((line, i) => {
    const part = box[i - top]

    return part === undefined ? line : cover(line, cols - 1 - wide, part)
  })
}

interface Host {
  view: Owns<TrialView>
  paint: Paint
  links: LinkKeys
  tunes: TuneKeys
  step: (key: string) => void
  retry: () => boolean
  inform: () => void
  tell: (notice?: Notice) => void
  openPage: (post: boolean) => void
  copyCredit: () => void
  paste: () => void
  recolor: () => void
  swap: () => void
  install: () => void
  leave: () => void
}

export class TryKeys {
  private readonly view: Owns<TrialView>
  private readonly paint: Paint
  private readonly links: LinkKeys
  private readonly tunes: TuneKeys
  private readonly step: (key: string) => void
  private readonly retry: () => boolean
  private readonly inform: () => void
  private readonly tell: (notice?: Notice) => void
  private readonly openPage: (post: boolean) => void
  private readonly copyCredit: () => void
  private readonly paste: () => void
  private readonly recolor: () => void
  private readonly swap: () => void
  private readonly install: () => void
  private readonly leave: () => void

  constructor(host: Host) {
    this.view = host.view
    this.paint = host.paint
    this.links = host.links
    this.tunes = host.tunes
    this.step = host.step
    this.retry = host.retry
    this.inform = host.inform
    this.tell = host.tell
    this.openPage = host.openPage
    this.copyCredit = host.copyCredit
    this.paste = host.paste
    this.recolor = host.recolor
    this.swap = host.swap
    this.install = host.install
    this.leave = host.leave
  }

  actions(): Action[] {
    return [
      ...this.links.actions(),
      { name: 'retry', keys: ['enter'], enabled: () => this.failedHere(), run: () => this.retry() },
      { name: 'details', keys: ['i'], run: () => this.toggleDetails() },
      { name: 'open', keys: ['o', 'O'], run: (key) => this.openPage(key === 'O') },
      { name: 'copy', keys: ['y'], run: () => this.copyCredit() },
      { name: 'paste', keys: ['v'], run: () => this.paste() },
      ...(this.view.mode.on === 'tune' ? this.tunes.actions() : this.trialActions()),
    ]
  }

  private trialActions(): Action[] {
    return [
      { name: 'scene', keys: ['shift-right', 'shift-left'], run: (key) => this.turnScene(key) },
      { name: 'next', keys: ['right', 'left', 'l', 'h', '.', ','], run: (key) => this.step(key) },
      { name: 'tune', keys: ['down', 'up', 'ctrl-j', 'ctrl-k'], run: (key) => this.tuneFrom(key) },
      { name: 'recolor', keys: ['c'], run: () => this.recolor() },
      { name: 'swap', keys: ['x'], run: () => this.swap() },
      { name: 'install', keys: ['enter'], run: () => this.install() },
      { name: 'back', keys: ['esc'], run: () => this.back() },
    ]
  }

  private failedHere(): boolean {
    const tile = this.view.tiles[this.view.focus]

    return tile !== undefined && this.view.work?.step === 'failed' && this.view.work.key === tile.key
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

  private tuneFrom(key: string): void {
    this.view.mode =
      (lineStep(key) ?? 0) < 0
        ? this.links.sources({ on: 'tune', field: TUNE.opacity }, true)
        : { on: 'tune', field: TUNE.colors }
    this.paint.draw()
  }

  private back(): void {
    this.leave()
    this.tell()
    this.paint.draw()
  }
}
