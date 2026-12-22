import { type Spot, tabNames } from '../../core/builder-layout.ts'
import { type Hex, luminance, type Oklch } from '../../core/color.ts'
import { boundOf, GATE_RULES, measure, missedRules, shownOf } from '../../core/contrast.ts'
import { inGamut, srgb } from '../../core/fix.ts'
import { need } from '../../core/need.ts'
import type { Colors } from '../../core/seeds.ts'
import { BASE, type Check, type Format, gatedOf, ruleSlots, slotAbbr, slotChecks } from '../../core/slots.ts'
import { cells } from '../../core/text.ts'
import { editorWords } from '../../messages/tui/editor-screen.ts'
import {
  fixHintFollow,
  fixHintMove,
  gateTitle,
  heldChroma,
  quitAnswers,
  quitChanges,
  quitTitle,
  quitUnsaved,
} from '../../messages/tui/palette-editor.ts'
import { fit, spread } from '../ansi.ts'
import { boxed, boxEdge, boxTitle, buttonOf, checkOf, moreOf, SEP, tipOf } from '../parts.ts'
import { FG_RESET, INK_RESET, type Look, LOOKS, MARKS, open, type Paint } from '../style.ts'
import { type Span, spanOf, trackOf } from '../track.ts'
import { type KeySpot, keyZone, spotGuard, type Target, type Tip, zone } from '../zones.ts'
import type { Editing } from './model.ts'
import { type Channel, CONTRAST, type Scope } from './tuning.ts'
import { QUIT_ANSWERS, type QuitAnswer } from './types.ts'

export const LEFT = 53

export type EditorSpot =
  | KeySpot
  | { kind: 'slot'; slot: number }
  | { kind: 'channel'; channel: number }
  | { kind: 'bar'; channel: number }
  | { kind: 'field'; field: number }
  | { kind: 'seed'; field: number }
  | { kind: 'scope'; scope: Scope }
  | { kind: 'view'; view: Editing['view'] }
  | { kind: 'scene'; scene: number }
  | { kind: 'choice'; index: number }
  | { kind: 'plane'; row: number; rows: number }
  | { kind: 'format'; format: Format }
  | { kind: 'run'; spot: Spot }
  | { kind: 'open'; slot: number }
  | { kind: 'place'; slot: number }
  | { kind: 'version'; index: number }
  | { kind: 'entry'; index: number }
  | { kind: 'picker' }
  | { kind: 'gate' }

export const isEditorSpot = spotGuard<EditorSpot>({
  key: true,
  slot: true,
  channel: true,
  bar: true,
  field: true,
  seed: true,
  scope: true,
  view: true,
  scene: true,
  choice: true,
  plane: true,
  format: true,
  run: true,
  open: true,
  place: true,
  version: true,
  entry: true,
  picker: true,
  gate: true,
})

const SPOT_LOOKS: Partial<Record<EditorSpot['kind'], Look>> = {
  scope: LOOKS.flat,
  scene: LOOKS.flat,
  view: LOOKS.flat,
  format: LOOKS.flat,
  choice: LOOKS.row,
  channel: LOOKS.bold,
  field: LOOKS.bold,
}

function familyOf(target: EditorSpot): string | undefined {
  return 'channel' in target ? `channel ${target.channel}` : 'field' in target ? `field ${target.field}` : undefined
}

export function spot(target: EditorSpot, text: string, look: Look = SPOT_LOOKS[target.kind] ?? LOOKS.still): string {
  return zone(target, text, target.kind === 'picker' ? undefined : look, familyOf(target))
}

export function ink(hex: Hex): Hex {
  return luminance(hex) > 0.35 ? '#000000' : '#ffffff'
}

export function heldOf(e: Editing, at: Oklch): number | undefined {
  return e.held !== undefined && e.held - at.c > 0.0005 ? e.held : undefined
}

export function baseButton(p: Paint, e: Editing, room: number, value?: string): string {
  const base = e.originalAt(e.slot())
  const chip = buttonOf(p, 'base', 'idle')
  const swatch = p.color ? `${p.fg(base)}${MARKS.swatch}${FG_RESET}` : ''
  const shown = [value ?? base, base, ''].map((text) => [chip, swatch, text].filter(Boolean).join(' '))

  return keyZone('r', shown.find((one) => cells(one) <= room) ?? chip)
}

export function ratioAt(ratio: number, width: number): number {
  return Math.round((Math.log(Math.max(1, ratio)) / Math.log(21)) * (width - 1))
}

export function contrastLine(p: Paint, e: Editing, barWidth: number, origin?: number): string {
  const here = e.mode === 'tune' && e.channel === CONTRAST
  const ratio = e.ratio()
  const { floor } = e.partner()
  const pos = e.slides.knob('ratio', ratioAt(ratio, barWidth))
  const tick = floor === undefined ? -1 : ratioAt(floor, barWidth)
  const was = origin === undefined ? -1 : ratioAt(origin, barWidth)
  const line = here ? '━' : '─'

  const bar = Array.from({ length: barWidth }, (_, k) =>
    k === pos ? p.bold(MARKS.on) : k === was ? MARKS.off : k === tick ? '┃' : k < tick ? p.dim(line) : line,
  ).join('')

  const shown = `${ratio.toFixed(2)}:1`.padStart(6)
  const grip: EditorSpot = { kind: 'channel', channel: CONTRAST }

  return `${spot(grip, here ? p.bold('▸◐') : p.dim(' ◐'))} ${spot({ kind: 'bar', channel: CONTRAST }, bar)} ${spot(grip, here ? p.bold(shown) : p.dim(shown))}`
}

