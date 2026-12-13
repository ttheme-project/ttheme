import type { Colors } from '../../core/seeds.ts'
import { BASE, PAIRS } from '../../core/slots.ts'
import { cells } from '../../core/text.ts'
import {
  actionsTitle,
  applyButton,
  baseTitle,
  changedFilter,
  contrastMissed,
  contrastOk,
  exportButton,
  pictureButton,
  resetButton,
  sidebarTitle,
} from '../../messages/tui/builder.ts'
import { spread } from '../ansi.ts'
import { keysBox } from '../help.ts'
import { boxEdge, boxed, keyAfter, pillOf } from '../parts.ts'
import { MARKS, type Paint } from '../style.ts'
import { keyZone } from '../zones.ts'
import { ansiLabels, baseRow, boxWidth, pairRow } from './cells.ts'
import type { Editing } from './model.ts'
import { gateBox, gateMisses } from './paint.ts'
import { editorBoxTopics } from './topics.ts'

const GATE_LEAST = 5

function actionsRow(e: Editing, p: Paint, width: number): string {
  const pictures = e.options.find || e.pictures > 0

  const button = (key: string, label: string, on: boolean, keyed: boolean) => {
    const shown = on ? pillOf(p, label) : p.dim(label)

    return keyZone(key, keyed ? keyAfter(p, shown, key) : shown)
  }

  const row = (keyed: boolean) =>
    [
      button('s', applyButton(), true, keyed),
      e.resettable() ? button('R', resetButton(), false, keyed) : '',
      pictures
        ? button('b', pictureButton(MARKS.pictures, e.pictures), e.pic && (e.pictures > 0 || !!e.options.find), keyed)
        : '',
      e.options.exports
        ? button('x', exportButton(), e.modal?.kind === 'menu' && e.modal.menu === 'export', keyed)
        : '',
    ]
      .filter(Boolean)
      .join('  ')

  const keyed = ` ${row(true)}`

  return cells(keyed) <= width ? keyed : ` ${row(false)}`
}

export function sidebar(e: Editing, p: Paint, c: Colors, side: number, height: number) {
  const failing = gateMisses(e)
  const dot = e.changedOnly ? p.warn(MARKS.on) : ' '
  const gate = failing === 0 ? p.ok(contrastOk(MARKS.ok)) : p.bold(contrastMissed(MARKS.miss, failing))

  const head = ` ${p.bold(sidebarTitle())}  ${gate}`
  const toggle = `${e.changedOnly ? p.bold(changedFilter()) : p.dim(changedFilter())}${dot}`
  const keyed = keyZone('m', `${keyAfter(p, toggle, 'm')} `)
  const tabs = spread(head, cells(head) + cells(keyed) + 1 <= side ? keyed : keyZone('m', `${toggle} `), side)

  const body = height - 1
  const missed = e.misses()
  const width = boxWidth(side)
  const rows: string[] = []
  let anchor: number | undefined
  const bases = [...BASE.keys()].filter((slot) => e.visible(slot))

  if (bases.length > 0) {
    rows.push(p.dim(boxEdge(width, 'top', [[2, baseTitle()]])))

    for (const slot of bases) {
      if (slot === e.slot()) {
        anchor = rows.length
      }

      rows.push(boxed(p, baseRow(e, p, c, slot, width - 2, missed), width))
    }
  }

  const pairs = [...PAIRS.keys()].filter((row) => e.visible(BASE.length + row) || e.visible(BASE.length + row + 8))

  if (pairs.length > 0) {
    rows.push(p.dim(boxEdge(width, bases.length > 0 ? 'mid' : 'top', ansiLabels(side))))

    for (const row of pairs) {
      if (e.row === BASE.length + row) {
        anchor = rows.length
      }

      rows.push(boxed(p, pairRow(e, p, c, row, side, missed), width))
    }
  }

  rows.push(p.dim(boxEdge(width, rows.length > 0 ? 'mid' : 'top', [[2, actionsTitle()]])))
  const actions = rows.length
  rows.push(boxed(p, actionsRow(e, p, width - 2), width), p.dim(boxEdge(width, 'bottom')))

  const keys = keysBox(p, editorBoxTopics(e), width, true)
  const help = body - rows.length - keys.length >= GATE_LEAST ? keys : []
  const rules = gateBox(p, e, body - rows.length - help.length, width)
  const gap = body - rows.length - rules.length - help.length
  rows.push(...rules, ...Array.from({ length: Math.max(0, gap) }, () => ''), ...help)

  return {
    lines: [tabs, ...rows.slice(0, body)],
    anchor: anchor === undefined ? undefined : anchor + 1,
    actions: actions + 1,
  }
}
