import type { Hex, Oklch } from '../../core/color.ts'
import { need } from '../../core/need.ts'
import { sceneAt, sceneParts, SCENES } from '../../core/scenes.ts'
import { type Colors, grow, SEED_FIELDS, type Seeds } from '../../core/seeds.ts'
import { BASE, colorsOf, lchText, PAIRS, slotLabel } from '../../core/slots.ts'
import { cells } from '../../core/text.ts'
import { editorWords as words, noMatch, scopeNote, seedsAbout } from '../../messages/tui/editor-screen.ts'
import { fit, spread, wrapText } from '../ansi.ts'
import { capped } from '../keycaps.ts'
import { boxed, boxEdge, checkOf, moreOf, SEP } from '../parts.ts'
import { FG_RESET, INK_RESET, LOOKS, MARKS, type Paint, RESET } from '../style.ts'
import { spanOf, trackOf } from '../track.ts'
import type { Editing } from './model.ts'
import {
  baseButton,
  channelSamples,
  contrastLine,
  detailChecks,
  type EditorSpot,
  fixHint,
  gateBox,
  gradient,
  heldOf,
  LEFT,
  position,
  roleSgr,
  slotMarks,
  spot,
  used,
  viewLabels,
  VIEWS,
  viewSpan,
} from './paint.ts'
import { moved, type Plotted, relations } from './relations.ts'
import { CHANNELS, type Scope, SCOPES } from './tuning.ts'
import type { Modal } from './types.ts'

const SEED_BAR = 11

function channelLines(p: Paint, e: Editing, at: Oklch, barWidth: number): string[] {
  const held = heldOf(e, at)

  return CHANNELS.map((channel, i) => {
    const here = e.mode === 'tune' && i === e.channel
    const value = at[channel.key]
    const shown = `${value.toFixed(channel.digits)}${channel.wraps ? '°' : ''}`.padStart(6)

    const bar = gradient(
      p,
      channelSamples(at, channel, barWidth),
      e.slides.knob(channel.key, position(value, channel.min, channel.max, barWidth)),
      here,
      channel.key === 'c' && held !== undefined ? position(held, channel.min, channel.max, barWidth) : undefined,
    )

    const label = channel.key.toUpperCase()
    const grip: EditorSpot = { kind: 'channel', channel: i }

    return `${spot(grip, here ? p.bold(`▸${label}`) : p.dim(` ${label}`))} ${spot({ kind: 'bar', channel: i }, bar)} ${spot(grip, here ? p.bold(shown) : p.dim(shown))}`
  })
}

function scopeRows(p: Paint, room: number): Scope[][] {
  const gap = p.color ? 0 : 1
  const rows: Scope[][] = []
  let taken = Number.POSITIVE_INFINITY

  for (const scope of SCOPES) {
    const wide = scope.length + 2

    if (taken + gap + wide > room) {
      rows.push([scope])
      taken = wide
    } else {
      rows.at(-1)?.push(scope)
      taken += gap + wide
    }
  }

  return rows
}

function scopeLines(p: Paint, e: Editing, width: number): string[] {
  if (e.mode !== 'tune' || e.slot() < BASE.length) {
    return []
  }

  const at = SCOPES.indexOf(e.scope)
  const thumb = e.slides.thumb('scope', spanOf(SCOPES, at))
  const beside = scopeRows(p, width - cells(words.scope) - 2)
  const rows = beside.length === 1 ? beside : scopeRows(p, width)
  let first = 0
  let left = 0

  const tracks = rows.map((row) => {
    const track = trackOf(p, row, at - first, {
      thumb: { x: thumb.x - left, w: thumb.w },
      zone: (i, text) => spot({ kind: 'scope', scope: row[i] ?? e.scope }, text),
    })

    first += row.length
    left += row.reduce((sum, scope) => sum + scope.length + 2, 0)

    return track
  })

  const label = p.dim(words.scope)
  const note = p.dim(scopeNote(e.scoped().length))

  return beside.length === 1 ? [`${label}  ${tracks.join('')}`, note] : [label, ...tracks, note]
}

const SEED_SHOWS: Record<keyof Seeds, (c: Colors) => Hex> = {
  background: (c) => c.background,
  foreground: (c) => c.foreground,
  hue: (c) => c.cursor,
  tint: (c) => c.background,
  lightness: (c) => need(c.ansi[4], 'an ANSI color'),
  chroma: (c) => need(c.ansi[1], 'an ANSI color'),
  brights: (c) => need(c.ansi[12], 'an ANSI color'),
}

function lchLine(p: Paint, at: Oklch): string {
  return `${p.dim('oklch')} ${p.bold(lchText(at, false))}`
}