export function fixHint(e: Editing, slot: number): string | undefined {
  if (!e.misses().has(slot)) {
    return undefined
  }

  if (ruleSlots(e.list, 'bright-follows').includes(slot)) {
    return fixHintFollow(slot - BASE.length < 8)
  }

  return fixHintMove()
}

export function detailChecks(e: Editing, slot: number, at: Oklch): Check[] {
  const checks = slotChecks(e.list, slot)
  const held = heldOf(e, at)

  if (held !== undefined) {
    checks.push({
      ok: undefined,
      text: heldChroma(held.toFixed(3), at.c.toFixed(3)),
    })
  }

  return checks
}

export function slotMarks(e: Editing, p: Paint, slot: number, missed: Set<number>, restore: string = FG_RESET): string {
  const dirty = e.changed(slot) ? (p.color ? `${open('warn')}${MARKS.on}${restore}` : MARKS.on) : ' '

  return `${dirty}${missed.has(slot) ? p.bold(MARKS.miss) : ' '}`
}

function gateLines(p: Paint, e: Editing, room: number, wide = LEFT): string[] {
  const rows = gateRows(e.list).sort((a, b) => Number(a.ok !== false) - Number(b.ok !== false))
  const failing = rows.filter((r) => r.ok === false).length
  const checked = (ok: boolean | undefined) => (failing === 0 && ok ? p.ok(MARKS.ok) : checkOf(p, ok))
  const width = wide - 4

  const rules = rows.map((r) => {
    const tail = `${r.value} ${r.bound}`
    const row = `  ${checked(r.ok)} ${spread(r.ok === false ? r.label : p.dim(r.label), p.dim(tail), width - 2)}`
    const names = [...new Set(r.slots)].map((slot) => slotAbbr(slot))
    const first = r.slots[0]
    const to = (line: string) => (first === undefined ? line : spot({ kind: 'slot', slot: first }, line))

    return names.length > 0 ? [to(row), to(`    ${p.dim(fit(names.join(', '), width - 2))}`)] : [to(row)]
  })

  const fits = (n: number) => rules.slice(0, n).flat().length + (n < rules.length ? 1 : 0) <= room
  const shown = Array.from({ length: rules.length + 1 }, (_, i) => rules.length - i).find(fits) ?? 0
  const lines = rules.slice(0, shown).flat()

  return shown < rules.length && room > 0 ? [...lines, `  ${p.dim(moreOf(1, rules.length - shown))}`] : lines
}

export function used(slot: number, role: string): boolean {
  const ansi = slot - BASE.length

  if (ansi >= 0) {
    return role === String(ansi) || role === `B${ansi}` || role === `K${ansi}`
  }

  return (slot === 3 && role === 's') || (slot === 2 && role === 'c')
}

export function roleSgr(p: Paint, c: Colors, role: string, mark: boolean): string {
  const under = mark ? open('under') : ''

  if (role === 'd') {
    return `${p.fg(c.foreground)}${open('dim')}${under}`
  }

  if (role === 'b') {
    return `${p.fg(c.foreground)}${open('bold')}${under}`
  }

  if (role === 's') {
    return `${p.bg(c.selection)}${p.fg(c.foreground)}${under}`
  }

  if (role === 'c') {
    return `${p.bg(c.cursor)}${under}`
  }

  const m = /^([BK]?)(\d+)$/.exec(role)

  if (!m) {
    return `${p.fg(c.foreground)}${under}`
  }

  const color = need(c.ansi[Number(m[2])], 'an ANSI color')

  if (m[1] === 'K') {
    return `${p.fg(need(c.ansi[0], 'an ANSI color'))}${p.bg(color)}${under}`
  }

  return `${p.fg(color)}${m[1] === 'B' ? open('bold') : ''}${under}`
}

export function gradient(p: Paint, samples: (Hex | undefined)[], at: number, lit: boolean, held?: number): string {
  const last = samples.length - 1
  const i = Math.max(0, Math.min(last, at))
  const o = held === undefined ? -1 : Math.max(0, Math.min(last, held))

  if (!p.color) {
    return samples.map((_, k) => (k === i ? MARKS.on : k === o ? MARKS.off : lit ? '━' : '─')).join('')
  }

  return samples
    .map((hex, k) => {
      const shown = hex ?? '#000000'

      if (k === i) {
        return `${p.bg(shown)}${p.fg(ink(shown))}${MARKS.on}${INK_RESET}`
      }

      if (k === o) {
        return hex ? `${p.bg(hex)}${p.fg(ink(hex))}${MARKS.off}${INK_RESET}` : `${p.fg('#aaaaaa')}${MARKS.off}`
      }

      return hex ? `${p.fg(hex)}█` : `${p.fg(lit ? '#777777' : '#555555')}░`
    })
    .join('')
    .concat(FG_RESET)
}

