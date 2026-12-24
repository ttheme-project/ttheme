import { contrast, type Hex, luminance, type Oklch, oklch, rgb } from './color.ts'
import {
  ACCENT_SLOTS,
  ACHROMATIC,
  BRIGHT_GAP,
  brightDrift,
  confusions,
  GATE_RULES,
  hueGap,
  isLight,
  lookalikes,
  offRole,
  type Readable,
  ROLE_HUES,
  roleOf,
  ROLES,
} from './contrast.ts'
import { need } from './need.ts'
import { type Colors, SEEDS } from './seeds.ts'

const colorAt = (colors: Hex[], i: number) => need(colors[i], 'a color of the palette')

export const SLOT_NAMES = [
  'background',
  'foreground',
  'cursor',
  'selection',
  ...Array.from({ length: 16 }, (_, i) => `ansi${i}`),
]

export const FACE = ['cursor', 'selection', 'foreground'] as const

export function listOf(c: Colors): Hex[] {
  return [c.background, c.foreground, c.cursor, c.selection, ...c.ansi]
}

export function slotLabel(slot: number) {
  if (slot < BASE.length) {
    return { name: need(BASE[slot], 'the name of a color'), about: need(SLOT_NAMES[slot], 'the label of a color') }
  }

  const ansi = slot - BASE.length
  const pair = need(PAIRS[ansi % 8], 'the name of an ANSI pair')

  return ansi < 8
    ? { name: pair, about: `ANSI ${ansi}` }
    : { name: `Bright ${pair.toLowerCase()}`, about: `ANSI ${ansi}` }
}

const BASE_ABBR = ['bg', 'fg', 'cursor', 'sel']

export function slotAbbr(slot: number): string {
  if (slot < BASE.length) {
    return need(BASE_ABBR[slot], 'the short name of a color')
  }

  const ansi = slot - BASE.length
  const pair = need(PAIRS[ansi % 8], 'the name of an ANSI pair').toLowerCase()

  return ansi < 8 ? pair : `br ${pair}`
}

export function slotUse(slot: number): string {
  const ansi = slot - BASE.length

  if (ansi >= 9 && ansi <= 15) {
    return `Bold or bright ${need(PAIRS[ansi - 8], 'the name of an ANSI pair').toLowerCase()} text`
  }

  return need(USES[slot], 'the use of a color')
}

export function ruleSlots(list: Hex[], rule: string): number[] {
  const theme = gatedOf(list)
  const { background: bg, foreground: fg, cursor, selection, ansi } = colorsOf(list)
  const under = (slot: number, color: Hex, against: Hex) => (contrast(color, against) < bound(rule) ? [slot] : [])

  if (rule === 'foreground') {
    return contrast(fg, bg) < bound(rule) ? [1, 0] : []
  }

  if (rule === 'cursor') {
    return under(2, cursor, bg)
  }

  if (rule === 'selection') {
    return contrast(fg, selection) < bound(rule) ? [3, 1] : []
  }

  if (rule === 'accents') {
    return ACCENT_SLOTS.flatMap((i) => under(BASE.length + i, colorAt(ansi, i), bg))
  }

  if (rule === 'light-ansi') {
    return [7, 15].flatMap((i) => under(BASE.length + i, colorAt(ansi, i), bg))
  }

  if (rule === 'ansi8-visible') {
    return under(BASE.length + 8, colorAt(ansi, 8), bg)
  }

  if (rule === 'ansi0-dark') {
    return !isLight(theme) && luminance(colorAt(ansi, 0)) > bound(rule) ? [BASE.length] : []
  }

  if (rule === 'ansi0-on-accents') {
    const low = ROLES.flatMap((i) => under(BASE.length + i, colorAt(ansi, i), colorAt(ansi, 0)))

    return low.length > 0 ? [BASE.length, ...low] : []
  }

  if (rule === 'ansi7-on-ansi8') {
    return contrast(colorAt(ansi, 7), colorAt(ansi, 8)) < bound(rule) ? [BASE.length + 7, BASE.length + 8] : []
  }

  if (rule === 'cvd-red-green') {
    return confusions(theme).flatMap(([red, green]) => [BASE.length + red, BASE.length + green])
  }

  if (rule === 'ansi-role') {
    return offRole(theme).map(({ slot }) => BASE.length + slot)
  }

  if (rule === 'bright-follows') {
    return brightDrift(theme)
      .filter(({ gap }) => gap > BRIGHT_GAP)
      .flatMap(({ normal }) => [BASE.length + normal, BASE.length + normal + 8])
  }

  if (rule === 'distinct') {
    return lookalikes(theme).flatMap(([a, b]) => [BASE.length + a, BASE.length + b])
  }

  return []
}

