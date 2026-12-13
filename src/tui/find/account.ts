import { cells as columns } from '../../core/text.ts'
import { linked } from '../ansi.ts'
import { overlay } from '../help.ts'
import { cut } from '../line.ts'
import { boxEdge, boxed, boxTitle, buttonOf, framed } from '../parts.ts'
import { FG_RESET, LOOKS, MARKS, painter, slotFg } from '../style.ts'
import { unzoned, zone } from '../zones.ts'
import { type FindLine, lineAt, lineOf, PICTURE, wrapped } from './draw.ts'
import { foot } from './notes.ts'
import type { AccountAsk, FindSpot, Frame, Placement } from './types.ts'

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

export function accountOver(
  lines: FindLine[],
  images: Placement[],
  cols: number,
  rows: number,
  ask: AccountAsk,
  waiting: boolean,
  tick: boolean,
): Frame {
  const dialog = accountDialog(ask, cols)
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
    tick,
  }
}
