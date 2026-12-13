import { VERSIONS } from '../../core/builder-layout.ts'
import type { Hex } from '../../core/color.ts'
import type { Colors } from '../../core/seeds.ts'
import { colorsOf } from '../../core/slots.ts'
import { cells } from '../../core/text.ts'
import {
  changedCount,
  earlierLabel,
  noVersionsYet,
  originalLabel,
  unsavedLabel,
  versionsKeys,
  versionsTitle,
} from '../../messages/tui/builder.ts'
import { fit } from '../ansi.ts'
import { capped } from '../keycaps.ts'
import { SEP } from '../parts.ts'
import { INK_RESET, LOOKS, MARKS, type Paint } from '../style.ts'
import { gutterOf } from './cells.ts'
import type { Editing } from './model.ts'
import { spot } from './paint.ts'

export function topBar(e: Editing, p: Paint, width: number): string {
  const mark = p.accent(MARKS.current)
  const titled = `${mark} ${p.bold(e.options.title)}  ${p.dim(e.options.name)}`
  const changes = e.changes()
  const dot = p.warn(MARKS.on)
  const unsaved = `${dot} ${p.dim(unsavedLabel())}`
  const counted = changes > 0 ? `${dot} ${p.dim(`${unsavedLabel()}${SEP}${changedCount(changes)}`)}` : unsaved
  const states = e.dirty() ? [counted, unsaved, dot] : ['']

  for (const head of [titled, `${mark} ${p.dim(e.options.name)}`]) {
    for (const state of states) {
      const bar = [head, state].filter(Boolean).join('   ')

      if (cells(bar) < width) {
        return fit(bar, width)
      }
    }
  }

  const last = states.at(-1) ?? ''
  const room = width - cells(last) - 6

  return fit([`${mark} ${p.dim(fit(e.options.name, room, false))}`, last].filter(Boolean).join('   '), width)
}

function stampOf(at: number | undefined, now: Date): string {
  if (at === undefined) {
    return earlierLabel()
  }

  const day = new Date(at)
  const two = (n: number) => String(n).padStart(2, '0')
  const date = `${two(day.getMonth() + 1)}-${two(day.getDate())}`

  return day.getFullYear() === now.getFullYear()
    ? `${date} ${two(day.getHours())}:${two(day.getMinutes())}`
    : `${day.getFullYear()}-${date}`
}

function stripOf(p: Paint, list: readonly Hex[]): string {
  if (!p.color) {
    return ''
  }

  const c = colorsOf([...list])
  const accents = c.ansi.slice(1, 7).map((hex) => `${p.fg(hex)}${MARKS.swatch}`)

  return `${p.bg(c.background)}${accents.join('')}${p.fg(c.foreground)}Aa${INK_RESET}`
}

export function versionsPane(e: Editing, p: Paint, ui: Colors, height: number): string[] {
  const kept = e.kept()
  const at = e.keptAt()
  const now = new Date()
  const inner = VERSIONS - 1

  const head = [` ${p.bold(versionsTitle())}`, p.dim('─'.repeat(VERSIONS))]
  const pending = at < 0 ? [` ${p.warn(MARKS.on)} ${p.dim(unsavedLabel())}`] : []

  const rows = kept.map((one, i) => {
    const here = i === at
    const label = (one.original ? originalLabel() : stampOf(one.at, now)).padEnd(12)
    const line = fit(`${gutterOf(p, ui, here)}${here ? p.bold(label) : label}${stripOf(p, one.list)}`, inner)

    return spot(
      { kind: 'version', index: i },
      here && p.color ? `${p.bg(ui.selection)}${p.fg(ui.foreground)}${line}${INK_RESET}` : line,
      LOOKS.row,
    )
  })

  const foot = [
    ...(kept.every((one) => one.original) ? [` ${p.dim(fit(noVersionsYet(), inner - 1))}`] : []),
    ` ${p.dim(capped(versionsKeys()))}`,
  ]

  const room = Math.max(0, height - head.length - pending.length - foot.length - 1)
  const top = Math.max(0, Math.min(at - Math.floor(room / 2), rows.length - room))
  const shown = rows.slice(top, top + room)

  return [...head, ...pending, ...shown, '', ...foot]
}
