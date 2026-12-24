import type { Hex } from './color.ts'
import { passes, roleOf } from './contrast.ts'
import { fixRoles, type Move } from './fix.ts'
import { type Mode, modeOf, otherOf } from './mode.ts'
import { need } from './need.ts'
import type { Shade, Theme } from './theme.ts'
import { atTone, lookOf } from './tone.ts'

type Mirrored = Shade & Pick<Theme, 'name'>

export type Band = { min: number; max: number }

interface Mirroring {
  shade: Shade
  moves: Move[]
}

export const TONES: Record<Mode, readonly number[]> = {
  dark: [14, 62, 78, 76, 62, 72, 70, 86, 50, 74, 88, 88, 70, 84, 80, 94],
  light: [96, 42, 34, 42, 42, 42, 34, 18, 50, 36, 28, 36, 36, 36, 28, 12],
}

export const SURFACE_TONE: Record<Mode, number> = { dark: 8, light: 98 }
export const TEXT_TONE: Record<Mode, number> = { dark: 90, light: 12 }
export const SELECTION_TONE: Record<Mode, number> = { dark: 26, light: 86 }

const CURSOR_TONE: Record<Mode, Band> = {
  dark: { min: 54.25, max: 84 },
  light: { min: 36, max: 47.75 },
}

const CURSOR_SPREAD: Record<Mode, Band> = {
  dark: { min: 43, max: 84 },
  light: { min: 36, max: 56 },
}

export const CONTAINER_TONE: Record<Mode, Band> = {
  dark: { min: 16, max: 30 },
  light: { min: 70, max: 90 },
}

const SURFACE_CHROMA = { middle: 0.017, swing: 0.007, warmest: 60 }
const TEXT_CHROMA = 0.028
const SELECTION_CHROMA = 0.059
const FOREGROUND_CHROMA = 0.059

export const CHROMA_LIFT = 1.3

const OLIVE = { hue: { min: 85, max: 131 }, chroma: 0.038, tone: 65 }

export const OLIVE_EXIT = { yellow: 83, green: 134 }

const LEMON: Band = { min: 110, max: 132 }
export const CREAM: Band = { min: 97, max: 132 }

const NEUTRALS = new Set([0, 7, 8])

const clamp = (v: number, band: Band) => Math.max(band.min, Math.min(band.max, v))

const across = (v: number, from: Band, to: Band) =>
  to.min + ((clamp(v, from) - from.min) * (to.max - to.min)) / (from.max - from.min)

const own = (value: Hex, tone: number, most: number) => {
  const { chroma, hue } = lookOf(value)

  return atTone(tone, Math.min(chroma, most), hue)
}

const creamy = (hue: number) => (hue > CREAM.min && hue < CREAM.max ? across(hue, LEMON, CREAM) : hue)

function tint(hue: number): number {
  const { middle, swing, warmest } = SURFACE_CHROMA

  return middle + swing * Math.cos(((hue - warmest) * Math.PI) / 180)
}

const edge = (hue: number, tone: number) => lookOf(atTone(tone, 1, hue)).chroma

function carried(value: Hex, tone: number): Hex {
  const { chroma, hue, tone: made } = lookOf(value)
  const room = edge(hue, made)
  const share = room > 0 ? Math.min(1, chroma / room) : 0

  return atTone(tone, Math.min(chroma * CHROMA_LIFT, Math.max(chroma, share * edge(hue, tone))), hue)
}

export function olive(value: Hex): boolean {
  const { chroma, hue, tone } = lookOf(value)

  return hue >= OLIVE.hue.min && hue <= OLIVE.hue.max && chroma > OLIVE.chroma && tone < OLIVE.tone
}

function cleared(made: Hex, role: number): Hex {
  if (!olive(made)) return made

  const { chroma, hue, tone } = lookOf(made)
  const gold = role === 3 || (role !== 2 && hue < (OLIVE.hue.min + OLIVE.hue.max) / 2)

  return atTone(tone, chroma, gold ? OLIVE_EXIT.yellow : OLIVE_EXIT.green)
}

const NAMED = new Map<string, Exclude<keyof Shade, 'ansi'>>([
  ['background', 'background'],
  ['foreground', 'foreground'],
  ['cursor', 'cursor'],
  ['selection', 'selectionBackground'],
])

export function slotOf(shade: Shade, slot: string): Hex {
  const named = NAMED.get(slot)

  return named === undefined ? need(shade.ansi[Number(slot.slice(4))], 'an ANSI color') : shade[named]
}

function flip(theme: Mirrored): Shade {
  const from = modeOf(theme)
  const to = otherOf(from)
  const { cursor } = theme
  const lead = lookOf(cursor)
  const pale = creamy(lead.hue)
  const surface = (tone: number) => atTone(tone, Math.min(lead.chroma, tint(pale)), pale)

  return {
    background: surface(SURFACE_TONE[to]),
    foreground: own(theme.foreground, TEXT_TONE[to], FOREGROUND_CHROMA),
    cursor: carried(cursor, clamp(across(lead.tone, CURSOR_SPREAD[from], CURSOR_SPREAD[to]), CURSOR_TONE[to])),
    selectionBackground: own(theme.selectionBackground, SELECTION_TONE[to], SELECTION_CHROMA),
    ansi: theme.ansi.map((value, i) => {
      const tone = need(TONES[to][i], 'the tone of an ANSI color')

      if (NEUTRALS.has(i)) return surface(tone)

      if (i === 15) return own(cursor, tone, TEXT_CHROMA)

      return cleared(carried(value, tone), roleOf(i))
    }),
  }
}

export function withSlot(shade: Shade, slot: string, value: Hex): Shade {
  const named = NAMED.get(slot)

  if (named !== undefined) return { ...shade, [named]: value }

  return { ...shade, ansi: shade.ansi.map((v, i) => (i === Number(slot.slice(4)) ? value : v)) }
}

function fixed(theme: Mirrored, shade: Shade): Mirroring {
  const gated = { ...theme, ...shade }

  if (passes(gated)) return { shade, moves: [] }

  const { theme: turned, moves } = fixRoles(gated)

  return { shade: { ...shade, ansi: turned.ansi }, moves }
}

export function mirrored(theme: Mirrored): Mirroring {
  return fixed(theme, flip(theme))
}

export const mirror = (theme: Mirrored): Shade => mirrored(theme).shade
