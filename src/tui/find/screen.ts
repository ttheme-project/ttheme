import { cells as columns } from '../../core/text.ts'
import * as say from '../../messages/tui/find-screen.ts'
import { linked } from '../ansi.ts'
import { type Help, overlay } from '../help.ts'
import { capped } from '../keycaps.ts'
import { cut } from '../line.ts'
import { boxEdge, boxed, boxTitle, buttonOf, framed } from '../parts.ts'
import { FG_RESET, LOOKS, MARKS, open, painter, slotFg } from '../style.ts'
import { unzoned, type Zone, zone } from '../zones.ts'
import { B, D, type FindLine, lineAt, lineOf, PICTURE, type Seen, wrapped } from './draw.ts'
import { grid } from './grid.ts'
import { MIN } from './layout.ts'
import { foot, pictureBusy } from './notes.ts'
import { panel } from './panel.ts'
import { suggestions } from './query.ts'
import { trial, trialKeys } from './try.ts'
import { type AccountAsk, type FindSpot, type FindView, type Frame, layerOf, type Placement } from './types.ts'

function accountDialog(ask: AccountAsk, cols: number): string[] {
  const p = painter(true)
  const w = Math.min(62, cols - 4)
  const row = (content: string) => boxed(p, content, w)
  const room = w - 6
  const ink = slotFg(ask.siteAnsi)
  const shown = cut(ask.link.replace(/^https?:\/\//, ''), room - 2)

  const link = zone(
    { kind: 'link', url: ask.link } satisfies FindSpot,
    `${ink}${MARKS.link} ${linked(shown, ask.link)}${FG_RESET}`,
    LOOKS.bold,
  )

  const told = ask.note
    ? p.warn(cut(ask.note, room))
    : ask.read
      ? p.dim(`→ ${ask.read}`)
      : ask.typed.trim()
        ? p.warn(ask.unread)
        : ''

  const typing = ask.focus === 'field'
  const empty = typing ? '_' : p.dim(ask.field)
  const box = framed(p, w - 6, ask.typed ? `${ask.typed}${typing ? '_' : ''}` : empty, typing)
  const field = box.map((line) => zone({ kind: 'account', act: 'field' } satisfies FindSpot, line, LOOKS.soft))
  const saveState = ask.read ? (ask.focus === 'save' ? 'focus' : 'idle') : 'off'
  const saveChip = buttonOf(p, 'Save', saveState)
  const save = ask.read ? zone({ kind: 'account', act: 'save' } satisfies FindSpot, saveChip, LOOKS.flat) : saveChip

  return [
    boxTitle(w, ` ${ask.title} `, p.dim, p.bold),
    row(''),
    ...wrapped(ask.about, room).map((line) => row(`  ${line}`)),
    row(''),
    row(`  ${link}`),
    row(''),
    row(`  ${ask.field}`),
    ...field.map((line) => row(`  ${line}`)),
    row(`  ${told}`),
    row(''),
    row(`${' '.repeat(Math.max(0, Math.floor((w - 2 - columns(save)) / 2)))}${save}`),
    row(''),
    p.dim(boxEdge(w, 'bottom')),
  ]
}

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
    const dialog = accountDialog(layer.account, cols)
    const w = Math.max(...dialog.map((line) => columns(unzoned(line))))
    const x = Math.floor((cols - w) / 2)
    const y = Math.max(0, Math.min(Math.max(1, Math.floor((rows - dialog.length) / 2)), rows - 1 - dialog.length))
    lines[rows - 2] = lineOf(cols)
    lines[rows - 1] = lineOf(cols)
    foot(lineAt(lines, rows - 1), cols, {
      badge: `${PICTURE} (ACCOUNT)`,
      keys: [
        ['↑↓', 'move'],
        ['enter', 'save'],
        ['ctrl+v', 'paste'],
        ['ctrl+o', 'profile'],
      ],
      right: ['esc', 'close'],
    })

    return {
      lines: overlay(
        lines.map((l) => l.render()),
        dialog,
        cols,
        rows,
        1,
      ),
      images: images.filter(
        (image) =>
          image.col + image.cols <= x ||
          image.col >= x + w ||
          image.row + image.rows <= y ||
          image.row >= y + dialog.length,
      ),
      zones: [],
      loader: waiting,
      tick: view.reads.beat,
    }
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
