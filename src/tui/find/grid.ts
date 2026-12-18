import { unqualified } from '../../core/names.ts'
import { need } from '../../core/need.ts'
import * as say from '../../messages/tui/find-screen.ts'
import { cap } from '../keycaps.ts'
import { lineStep } from '../keys.ts'
import { type Action, dispatch } from '../kit/action.ts'
import type { Placement } from '../kitty.ts'
import { partsWidth } from '../line.ts'
import { moreOf, SEP } from '../parts.ts'
import { MARKS } from '../style.ts'
import type { Zone } from '../zones.ts'
import type { Boards } from './boards.ts'
import type { Credits } from './credits.ts'
import {
  B,
  beat,
  D,
  dims,
  findHovers,
  type FindLine,
  frameBox,
  installMark,
  keyed,
  lineAt,
  type Part,
  PICTURE,
  reference,
  SEARCH_BADGE,
  type Seen,
  siteColor,
  spin,
  width,
} from './draw.ts'
import { GRID_TOP, gridLayout, HELD, HELD_ID, heldFit, TILE } from './layout.ts'
import { loader } from './loader.ts'
import { foot, noteLine, stageCount, stageLabel, status, where } from './notes.ts'
import type { Paint } from './paint.ts'
import { query, tabs, tagRow } from './query.ts'
import type { Grid } from './session.ts'
import type { Settings } from './settings.ts'
import type { Tags } from './tags.ts'
import type { Trial } from './trial.ts'
import type { FinderView, Owns } from './types.ts'
import { type FindSpot, layerOf, type Tile } from './types.ts'

const NO_PREVIEW = say.noPreview()

const TIP_BEATS = 50

const TIPS = ['space', 'o', 'c', 'a', '1-9', 'ctrl+v']

function shelf(lines: FindLine[], images: Placement[], cols: number, view: Seen, accent: string): void {
  lines[GRID_TOP - 1]?.put(0, '─'.repeat(cols - 1), D)
  const head = lineAt(lines, HELD.top - 1)
  const fit = heldFit(cols)
  const shown = view.held.length > fit ? Math.max(0, fit - 1) : view.held.length

  for (const [i, held] of view.held.slice(0, shown).entries()) {
    const x = i * HELD.pitch
    const sgr = held.up ? B : ''
    head.run(
      x + 1,
      held.page
        ? reference(String(held.id), sgr, held.page, siteColor(held.ansi))
        : [
            ['● ', siteColor(held.ansi)],
            [String(held.id), sgr],
          ],
    )

    if (held.up) {
      for (let r = 0; r < HELD.rows; r++) {
        lines[HELD.top + r]?.put(x, MARKS.gutter, accent)
      }
    }

    if (held.thumb) {
      images.push({
        id: HELD_ID + i,
        path: held.thumb,
        row: HELD.top,
        col: x + 1,
        cols: HELD.cols,
        rows: HELD.rows,
        z: -1,
      })
    }
  }

  if (shown < view.held.length) {
    head.put(shown * HELD.pitch + 1, `+${view.held.length - shown}`, D)
  }
}

function rail(lines: FindLine[], cols: number, view: Seen, height: number, content: number, accent: string): void {
  if (content <= height) {
    return
  }

  const size = Math.max(1, Math.round((height * height) / content))
  const at = Math.max(0, Math.min(height - size, Math.round((view.scroll * height) / content)))

  for (let r = 0; r < height; r++) {
    const on = r >= at && r < at + size
    lines[GRID_TOP + r]?.put(cols - 1, on ? '┃' : '│', on ? accent : D)
  }
}

function loading(view: Seen, waiting: boolean, shown: Tile[]): Part | undefined {
  if (waiting) {
    return [`${spin(view)} ${stageLabel(view)}${stageCount(view, SEP)}`, D]
  }

  const due = shown.filter((tile) => !tile.missing)
  const ready = due.filter((tile) => tile.thumb).length

  return ready < due.length ? [`${spin(view)} ${say.loadingThumbnails()}${SEP}${ready}/${due.length}`, D] : undefined
}

