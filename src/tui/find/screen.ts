import * as say from '../../messages/tui/find-screen.ts'
import { type Help, overlay } from '../help.ts'
import { capped } from '../keycaps.ts'
import type { Placement } from '../kitty.ts'
import { open, painter } from '../style.ts'
import type { Zone } from '../zones.ts'
import { accountOver } from './account.ts'
import { B, D, type FindLine, lineAt, lineOf, PICTURE, type Seen } from './draw.ts'
import { grid } from './grid.ts'
import { MIN } from './layout.ts'
import { foot, pictureBusy } from './notes.ts'
import { panel } from './panel.ts'
import { suggestions } from './query.ts'
import { trial, trialKeys } from './try.ts'
import { type FindSpot, type FindView, type Frame, layerOf } from './types.ts'

function helpOver(lines: FindLine[], cols: number, rows: number, help: Help) {
  const { badge, keys, right } = help.bar(PICTURE)
  foot(lineAt(lines, rows - 1), cols, { badge, keys, ...(right ? { right } : {}) })
  const box = help.box(painter(true), cols, rows - 1)

  return {
    lines: overlay(
      lines.map((l) => l.render()),
      box.lines,
      cols,
      rows,
      1,
    ),
    top: box.top,
  }
}

function zonesOf(lines: FindLine[], under: Zone[] = []): Zone[] {
  return [...under, ...lines.flatMap((line, row) => line.zones(row))]
}

export function renderFind(told: FindView, cols: number, rows: number): Frame {
  const lines = Array.from({ length: rows }, () => lineOf(cols))
  const images: Placement[] = []
  const tiles: Zone<FindSpot>[] = []
  const accent = open('accent')
  const view: Seen = { ...told, reads: { beat: false } }

  if (cols < MIN.cols || rows < MIN.rows) {
    lines[0]?.put(0, 'ttheme find', B + accent)
    lines[1]?.put(0, say.tooSmall(MIN.cols, MIN.rows, cols, rows))
    lines[2]?.put(0, capped('esc back'), D, undefined, { kind: 'key', key: 'esc' })

    return { lines: lines.map((l) => l.render()), images, zones: zonesOf(lines), loader: false, tick: false }
  }

  const layer = layerOf(view)
  let waiting = false

  if (view.mode.on === 'grid') {
    waiting = grid(lines, images, tiles, cols, rows, view, accent)
  } else {
    trial(lines, images, cols, rows, view, accent)
    const tile = view.tiles[view.focus]
    waiting = tile !== undefined && pictureBusy(view, tile.key)
  }

  if (layer.on === 'query' && layer.query.suggest) {
    for (let r = 1; r < rows - 1; r++) {
      lines[r] = lineOf(cols)
    }

    suggestions(lines, layer.query.suggest, accent)

    return { lines: lines.map((l) => l.render()), images: [], zones: zonesOf(lines), loader: false, tick: false }
  }

  if (layer.on === 'account') {
    return accountOver(lines, images, cols, rows, layer.account, waiting, view.reads.beat)
  }

  if (layer.on === 'help' || layer.on === 'panel') {
    const keep = view.mode.on === 'grid' ? [] : images

    for (let r = 0; r < rows; r++) {
      lines[r] = lineOf(cols)
    }

    if (layer.on === 'help') {
      const drawn = helpOver(lines, cols, rows, layer.help)

      return {
        lines: drawn.lines,
        images: keep,
        zones: zonesOf(lines),
        loader: false,
        tick: false,
        helpTop: drawn.top,
      }
    }

    panel(lines, cols, rows, view, layer.panel, accent)

    return { lines: lines.map((l) => l.render()), images: keep, zones: zonesOf(lines), loader: false, tick: false }
  }

  const drawn = lines.map((l) => l.render())

  return {
    lines: view.keyed && layer.on === 'try' ? trialKeys(drawn, cols, rows, view) : drawn,
    images,
    zones: zonesOf(lines, tiles),
    loader: waiting,
    tick: view.reads.beat,
  }
}
