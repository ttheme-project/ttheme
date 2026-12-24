import { type Hex, lab } from './color.ts'
import { ACHROMATIC, apart, hueGap, ROLE_HUES, roleOf } from './contrast.ts'
import { fixGate, type Move, toward } from './fix.ts'
import { type Band, CONTAINER_TONE, SELECTION_TONE, slotOf, SURFACE_TONE, TEXT_TONE, TONES } from './mirror.ts'
import { need } from './need.ts'
import type { Shade } from './theme.ts'
import { atTone, lookOf } from './tone.ts'

export type Mood = 'faithful' | 'soft' | 'vivid'

type Measured = ReadonlyMap<string, Hex>

interface Composed {
  shade: Shade
  moves: Move[]
}

interface Settled extends Composed {
  passes: boolean
}

interface Picked {
  scale: number
  most: number
}

const MOODS: Record<Mood, { picked: Picked; accent: number; tint: number; text: number }> = {
  faithful: { picked: { scale: 1, most: 1 }, accent: 0.135, tint: 0.02, text: 0.026 },
  soft: { picked: { scale: 0.75, most: 0.12 }, accent: 0.095, tint: 0.015, text: 0.02 },
  vivid: { picked: { scale: 1.3, most: 1 }, accent: 0.18, tint: 0.03, text: 0.034 },
}

const LEAN = { share: 0.4, margin: 5 }
const TWIN_GAP = 6
const SELECTION_TINT = 0.065

const ACCENT = { reads: 54, lifted: 58 }

const from = (min: number): Band => ({ min, max: Number.POSITIVE_INFINITY })
const upTo = (max: number): Band => ({ min: Number.NEGATIVE_INFINITY, max })

const NEUTRALS = new Map<string, Band>([
  ['background', upTo(14)],
  ['foreground', from(84)],
  ['selection', CONTAINER_TONE.dark],
  ['ansi0', upTo(14)],
  ['ansi7', from(85)],
  ['ansi8', { min: 43, max: 50 }],
  ['ansi15', from(67.5)],
])

const NUDGES = Array.from({ length: 40 }, (_, i) => (i + 1) / 2)

const RAD = Math.PI / 180
const CENTERS = [...ROLE_HUES.values()].map(({ center }) => center)

function leaned({ center, width }: { center: number; width: number }, lead: number): number {
  const way = toward(center, lead)
  const beside = Math.min(...CENTERS.map((other) => (way * (other - center) + 360) % 360 || 360))
  const room = Math.min(width, beside / 2) - LEAN.margin
  const gap = hueGap(center, lead) * RAD
  const by = Math.atan2(LEAN.share * Math.sin(gap), 1 + LEAN.share * Math.cos(gap)) / RAD

  return (center + way * Math.min(by, room) + 360) % 360
}

const lifted = (tone: number, bright: boolean) => (tone < ACCENT.reads ? ACCENT.lifted + (bright ? TWIN_GAP : 0) : tone)

function drawn(measured: Measured, mood: Mood, keeps: boolean): Shade {
  const main = need(measured.get('cursor'), 'the main color')
  const lead = lookOf(main)
  const { picked, accent, tint, text } = MOODS[mood]

  const worn = (hex: Hex, toned = (tone: number) => tone) => {
    const look = lookOf(hex)
    const tone = toned(look.tone)
    const chroma = Math.min(look.chroma * picked.scale, picked.most)

    return tone === look.tone && chroma === look.chroma ? hex : atTone(tone, chroma, look.hue)
  }

  const neutral = (slot: string, tone: number, most: number) => {
    const own = measured.get(slot)

    if (own === undefined) return atTone(tone, Math.min(lead.chroma, most), lead.hue)
    const { min, max } = need(NEUTRALS.get(slot), 'the lightness a neutral reads at')

    return worn(own, (made) => Math.max(min, Math.min(max, made)))
  }

  const accented = (index: number, tone: number) => {
    const role = roleOf(index)
    const bright = index > 8
    const own = measured.get(`ansi${index}`)

    if (own !== undefined) return worn(own, (made) => (keeps ? lifted(made, bright) : tone))

    const twin = measured.get(`ansi${bright ? role : role + 8}`)

    if (twin !== undefined) {
      const look = lookOf(twin)
      const beside = lifted(look.tone, !bright)
      const to = bright ? Math.max(tone, beside + TWIN_GAP) : Math.max(ACCENT.reads, Math.min(tone, beside - TWIN_GAP))

      return atTone(keeps ? to : tone, look.chroma < ACHROMATIC ? look.chroma : accent, look.hue)
    }

    const band = need(ROLE_HUES.get(role), 'the hue band of a role')

    return atTone(tone, accent, keeps && lead.chroma >= ACHROMATIC ? leaned(band, lead.hue) : band.center)
  }

  return {
    background: neutral('background', SURFACE_TONE.dark, tint),
    foreground: neutral('foreground', TEXT_TONE.dark, text),
    cursor: worn(main),
    selectionBackground: neutral('selection', SELECTION_TONE.dark, SELECTION_TINT),
    ansi: TONES.dark.map((tone, i) =>
      i % 8 === 0 || i % 8 === 7 ? neutral(`ansi${i}`, tone, i === 15 ? text : tint) : accented(i, tone),
    ),
  }
}

const alike = (shade: Shade, a: string, b: string) => apart(lab(slotOf(shade, a)), lab(slotOf(shade, b))) < 1

export function lookalikes(slots: readonly string[], shade: Shade): [string, string][] {
  return slots.flatMap((a, i) =>
    slots.slice(i + 1).flatMap((b): [string, string][] => (alike(shade, a, b) ? [[a, b]] : [])),
  )
}

function settled(name: string, measured: Measured, mood: Mood): Settled {
  const fixed = (keeps: boolean) => fixGate({ name, ...drawn(measured, mood, keeps) })
  const kept = fixed(true)
  const { theme, moves, left } = kept.left.length === 0 ? kept : fixed(false)
  const { name: _, ...shade } = theme

  return { shade, moves, passes: left.length === 0 }
}

export function compose(name: string, measured: Measured, mood: Mood = 'faithful'): Composed {
  const slots = [...measured.keys()]
  let picks = measured
  let made = settled(name, picks, mood)

  for (const pair of lookalikes(slots, made.shade)) {
    const mover = pair.findLast((slot) => slot.startsWith('ansi'))

    if (mover === undefined || !alike(made.shade, ...pair)) continue

    const { chroma, hue } = lookOf(need(picks.get(mover), 'a picked color'))
    const { tone } = lookOf(slotOf(made.shade, mover))

    for (const to of NUDGES.flatMap((by) => [tone + by, tone - by])) {
      const moved = new Map(picks).set(mover, atTone(to, chroma, hue))
      const next = settled(name, moved, mood)

      if (next.passes && slots.every((slot) => slot === mover || !alike(next.shade, mover, slot))) {
        picks = moved
        made = next
        break
      }
    }
  }

  return { shade: made.shade, moves: made.moves }
}
