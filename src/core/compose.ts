import { type Hex, lab } from './color.ts'
import { ACHROMATIC, apart, hueGap, ROLE_HUES, roleOf } from './contrast.ts'
import { fixGate, type Move, toward } from './fix.ts'
import { CONTAINER_TONE, SELECTION_TONE, slotOf, SURFACE_TONE, TEXT_TONE, TONES } from './mirror.ts'
import { need } from './need.ts'
import type { Shade } from './theme.ts'
import { atTone, lookOf } from './tone.ts'

type Mood = 'faithful' | 'soft' | 'vivid'

type Measured = ReadonlyMap<string, Hex>

interface Composed {
  shade: Shade
  moves: Move[]
}

interface Settled extends Composed {
  passes: boolean
}

const MOODS: Record<Mood, { own: number; accent: number; tint: number; text: number }> = {
  faithful: { own: Number.POSITIVE_INFINITY, accent: 0.135, tint: 0.02, text: 0.026 },
  soft: { own: 0.12, accent: 0.095, tint: 0.015, text: 0.02 },
  vivid: { own: Number.POSITIVE_INFINITY, accent: 0.18, tint: 0.03, text: 0.034 },
}

const LEAN = { share: 0.4, margin: 5 }
const READABLE_TONE = 58
const TWIN_GAP = 6
const OWN_TEXT_TINT = 0.06
const SELECTION_TINT = 0.065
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

function drawn(measured: Measured, mood: Mood, keeps: boolean): Shade {
  const cursor = need(measured.get('cursor'), 'the main color')
  const lead = lookOf(cursor)
  const most = MOODS[mood]

  const neutral = (slot: string, tone: number, tint: number) => {
    const { chroma, hue } = lookOf(measured.get(slot) ?? cursor)

    return atTone(tone, Math.min(chroma, tint), hue)
  }

  const accent = (index: number, tone: number) => {
    const role = roleOf(index)
    const bright = index > 8
    const least = bright ? READABLE_TONE + TWIN_GAP : READABLE_TONE
    const own = measured.get(`ansi${index}`)

    if (own !== undefined) {
      const look = lookOf(own)
      const to = keeps ? Math.max(look.tone, least) : tone
      const chroma = Math.min(look.chroma, most.own)

      return to === look.tone && chroma === look.chroma ? own : atTone(to, chroma, look.hue)
    }

    const twin = measured.get(`ansi${bright ? role : role + 8}`)

    if (twin !== undefined) {
      const look = lookOf(twin)
      const beside = bright ? Math.max(tone, look.tone + TWIN_GAP) : Math.min(tone, look.tone - TWIN_GAP)
      const chroma = look.chroma < ACHROMATIC ? look.chroma : most.accent

      return atTone(keeps ? Math.max(beside, least) : tone, chroma, look.hue)
    }

    const band = need(ROLE_HUES.get(role), 'the hue band of a role')

    return atTone(tone, most.accent, keeps && lead.chroma >= ACHROMATIC ? leaned(band, lead.hue) : band.center)
  }

  const selection = () => {
    const own = measured.get('selection')

    if (own === undefined) return atTone(SELECTION_TONE.dark, Math.min(lead.chroma, SELECTION_TINT), lead.hue)

    const { min, max } = CONTAINER_TONE.dark
    const { chroma, hue, tone } = lookOf(own)
    const to = Math.max(min, Math.min(max, tone))

    return to === tone ? own : atTone(to, chroma, hue)
  }

  return {
    background: neutral('background', SURFACE_TONE.dark, most.tint),
    foreground: neutral('foreground', TEXT_TONE.dark, measured.has('foreground') ? OWN_TEXT_TINT : most.text),
    cursor,
    selectionBackground: selection(),
    ansi: TONES.dark.map((tone, i) =>
      i % 8 === 0 || i % 8 === 7 ? neutral(`ansi${i}`, tone, i === 15 ? most.text : most.tint) : accent(i, tone),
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

    const { chroma, hue, tone } = lookOf(slotOf(made.shade, mover))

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
