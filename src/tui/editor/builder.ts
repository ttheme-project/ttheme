import { layoutOf, paneLines, VERSIONS, validSpot } from '../../core/builder-layout.ts'
import { need } from '../../core/need.ts'
import { colorsOf } from '../../core/slots.ts'
import { fit } from '../ansi.ts'
import { painter } from '../style.ts'
import type { Drawn } from './art.ts'
import { type Cellrow, crop, drawn, overlay } from './cells.ts'
import { menuRows, POPOVER, popoverRows, withMenu } from './menu.ts'
import type { Editing } from './model.ts'
import { picker } from './picker.ts'
import { sidebar } from './sidebar.ts'
import { contentRows, frameRows, type Look, mockOf, stageOf, titleBar } from './stage.ts'
import { topBar, versionsPane } from './topbar.ts'

export function renderBuilder(
  e: Editing,
  cols: number,
  rows: number,
  color: boolean,
  look: Look = {},
): Drawn | undefined {
  const layout = layoutOf(cols, rows, e.scene)

  if (!layout) {
    return undefined
  }

  const p = painter(color)
  const shown = e.shown()
  const c = colorsOf(shown)
  const ui = colorsOf(look.chrome ? [...look.chrome] : e.list)
  const bar = sidebar(e, p, ui, layout.side, rows - 1)

  const popped =
    e.mode === 'tune'
      ? picker(e, p, ui, layout.side, bar.lines, bar.anchor, rows - 1, color && look.art === true)
      : { lines: bar.lines, art: undefined }

  const side =
    e.modal?.kind === 'menu' ? withMenu(popped.lines, menuRows(e.modal, p, ui), bar.actions, color) : popped.lines

  const behind = look.behind === true
  const pinned = e.inspect ? validSpot(layout, e.inspect.spot) : undefined
  const pictured = p.color && look.mock === true
  const stage = p.color && !pictured ? p.bg(stageOf(ui)) : ''
  const grid: Cellrow[] = Array.from({ length: rows - 3 }, () => [{ text: ' '.repeat(layout.width), sgr: stage }])

  const put = (row: number, col: number, cellrow: Cellrow) => {
    const at = row - 2

    const current = at >= 0 ? grid[at] : undefined

    if (current) {
      grid[at] = overlay(current, col, cellrow)
    }
  }

  const origin = layout.side + 1

  if (!pictured) {
    for (const [row, col, cellrow] of frameRows(p, ui, c.background, layout)) {
      put(row, col - origin, cellrow)
    }
  }

  for (const tile of layout.tiles) {
    contentRows(e, p, c, tile, pinned, behind).forEach((row, i) => {
      put(tile.row + i, tile.col - origin, row)
    })
  }

  const title = titleBar(e, p, ui, layout.title.cols, pictured)
  put(layout.title.row, layout.title.col - origin, title)
  const wide = Math.min(POPOVER, layout.width)
  const pop = pinned ? popoverRows(e, p, ui, wide) : undefined

  if (pinned && pop) {
    const tile = need(
      layout.tiles.find((t) => t.id === pinned.pane),
      'the pinned tile',
    )

    const part = paneLines(tile)[pinned.line]?.[pinned.run]

    if (part) {
      const col = Math.max(0, Math.min(tile.col - origin + 1 + part.col, layout.width - wide))
      const line = tile.row + pinned.line
      const below = line + 1
      const top = below + pop.length - 2 > rows - 2 ? line - pop.length : below
      pop.forEach((row, i) => {
        put(top + i, col, row)
      })
    }
  }

  const top = topBar(e, p, layout.width)
  const rule = p.dim('─'.repeat(layout.width))
  const divider = p.dim('│')
  const versions = versionsPane(e, p, ui, rows - 1)

  const lines = Array.from({ length: rows - 1 }, (_, r) => {
    const right = r === 0 ? top : r === 1 ? rule : drawn(crop(grid[r - 2] ?? [], 0, layout.width), color)

    return `${fit(side[r] ?? '', layout.side)}${r === 1 ? p.dim('├') : divider}${fit(right, layout.width)}${p.dim(r === 1 ? '┼' : '│')}${fit(versions[r] ?? '', VERSIONS)}`
  })

  return pictured
    ? { lines, art: popped.art, mock: mockOf(e, ui, c.background, layout, title, rows) }
    : { lines, art: popped.art }
}