function gridKeys(line: FindLine, cols: number, used: number, view: Seen): void {
  const hints: [string, string][] = [
    ['space', 'unfold'],
    ['o', 'open'],
    ...(view.chips.length > 0 ? ([['1-9', 'tags']] as [string, string][]) : []),
    ['c', 'cutouts'],
    ['a', 'filters'],
    ['pgup', 'page'],
  ]

  const partsOf = (shown: [string, string][]) =>
    shown.flatMap(([k, l], i): Part[] => [
      ...(i > 0 ? ([['   ', '']] as Part[]) : []),
      [cap(k), B, undefined, keyed(k)],
      [` ${l}`, D, undefined, keyed(k)],
    ])

  while (hints.length > 0 && partsWidth(partsOf(hints)) > cols - used - 3) {
    hints.pop()
  }

  if (hints.length > 0) {
    line.right(cols, partsOf(hints))
  }
}

export function grid(
  lines: FindLine[],
  images: Placement[],
  tiles: Zone<FindSpot>[],
  cols: number,
  rows: number,
  view: Seen,
  accent: string,
): boolean {
  const { perRow, rowsVis, height } = gridLayout(cols, rows)
  query(lineAt(lines, 0), cols, view, accent)
  tabs(lineAt(lines, 1), cols, view)
  tagRow(lineAt(lines, 2), cols, view, accent)
  shelf(lines, images, cols, view, accent)
  const inside = lines.map((line, r) => (r >= GRID_TOP && r < GRID_TOP + height ? line : undefined))
  const first = Math.floor(view.scroll / TILE.height)
  const last = Math.floor((view.scroll + height - 1) / TILE.height)
  const shown: Tile[] = []

  for (let t = first; t <= last; t++) {
    const r0 = GRID_TOP + t * TILE.height - view.scroll

    for (let c = 0; c < perRow; c++) {
      const i = t * perRow + c
      const c0 = c * TILE.pitch
      const tile = view.tiles[i]

      if (!tile) {
        continue
      }

      shown.push(tile)
      const seen = Math.max(r0, GRID_TOP)
      const ends = Math.min(r0 + TILE.height, GRID_TOP + height)

      if (ends > seen) {
        tiles.push({
          row: seen,
          col: c0,
          width: TILE.pitch - 1,
          height: ends - seen,
          target: { kind: 'tile', index: i },
          hot: true,
        })
      }

      const on = i === view.focus
      const at = view.pointer

      const over =
        findHovers(view, { kind: 'tile', index: i }) &&
        at !== undefined &&
        at.row >= seen &&
        at.row < ends &&
        at.col >= c0 &&
        at.col < c0 + TILE.pitch - 1

      if (on) {
        frameBox(inside, r0, c0, TILE.height, TILE.pitch - 1, accent)
      } else if (over) {
        frameBox(inside, r0, c0, TILE.height, TILE.pitch - 1, D)
      }

      const top = r0 + 1
      const from = Math.max(top, GRID_TOP)
      const to = Math.min(top + TILE.rows, GRID_TOP + height)

      if (tile.thumb && to > from) {
        images.push({
          id: tile.key,
          path: tile.thumb,
          row: from,
          col: c0 + 1,
          cols: TILE.cols,
          rows: to - from,
          ...(to - from < TILE.rows ? { crop: from - top } : {}),
          z: -1,
        })
      } else if (tile.missing) {
        const middle = top + Math.floor(TILE.rows / 2)

        if (middle >= from && middle < to) {
          inside[middle]?.put(c0 + 1 + Math.floor((TILE.cols - width(NO_PREVIEW)) / 2), NO_PREVIEW, D)
        }
      }

      const row: Part[] = [
        ...installMark(view, tile.key),
        ...(tile.page || view.site !== 'all'
          ? reference(String(tile.id), on || over ? B : '', tile.page || undefined, siteColor(tile.siteAnsi))
          : ([
              ['● ', siteColor(tile.siteAnsi)],
              [String(tile.id), on || over ? B : ''],
            ] as Part[])),
        [' ', ''],
        dims(tile),
      ]

      const room = TILE.cols - (tile.mates.length > 0 ? 1 : 0)
      inside[r0 + 10]?.run(
        c0 + 1,
        partsWidth(row) > room
          ? row.map(([text, sgr, link, spot]): Part => [text.replace(/^(\S) $/, '$1'), sgr, link, spot])
          : row,
      )

      if (tile.mates.length > 0) {
        inside[r0 + 10]?.put(c0 + TILE.cols, '≈', accent)
      }

      inside[r0 + 11]?.put(c0 + 1, tile.artist ? unqualified(tile.artist, true).slice(0, TILE.cols - 8) : '—', D)
      const marks: Part[] = []

      if (tile.score > 0) {
        marks.push([`★${tile.score}`, D])
      }

      if (tile.variants > 1) {
        marks.push([` ×${tile.variants}`, accent])
      }

      if (marks.length > 0) {
        inside[r0 + 11]?.right(c0 + TILE.cols + 1, marks)
      }
    }
  }

  const filled = Math.ceil(view.tiles.length / perRow) * TILE.height
  rail(lines, cols, view, height, filled, accent)
  const below = Math.max(GRID_TOP, GRID_TOP + filled - view.scroll)
  const room = GRID_TOP + height - below
  const waiting = view.hunt !== undefined && room >= 2

  if (waiting) {
    loader(inside, below, room, cols - 1, view)
  }

  const quiet = view.hunt !== undefined && view.tiles.length === 0
  const stage = loading(view, waiting, shown)
  const used = noteLine(lines, rows, cols, status(view, stage))
  const above = view.top * perRow
  const more = view.tiles.length - (view.top + rowsVis) * perRow
  const scroll = [...(above > 0 ? [moreOf(-1, above)] : []), ...(more > 0 ? [moreOf(1, more)] : [])].join('   ')

  if (scroll && used + width(scroll) <= cols) {
    lines[rows - 2]?.put(used, scroll, D)
  }

  if (view.keyed && !quiet && !view.query) {
    gridKeys(lineAt(lines, rows - 2), cols, used + width(scroll), view)
  }

  if (!view.hunt && view.tiles.length === 0 && !view.notice && view.tag) {
    lines[GRID_TOP + 1]?.put(
      0,
      view.preset === 'cutouts'
        ? say.noCutouts(view.tag, where(view), cap('tab'), view.nextSite)
        : say.noPosts(view.tag, where(view), cap('tab'), view.nextSite),
      D,
    )
  }

  const closing = layerOf(view).on === 'closing'
  const tip = need(TIPS[Math.floor(beat(view) / TIP_BEATS) % TIPS.length], 'a tip')

  const tipParts: Part[] = [
    [say.tipLead(), D],
    [cap(tip), B],
    [` ${say.tip(tip)}`, D],
  ]

  if (view.query && !closing) {
    foot(lineAt(lines, rows - 1), cols, {
      badge: `${PICTURE} (TAG)`,
      keys: [
        ...(view.query.suggest ? ([['↑↓', 'pick']] as [string, string][]) : []),
        ['enter', 'search'],
        ['ctrl+v', 'paste'],
      ],
      right: ['esc', 'back'],
    })

    return waiting
  }

  foot(lineAt(lines, rows - 1), cols, {
    badge: SEARCH_BADGE,
    ...(quiet && !closing ? { lead: tipParts } : {}),
    keys:
      closing || quiet
        ? []
        : [
            ['←↑↓→', 'move'],
            ['enter', 'try on'],
            ['tab', 'site'],
            ['ctrl+v', 'paste'],
            ['s', 'settings'],
            ['/', 'search'],
            ['?', 'keys'],
          ],
    right: closing ? undefined : ['esc', 'back'],
  })

  return waiting
}

