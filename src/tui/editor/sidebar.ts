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
import { boxed, boxEdge, buttonOf, SEP } from '../parts.ts'
import { MARKS, type Paint } from '../style.ts'
import { keyZone } from '../zones.ts'
import { ansiLabels, baseRow, boxWidth, pairRow } from './cells.ts'
import type { Editing } from './model.ts'
import { gateBox, gateMisses } from './paint.ts'
import { editorBoxTopics } from './topics.ts'

const GATE_LEAST = 5

function actionRows(e: Editing, p: Paint, room: number): string[] {
  const pictures = e.options.find || e.pictures > 0

  const button = (key: string, label: string, on: boolean) => keyZone(key, buttonOf(p, label, on ? 'focus' : 'idle'))

  const buttons = [
    button('s', applyButton(), false),
    e.resettable() ? button('R', resetButton(), false) : '',
    pictures
      ? button('b', pictureButton(MARKS.pictures, e.pictures), e.pic && (e.pictures > 0 || !!e.options.find))
      : '',
    e.options.exports ? button('x', exportButton(), e.modal?.kind === 'menu' && e.modal.menu === 'export') : '',
  ].filter(Boolean)

  const rows: string[] = []

  for (const one of buttons) {
    const last = rows.at(-1)
    const joined = last === undefined ? undefined : `${last}${SEP}${one}`

    if (joined !== undefined && cells(joined) <= room) {
      rows[rows.length - 1] = joined
    } else {
      rows.push(` ${one}`)
    }
  }

  return rows
}

export function sidebar(e: Editing, p: Paint, c: Colors, side: number, height: number) {
  const failing = gateMisses(e)
  const dot = e.changedOnly ? p.warn(MARKS.on) : ' '
  const gate = failing === 0 ? p.ok(contrastOk(MARKS.ok)) : p.bold(contrastMissed(MARKS.miss, failing))

  const head = ` ${p.bold(sidebarTitle())}  ${gate}`
  const toggle = `${e.changedOnly ? p.bold(changedFilter()) : p.dim(changedFilter())}${dot}`
  const tabs = spread(head, keyZone('m', `${toggle} `), side)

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
  rows.push(...actionRows(e, p, width - 2).map((line) => boxed(p, line, width)))
  const actions = rows.length - 1
  rows.push(p.dim(boxEdge(width, 'bottom')))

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
