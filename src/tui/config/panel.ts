import { cells } from '../../core/text.ts'
import * as say from '../../messages/tui/config.ts'
import { fit, spread, wrapText } from '../ansi.ts'
import { boxEdge, boxTitle, framed } from '../parts.ts'
import { close, LOOKS, MARKS, open, type Paint } from '../style.ts'
import { zone } from '../zones.ts'
import { type Choice, defaultOf, editable, type Field, NEW_PRESET, PRESET, shown, ticks } from './fields.ts'

export interface ChoiceSpot {
  kind: 'choice'
  at: number
}

export interface Typing {
  text: string
  error?: string
}

export interface Shown {
  p: Paint
  field: Field
  value: string
  saved: string
  locked: boolean
  cursor: number
  scope?: 'preset' | 'common'
  typing?: Typing
}

const TICKED = '[x]'
const UNTICKED = '[ ]'

function named(field: Field, value: string): Choice[] {
  if (value === NEW_PRESET || field.choices.some((choice) => choice.value === value)) {
    return [...field.choices]
  }

  const mine: Choice = { value, label: value, note: say.presetToMake() }

  return field.choices.flatMap((choice) => (choice.value === NEW_PRESET ? [mine, choice] : [choice]))
}

function custom(field: Field, value: string): Choice[] {
  if (field.name === PRESET) {
    return named(field, value)
  }

  if (field.kind !== 'number' && field.name !== 'TTHEME_BG_BLUR') {
    return [...field.choices]
  }

  if (field.choices.some((choice) => choice.value === value)) {
    return [...field.choices]
  }

  const n = Number(value) || 0
  const at = field.choices.findIndex((choice) => (Number(choice.value) || 0) > n)
  const mine: Choice = { value, label: shown(field, value) }

  return at === -1 ? [...field.choices, mine] : field.choices.toSpliced(at, 0, mine)
}

export function choicesOf(field: Field, value: string): Choice[] {
  return field.kind === 'multi' ? [...field.choices] : custom(field, value)
}

function choiceRows(view: Shown, inner: number): string[] {
  const { p, field, value, locked, cursor } = view
  const list = choicesOf(field, value)
  const lw = Math.max(0, ...list.map((choice) => cells(choice.label)))
  const multi = field.kind === 'multi'
  const on = multi ? ticks(field, value) : [value]

  return list.map((choice, at) => {
    const picked = on.includes(choice.value)
    const here = multi && at === cursor && !locked
    const mark = multi ? (picked ? TICKED : UNTICKED) : picked ? MARKS.on : MARKS.off
    const shownMark = locked ? p.dim(mark) : picked ? p.accent(mark) : p.dim(mark)
    const label = fit(choice.label, lw)
    const shownLabel = locked ? p.dim(label) : here || picked ? p.bold(label) : label
    const gutter = here ? p.accent(MARKS.focus) : ' '
    const head = `${gutter} ${zone({ kind: 'choice', at } satisfies ChoiceSpot, `${shownMark} ${shownLabel}`, locked ? undefined : LOOKS.flat)}`
    const room = inner - cells(`  ${mark} ${label}  `)
    const note = choice.note && room > 4 ? `  ${picked && !locked ? choice.note : p.dim(choice.note)}` : ''

    return fit(`${head}${note}`, inner, false)
  })
}

function textRows(view: Shown, inner: number): string[] {
  const { p, field, value, typing } = view
  const text = typing ? `${typing.text}█` : editable(field, value) || p.dim(`e.g. ${say.example(field.name)}`)
  const box = framed(p, inner, text, typing !== undefined)
  const below = typing?.error ? wrapText(typing.error, inner).map((line) => p.error(line)) : []

  return [...box, ...below]
}

function extra(view: Shown, inner: number): string[] {
  const { p, locked } = view

  if (locked) {
    return ['', ...wrapText(say.heldLead(), inner).map(p.warn), ...wrapText(say.heldMore(), inner).map(p.dim)]
  }

  return []
}

function standing(view: Shown, inner: number): string[] {
  const { p, field } = view
  const preset = field.name === PRESET
  const was = view.saved !== view.value ? `${preset ? '' : '   '}${say.was(shown(field, view.saved))}` : ''
  const standard = preset ? was : `${say.defaultIs(shown(field, defaultOf(field)))}${was}`
  const name = preset ? say.presetCommand() : field.name

  return cells(standard) + 2 + cells(name) <= inner
    ? [p.dim(spread(standard, name, inner))]
    : [p.dim(standard), p.dim(spread('', name, inner))]
}

export function panel(view: Shown, width: number, most: number, lit: boolean, fill = false): string[] {
  const { p, field } = view
  const inner = Math.max(1, width - 4)
  const frame = (text: string) => (lit ? p.accent(text) : p.dim(text))
  const side = (text: string) => `${frame('│')} ${fit(text, inner)} ${frame('│')}`
  const typed = field.kind === 'text' || (field.kind === 'number' && view.typing !== undefined)
  const middle = [...(typed ? textRows(view, inner) : choiceRows(view, inner)), ...extra(view, inner)]
  const applies = say.when(field.when)
  const scope = view.scope ? wrapText(say.scope(view.scope), inner) : []
  const foot = [...(applies ? wrapText(applies, inner) : []), ...scope, ...standing(view, inner)]
  const room = Math.max(1, most - 3 - foot.length)
  const about = wrapText(field.about, inner)
  const kept = about.length + 1 + middle.length <= room ? about : about.slice(0, Math.max(0, room - middle.length - 1))
  const top = [...kept, ...(kept.length > 0 ? [''] : []), ...middle]
  const body = top.length > room ? [...top.slice(0, room - 1), p.dim(MARKS.cut)] : top
  const padded = fill ? [...body, ...Array.from({ length: Math.max(0, room - body.length) }, () => '')] : body

  return [
    boxTitle(width, ` ${field.label} `, frame, p.bold),
    ...padded.map(side),
    frame(boxEdge(width, 'mid')),
    ...foot.map(side),
    frame(boxEdge(width, 'bottom')),
  ]
}

export function brief(view: Shown, width: number): string {
  const { p, field, value, locked, cursor, typing } = view

  if (typing) {
    return fit(`${p.accent('›')} ${typing.text}█${typing.error ? `  ${p.error(typing.error)}` : ''}`, width, false)
  }

  if (locked) {
    return fit(p.dim(say.heldLead()), width, false)
  }

  if (field.kind === 'multi') {
    const on = ticks(field, value)

    return fit(
      field.choices
        .map((choice, at) => {
          const text = `${on.includes(choice.value) ? TICKED : UNTICKED} ${choice.label}`

          if (at !== cursor) {
            return p.dim(text)
          }

          return p.color ? `${open('under')}${p.bold(text)}${close('under')}` : `${MARKS.focus}${text}`
        })
        .join('  '),
      width,
      false,
    )
  }

  const note = field.choices.find((choice) => choice.value === value)?.note ?? field.about

  return fit(p.dim(note), width, false)
}