export function slotPane(p: Paint, e: Editing, height: number, wide = LEFT): string[] {
  const bad = e.misses()
  const c = colorsOf(e.list)
  const focus = e.slot()

  const cell = (slot: number) => {
    const hex = e.hexAt(slot)
    const focused = slot === focus
    const glyph = p.color ? MARKS.swatch : ' '
    const restore = focused ? p.fg(c.foreground) : FG_RESET
    const mark = slotMarks(e, p, slot, bad, restore)
    const sw = p.color ? `${p.fg(hex)}${glyph}${restore} ` : `${glyph} `
    const text = `${sw}${lchText(e.lchAt(slot))}${mark}`

    if (!focused) {
      return spot({ kind: 'slot', slot }, ` ${text}`, LOOKS.bold)
    }

    return spot(
      { kind: 'slot', slot },
      p.color ? `${p.bg(c.selection)}${p.fg(c.foreground)} ${text}${INK_RESET}` : `›${text}`,
    )
  }

  const gutter = (here: boolean) =>
    here ? (p.color ? `${p.fg(c.cursor)}${MARKS.gutter}${FG_RESET} ` : `${MARKS.gutter} `) : '  '

  const lines = [
    p.dim(boxEdge(wide, 'top', [[2, ` ${words.base} `]])),
    ...BASE.map((name, row) => {
      const here = row === e.row
      const label = name.padEnd(10)

      return boxed(
        p,
        `${spot({ kind: 'slot', slot: row }, `${gutter(here)}${here ? p.bold(label) : label}`, LOOKS.row)}${cell(row)}`,
        wide,
      )
    }),
    p.dim(
      boxEdge(wide, 'mid', [
        [2, ` ${words.ansi} `],
        [13, ` ${words.normal} `],
        [32, ` ${words.bright} `],
      ]),
    ),
    ...PAIRS.map((name, k) => {
      const row = BASE.length + k
      const here = row === e.row
      const label = name.padEnd(10)

      const named = spot(
        { kind: 'slot', slot: row + (e.col === 1 ? 8 : 0) },
        `${gutter(here)}${here ? p.bold(label) : label}`,
        LOOKS.row,
      )

      return boxed(p, `${named}${cell(row)}${cell(row + 8)}`, wide)
    }),
    p.dim(boxEdge(wide, 'bottom')),
  ]

  const gate = gateBox(p, e, height - lines.length, wide)

  return [...lines, ...Array.from({ length: Math.max(0, height - lines.length - gate.length) }, () => ''), ...gate]
}

export function seedPane(p: Paint, e: Editing, height: number): string[] {
  const c = colorsOf(e.list)

  const lines = [
    `  ${p.dim(words.seeds)}`,
    ...SEED_FIELDS.map((field, i) => {
      const here = i === e.field
      const value = e.seeds[field.key]

      const samples = Array.from({ length: SEED_BAR }, (_, k) => {
        const v = field.min + ((field.max - field.min) * k) / (SEED_BAR - 1)

        return SEED_SHOWS[field.key](grow({ ...e.seeds, [field.key]: v }))
      })

      const bar = gradient(p, samples, position(value, field.min, field.max, SEED_BAR), here)
      const shown = `${value.toFixed(field.digits)}${field.wraps ? '°' : ''}`.padStart(6)
      const hex = SEED_SHOWS[field.key](c)
      const gutter = here ? (p.color ? `${p.fg(c.cursor)}${MARKS.gutter}${FG_RESET} ` : `${MARKS.gutter} `) : '  '
      const label = field.label.padEnd(17)
      const grip: EditorSpot = { kind: 'field', field: i }

      return `${spot(grip, `${gutter}${here ? p.bold(label) : label}`)}${spot({ kind: 'seed', field: i }, bar)}${spot(grip, ` ${shown}  ${p.color ? `${p.fg(hex)}${MARKS.swatch}${FG_RESET} ` : ''}${p.dim(hex)}`)}`
    }),
    '',
    ...seedsAbout()
      .flatMap((line) => wrapText(capped(line), LEFT - 4))
      .map((line) => `  ${p.dim(line)}`),
    '',
  ]

  return [...lines, ...gateBox(p, e, height - lines.length, LEFT - 1)]
}

function sample(p: Paint, c: Colors, width: number, room: number, scene: number, slot: number): string[] {
  const at = SCENES.indexOf(sceneAt(scene))

  const tabs = trackOf(
    p,
    SCENES.map((one) => one.name),
    at,
    { zone: (i, text) => spot({ kind: 'scene', scene: i }, text) },
  )

  const base = `${p.bg(c.background)}${p.fg(c.foreground)}`

  return [
    fit(tabs, width),
    ...sceneAt(scene)
      .lines.values()
      .map((text) => sceneParts(text, width - 2))
      .filter((parts) => parts !== undefined)
      .take(Math.max(0, room - 1))
      .map((parts) => {
        const line = p.color
          ? parts.map(([t, role]) => `${roleSgr(p, c, role, used(slot, role))}${t}${RESET}${base}`).join('')
          : parts.map(([t]) => t).join('')

        return `${base} ${fit(line, width - 2)} ${p.color ? RESET : ''}`
      }),
  ]
}