export function channelSamples(want: Oklch, channel: Channel, width: number): (Hex | undefined)[] {
  return Array.from({ length: width }, (_, k) => {
    const value = channel.min + ((channel.max - channel.min) * k) / (width - 1)
    const next = { ...want, [channel.key]: value }

    return srgb(next.l, next.c, next.h) ? inGamut(next.l, next.c, next.h) : undefined
  })
}

export function position(value: number, min: number, max: number, width: number): number {
  return Math.round(((value - min) / (max - min)) * (width - 1))
}

export function gateMisses(e: Editing): number {
  return gateRows(e.list).filter((row) => row.ok === false).length
}

export function gateBox(p: Paint, e: Editing, room: number, width: number): string[] {
  if (room < 3) {
    return []
  }

  const failing = gateMisses(e)
  const title = gateTitle(failing, MARKS.ok, MARKS.miss)

  return [
    boxTitle(width, title, p.dim, (text) =>
      zone({ kind: 'gate' } satisfies EditorSpot, (failing === 0 ? p.ok : p.dim)(text)),
    ),
    ...gateLines(p, e, room - 2, width - 1).map((line) => boxed(p, line, width)),
    p.dim(boxEdge(width, 'bottom')),
  ]
}

export function quitDialog(p: Paint, e: Editing, focus: QuitAnswer, cols: number, thumb?: Span): string[] {
  const width = Math.min(46, cols - 4)
  const edits = e.unsaved()

  const parts = quitChanges(edits, e.added)
  const keys = ['y', 'n', 'esc']

  const answers = trackOf(p, quitAnswers(), QUIT_ANSWERS.indexOf(focus), {
    ...(thumb ? { thumb } : {}),
    zone: (i, text) => keyZone(keys[i] ?? 'esc', text),
  })

  const row = (content: string) => boxed(p, content, width)

  return [
    boxTitle(width, quitTitle(), p.dim, p.bold),
    row(''),
    row(`  ${parts.length > 0 ? parts.join(SEP) : quitUnsaved()}`),
    row(''),
    row(`${' '.repeat(Math.max(0, Math.floor((width - 2 - cells(answers)) / 2)))}${answers}`),
    row(''),
    p.dim(boxEdge(width, 'bottom')),
  ]
}

const isKeySpot = spotGuard<KeySpot>({ key: true })

const BUTTON_KEYS = ['m', 's', 'R', 'b', 'x', 'r', 'l', '#']

export function editorTips(p: Paint, e: Editing): Tip[] {
  if (e.modal?.kind !== 'keys') {
    return []
  }

  const spotted = (target: Target) => (isEditorSpot(target) ? target : undefined)
  const version = e.keptAt()
  const last = tabNames().length - 1

  const tip = (key: string, match: (spot: EditorSpot | undefined) => boolean): Tip => ({
    match: (target) => match(spotted(target)),
    text: tipOf(p, key),
  })

  const keyed = (key: string): Tip => ({
    match: (target) => isKeySpot(target) && target.key === key,
    text: tipOf(p, key),
  })

  return [
    ...BUTTON_KEYS.map(keyed),
    tip('g', (spot) => spot?.kind === 'view' && spot.view !== e.view),
    tip('enter', (spot) => (spot?.kind === 'slot' || spot?.kind === 'open') && spot.slot === e.slot()),
    tip('tab', (spot) => spot?.kind === 'channel' && spot.channel === CONTRAST),
    ...(gateMisses(e) > 0 ? [tip('n', (spot) => spot?.kind === 'gate')] : []),
    tip('[ ]', (spot) => spot?.kind === 'version' && spot.index === version),
    tip('shift+←→', (spot) => spot?.kind === 'scene' && spot.scene === last),
  ]
}

export const VIEWS = ['slot', 'relations'] as const

export function viewLabels(): string[] {
  return [editorWords.color, editorWords.relations]
}

export function viewSpan(view: (typeof VIEWS)[number]): Span {
  return spanOf(viewLabels(), VIEWS.indexOf(view))
}

export function quitSpan(focus: QuitAnswer): Span {
  return spanOf(quitAnswers(), QUIT_ANSWERS.indexOf(focus))
}

interface GateRow {
  ok: boolean | undefined
  label: string
  value: string
  bound: string
  slots: number[]
}

export function gateRows(list: Hex[]): GateRow[] {
  const theme = gatedOf(list)
  const values = measure(theme)
  const missed = new Set(missedRules(theme).map((rule) => rule.rule))

  return GATE_RULES.map((rule, i) => {
    const value = need(values[i], 'the measure of a contrast rule')
    const ok = Number.isNaN(value) ? undefined : !missed.has(rule.rule)

    return {
      ok,
      label: rule.short,
      value: shownOf(value),
      bound: boundOf(rule),
      slots: ok === false ? ruleSlots(list, rule.rule) : [],
    }
  })
}