const CHIP_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9']

interface Host {
  view: Owns<FinderView>
  grid: () => Grid
  boards: Boards
  tags: Tags
  settings: Settings
  trial: Trial
  credits: Credits
  paint: Paint
  paste: () => void
  asks: (setting: string) => void
  turn: (key: string) => void
  leave: () => void
}

export class GridKeys {
  private readonly view: Owns<FinderView>
  private readonly grid: () => Grid
  private readonly boards: Boards
  private readonly tags: Tags
  private readonly settings: Settings
  private readonly trial: Trial
  private readonly credits: Credits
  private readonly paint: Paint
  private readonly paste: () => void
  private readonly asks: (setting: string) => void
  private readonly turn: (key: string) => void
  private readonly leave: () => void

  constructor(host: Host) {
    this.view = host.view
    this.grid = host.grid
    this.boards = host.boards
    this.tags = host.tags
    this.settings = host.settings
    this.trial = host.trial
    this.credits = host.credits
    this.paint = host.paint
    this.paste = host.paste
    this.asks = host.asks
    this.turn = host.turn
    this.leave = host.leave
  }

  key(key: string): void {
    dispatch(this.actions(), key)
  }

  actions(): Action[] {
    return [
      {
        name: 'move',
        keys: ['down', 'up', 'ctrl-j', 'ctrl-k', 'j', 'k', 'right', 'left', 'l', 'h'],
        run: (key) => this.move(key),
      },
      { name: 'page', keys: ['pgdn', 'pgup', 'home', 'end'], run: (key) => this.move(key) },
      { name: 'toggle', keys: CHIP_KEYS, run: (key) => this.tags.toggle(Number(key) - 1) },
      {
        name: 'select',
        keys: ['enter'],
        enabled: () => this.view.tiles[this.view.focus] !== undefined,
        run: () => this.select(),
      },
      { name: 'paste', keys: ['v'], run: () => this.paste() },
      { name: 'swap', keys: ['c'], run: () => this.swap() },
      { name: 'switch', keys: ['tab', 'shift-tab'], run: (key) => this.turn(key) },
      { name: 'search', keys: ['/'], run: () => this.search() },
      { name: 'unfold', keys: [' '], run: () => this.boards.unfold() },
      { name: 'open', keys: ['o', 'O'], run: (key) => this.credits.openPage(key === 'O') },
      { name: 'copy', keys: ['y'], run: () => this.credits.copy() },
      { name: 'settings', keys: ['s', 'a'], run: (key) => this.openSettings(key) },
      { name: 'back', keys: ['esc'], run: () => this.leave() },
    ]
  }

  private move(key: string): void {
    const view = this.view
    const { cols, rows } = this.grid()
    const { perRow, rowsVis } = gridLayout(cols, rows)

    const moves = new Map([
      ['left', -1],
      ['right', 1],
      ['h', -1],
      ['l', 1],
      ['pgup', -perRow * rowsVis],
      ['pgdn', perRow * rowsVis],
      ['home', -view.focus],
      ['end', view.tiles.length],
    ])

    const line = lineStep(key, true)
    const move = line === undefined ? moves.get(key) : line * perRow

    if (move !== undefined) {
      this.boards.focus(view.focus + move)
    }
  }

  private select(): boolean {
    const view = this.view

    if (!view.tiles[view.focus]) {
      return false
    }

    view.notice = undefined
    this.trial.enter()

    return true
  }

  private swap(): void {
    this.settings.swap()
    void this.boards.turn()
  }

  private search(): void {
    this.tags.edit()
    this.paint.draw()
  }

  private openSettings(key: string): void {
    const wanted = this.boards.wanted()

    if (key === 'a' && wanted) {
      this.asks(wanted)

      return
    }

    this.settings.open(key === 'a')
    this.paint.draw()
  }
}