export function misses(list: Hex[]): Set<number> {
  return new Set([...SLOT_NAMES.keys()].filter((slot) => slotChecks(list, slot).some((check) => check.ok === false)))
}

export function slotChecks(list: Hex[], slot: number): Check[] {
  const c = colorsOf(list)
  const theme = gatedOf(list)

  if (slot === 0) {
    const weakest = ACCENT_SLOTS.reduce((a, b) =>
      contrast(colorAt(c.ansi, a), c.background) <= contrast(colorAt(c.ansi, b), c.background) ? a : b,
    )

    return [
      ratioCheck(c.foreground, c.background, 'foreground', 'Foreground on it'),
      ratioCheck(colorAt(c.ansi, weakest), c.background, 'accents', `Weakest, ANSI ${weakest},`),
      ratioCheck(colorAt(c.ansi, 8), c.background, 'ansi8-visible', 'ANSI 8 on it'),
    ]
  }

  if (slot === 1) {
    return [
      ratioCheck(c.foreground, c.background, 'foreground', 'On background'),
      ratioCheck(c.foreground, c.selection, 'selection', 'On the selection'),
    ]
  }

  if (slot === 2) {
    return [ratioCheck(c.cursor, c.background, 'cursor', 'On background')]
  }

  if (slot === 3) {
    return [ratioCheck(c.foreground, c.selection, 'selection', 'Foreground on it')]
  }

  const ansi = slot - BASE.length
  const color = colorAt(c.ansi, ansi)

  if (ansi === 0) {
    const lum = luminance(color)
    const max = bound('ansi0-dark')
    const weakest = weakestUnder(list)
    const under = ratioCheck(color, colorAt(c.ansi, weakest), 'ansi0-on-accents', `On ANSI ${weakest}`)

    if (isLight(theme)) return [under]

    return [{ ok: lum <= max, text: `Luminance ${lum.toFixed(3)}  ≤ ${max}` }, under]
  }

  if (ansi === 7) {
    return [
      ratioCheck(color, c.background, 'light-ansi', 'On background'),
      ratioCheck(color, colorAt(c.ansi, 8), 'ansi7-on-ansi8', 'On ANSI 8'),
    ]
  }

  if (ansi === 15) {
    return [ratioCheck(color, c.background, 'light-ansi', 'On background')]
  }

  if (ansi === 8) {
    return [
      ratioCheck(color, c.background, 'ansi8-visible', 'On background'),
      ratioCheck(colorAt(c.ansi, 7), color, 'ansi7-on-ansi8', 'ANSI 7 on it'),
    ]
  }

  const checks = [ratioCheck(color, c.background, 'accents', 'On background')]

  if (ROLES.includes(ansi)) {
    checks.push(ratioCheck(colorAt(c.ansi, 0), color, 'ansi0-on-accents', 'ANSI 0 on it'))
  }

  const here = oklch(color)
  const role = roleOf(ansi)
  const band = need(ROLE_HUES.get(role), 'the hue band of a role')
  const range = `${band.name} ${band.center}±${band.width}°`

  if (here.c < ACHROMATIC) {
    checks.push({ ok: undefined, text: 'Too grey to have a hue' })
  } else {
    const over = hueGap(here.h, band.center) - band.width
    checks.push(
      over > 0
        ? { ok: false, text: `Hue ${here.h.toFixed(0)}°  ${over.toFixed(0)}° outside ${range}` }
        : { ok: true, text: `Hue ${here.h.toFixed(0)}°  in ${range}` },
    )
  }

  const twin = ansi < 8 ? ansi + 8 : ansi - 8
  const drift = brightDrift(theme).find((d) => d.normal === role)

  if (drift) {
    checks.push({ ok: drift.gap <= BRIGHT_GAP, text: `${drift.gap.toFixed(0)}° from ANSI ${twin}  ≤ ${BRIGHT_GAP}°` })
  }

  const alike = lookalikes(theme).flatMap(([a, b]) => (a === ansi ? [b] : b === ansi ? [a] : []))

  if (alike.length > 0) {
    checks.push({ ok: false, text: `Reads as ANSI ${alike.join(', ')} at text size` })
  }

  const mixed = confusions(theme).flatMap(([red, green]) => (red === ansi ? [green] : green === ansi ? [red] : []))

  if (mixed.length > 0) {
    checks.push({ ok: false, text: `Reads as ANSI ${mixed.join(', ')} to a deuteranope` })
  }

  return checks
}