function viewTabs(p: Paint, e: Editing, width: number): string {
  const at = VIEWS.indexOf(e.view)

  const tabs = trackOf(p, viewLabels(), at, {
    thumb: e.slides.thumb('view', viewSpan(e.view)),
    zone: (i, text) => spot({ kind: 'view', view: VIEWS[i] ?? e.view }, text),
  })

  return spread(tabs, '', width)
}

export function detailPane(p: Paint, e: Editing, width: number, height: number, ink: Hex | undefined): Plotted {
  const slot = e.slot()
  const hex = e.hexAt(slot)
  const at = e.lchAt(slot)
  const base = e.originalAt(slot)
  const { name, about } = slotLabel(slot)
  const barWidth = Math.max(8, Math.min(64, width - 12))

  if (e.view === 'relations' && e.mode !== 'tune') {
    const plotted = relations(p, e, width, height - 2, true, ink)

    return { lines: [viewTabs(p, e, width), '', ...plotted.lines], charts: moved(plotted.charts, 2, 0) }
  }

  const right = slot >= BASE.length ? p.dim(words.usesBelow) : ''
  const lines = [spread(`${p.bold(name)}  ${p.dim(about)}`, e.view === 'relations' ? '' : right, width), '']
  const block = p.color ? `${p.fg(hex)}${'█'.repeat(8)}${FG_RESET}  ` : ''
  const typed = e.modal?.kind === 'type' ? `${p.bold(`${e.modal.text}▏`)}` : undefined
  lines.push(`${block}${typed ?? lchLine(p, at)}`, `${block}${p.dim(hex)}`)

  if (e.view !== 'relations') {
    const room = width - cells(block)
    const value = `${lchText(e.lchOf(base), false)}${SEP}${base}`
    lines.push(`${block}${e.changed(slot) ? baseButton(p, e, room, value) : p.dim(e.based())}`)
  }

  lines.push('', ...channelLines(p, e, at, barWidth), contrastLine(p, e, barWidth), ...scopeLines(p, e, width))

  if (e.view === 'relations') {
    lines.push('')
    const plotted = relations(p, e, width, height - lines.length, false, ink)
    const charts = moved(plotted.charts, lines.length, 0)
    lines.push(...plotted.lines)

    return { lines, charts }
  }

  lines.push(
    '',
    ...detailChecks(e, slot, at).flatMap((check) =>
      wrapText(check.text, width - 2).map(
        (line, i) => `${i === 0 ? checkOf(p, check.ok) : ' '} ${check.ok === false ? line : p.dim(line)}`,
      ),
    ),
  )
  const hint = fixHint(e, slot)

  if (hint) {
    lines.push(...wrapText(hint, width - 2).map((line) => p.dim(`  ${line}`)))
  }

  const room = height - lines.length - 1

  if (room >= 3) {
    lines.push('', ...sample(p, colorsOf(e.shown()), width, room, e.scene, slot))
  }

  return { lines, charts: [] }
}

export function seedSide(p: Paint, e: Editing, width: number, height: number): string[] {
  return [
    spread(`${p.bold(words.sample)}  ${p.dim(words.sampleOf)}`, '', width),
    '',
    ...sample(p, colorsOf(e.list), width, height - 2, e.scene, -1),
  ]
}

export function openPane(
  p: Paint,
  e: Editing,
  { filter: typed, pick }: Modal & { kind: 'open' },
  width: number,
  height: number,
): string[] {
  const choices = e.choices()
  const all = e.options.palettes?.length ?? 0
  const filter = typed ? `${p.bold(typed)}▏` : p.dim(words.filter)
  const room = height - 2
  const span = choices.length <= room ? room : room - 1
  const top = Math.max(0, Math.min(pick - Math.floor(span / 2), choices.length - span))
  const below = Math.max(0, choices.length - top - span)
  const nameWidth = Math.min(40, Math.max(12, ...choices.map((c) => cells(c.name))))

  return [
    spread(`  ${p.bold(words.takeFrom)}  ${filter}`, p.dim(`${choices.length}/${all}`), width),
    top > 0 ? `  ${p.dim(moreOf(-1, top))}` : '',
    ...choices.slice(top, top + span).map((choice, k) => {
      const here = top + k === pick
      const c = choice.colors

      const swatches = p.color
        ? `${p.bg(c.background)} ${c.ansi.map((hex) => `${p.fg(hex)}${MARKS.swatch}`).join('')} ${p.fg(c.foreground)}Aa ${INK_RESET}`
        : ''

      const gutter = here ? '▌ ' : '  '
      const label = choice.name.padEnd(nameWidth)

      return spot({ kind: 'choice', index: top + k }, `${gutter}${here ? p.bold(label) : label}  ${swatches}`)
    }),
    ...(below > 0 ? [`  ${p.dim(moreOf(1, below))}`] : []),
    ...(choices.length === 0 ? [`  ${p.dim(noMatch(typed))}`] : []),
  ]
}