export function lchIn(list: Hex[], hex: Hex): Oklch {
  const found = oklch(hex)

  if (!grey(hex)) {
    return found
  }

  const tinted = [0, 1, 3, 2].map((slot) => colorAt(list, slot)).find((color) => !grey(color))

  return { ...found, h: tinted ? oklch(tinted).h : SEEDS.hue }
}

export function colorText(format: Format, hex: Hex, at: Oklch): string {
  if (format === 'oklch') {
    return `oklch(${lchText(at, false)})`
  }

  return hex
}

export function lchText(at: Oklch, aligned = true): string {
  const hue = at.h.toFixed(0)

  return `${at.l.toFixed(2)} ${at.c.toFixed(3)} ${aligned ? hue.padStart(3) : hue}`
}

export function bound(rule: string): number {
  const found = GATE_RULES.find((r) => r.rule === rule)

  return found?.min ?? found?.max ?? 0
}

export function grey(hex: Hex): boolean {
  const [r, g, b] = rgb(hex)

  return r === g && g === b
}

function ratioCheck(color: Hex, against: Hex, rule: string, what: string): Check {
  const ratio = contrast(color, against)
  const min = bound(rule)

  return { ok: ratio >= min, text: `${what} ${ratio.toFixed(2)}:1  ≥ ${min}` }
}

const USES = [
  'Behind every cell',
  'Plain text',
  'The cursor block',
  'Selected text',
  'Text on colored bars, dark shades',
  'Errors, deleted lines, failed tests',
  'Success, added lines, prompts',
  'Warnings, commit hashes, skipped tests',
  'Directories, info, keywords',
  'Keywords, branches, pictures in ls',
  'Links, diff hunks, types',
  'Light shades, text in some programs',
  'Comments, muted text, suggestions',
]

export function weakestUnder(list: Hex[]): number {
  const ansi = colorsOf(list).ansi

  return ROLES.reduce((a, b) =>
    contrast(colorAt(ansi, 0), colorAt(ansi, a)) <= contrast(colorAt(ansi, 0), colorAt(ansi, b)) ? a : b,
  )
}

export const BASE = ['Background', 'Foreground', 'Cursor', 'Selection']

export interface Check {
  ok: boolean | undefined
  text: string
}

export function colorsOf(list: Hex[]): Colors {
  const [background, foreground, cursor, selection, ...ansi] = list

  return {
    background: need(background, 'the background color'),
    foreground: need(foreground, 'the foreground color'),
    cursor: need(cursor, 'the cursor color'),
    selection: need(selection, 'the selection color'),
    ansi,
  }
}

export type Format = 'hex' | 'oklch'

export function gatedOf(list: Hex[]): Readable {
  const c = colorsOf(list)

  return {
    name: 'draft',
    background: c.background,
    foreground: c.foreground,
    cursor: c.cursor,
    selectionBackground: c.selection,
    ansi: c.ansi,
  }
}

export const PAIRS = ['Black', 'Red', 'Green', 'Yellow', 'Blue', 'Magenta', 'Cyan', 'White']
