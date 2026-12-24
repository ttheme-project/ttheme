import { deltaE, type Hex, hexOf, lab, labOf, oklch } from '../../src/core/color.ts'
import { compose, type Mood } from '../../src/core/compose.ts'
import { place } from '../../src/core/place.ts'
import { listOf } from '../../src/core/slots.ts'

export interface Picks {
  found: Hex[]
  spot: Hex[]
  main: Hex
  others: Hex[]
  mood: Mood
}

export interface Offer {
  hex: Hex
  main: boolean
  used: boolean
  left: boolean
}

export interface PicksView {
  main: Hex
  offers: Offer[]
  used: number
  left: Hex[]
  mood: Mood
}

const FOUND_MOST = 8
const FIRST_OTHERS = 3
const APART = 10
const OPAQUE = 125
const WHITE = 250

const near = (hex: Hex, among: readonly Hex[]) => among.find((one) => deltaE(one, hex) < APART)

function skin(hex: Hex): boolean {
  const { l, c, h } = oklch(hex)

  return l > 0.78 && c > 0.02 && c < 0.1 && h > 25 && h < 85
}

interface Bin {
  count: number
  red: number
  green: number
  blue: number
}

function binsOf(pixels: Uint8ClampedArray, whites: boolean): Bin[] {
  const bins = new Map<number, Bin>()

  for (let at = 0; at < pixels.length; at += 4) {
    const red = pixels[at] ?? 0
    const green = pixels[at + 1] ?? 0
    const blue = pixels[at + 2] ?? 0

    if ((pixels[at + 3] ?? 0) < OPAQUE || (!whites && Math.min(red, green, blue) > WHITE)) continue
    const key = ((red >> 3) << 10) | ((green >> 3) << 5) | (blue >> 3)
    const bin = bins.get(key)

    if (bin) {
      bin.count++
      bin.red += red
      bin.green += green
      bin.blue += blue
    } else bins.set(key, { count: 1, red, green, blue })
  }

  return [...bins.values()]
}

export function heldBy(pixels: Uint8ClampedArray, blends: readonly Hex[], whites: boolean): Hex[] {
  const groups = blends.map((hex) => ({ ...lab(hex), count: 0, most: 0, held: hex }))

  for (const { count, red, green, blue } of binsOf(pixels, whites)) {
    const color = (Math.round(red / count) << 16) | (Math.round(green / count) << 8) | Math.round(blue / count)

    const { l, a, b } = labOf(color)
    let group = groups[0]
    let least = Number.POSITIVE_INFINITY

    for (const one of groups) {
      const gap = (one.l - l) ** 2 + (one.a - a) ** 2 + (one.b - b) ** 2

      if (gap < least) {
        least = gap
        group = one
      }
    }

    if (!group) continue
    group.count += count

    if (count > group.most) {
      group.most = count
      group.held = hexOf(color)
    }
  }

  return groups.toSorted((a, b) => b.count - a.count).map(({ held }) => held)
}

export function apart(hexes: readonly Hex[], most: number): Hex[] {
  const kept: Hex[] = []

  for (const hex of hexes) if (kept.length < most && near(hex, kept) === undefined) kept.push(hex)

  return kept
}

export function picksFrom(widest: readonly Hex[], mood: Mood = 'faithful'): Picks | null {
  const found = apart(widest, FOUND_MOST)
  const worn = found.filter((hex) => !skin(hex))
  const main = worn[0] ?? found[0]

  if (main === undefined) return null
  const others: Hex[] = []

  for (const hex of worn) {
    if (hex === main || others.length === FIRST_OTHERS) continue

    if (place(main, [...others, hex]).left.length === 0) others.push(hex)
  }

  return { found, spot: [], main, others, mood }
}

export function withMain(picks: Picks, hex: Hex): Picks {
  if (hex === picks.main) return picks

  return { ...picks, main: hex, others: [...picks.others.filter((one) => one !== hex), picks.main] }
}

export function withOther(picks: Picks, hex: Hex, used: boolean): Picks {
  const others = picks.others.filter((one) => one !== hex)

  return { ...picks, others: used && hex !== picks.main ? [...others, hex] : others }
}

export function withSpot(picks: Picks, seen: readonly Hex[]): Picks {
  const used = new Set([picks.main, ...picks.others])
  const held = [...picks.found, ...picks.spot.filter((hex) => used.has(hex))]
  const here = [...new Set(seen.map((hex) => near(hex, held) ?? hex))]
  const [first] = here

  return {
    ...picks,
    spot: [...new Set([...held, ...here])].slice(picks.found.length),
    others: first === undefined || used.has(first) ? picks.others : [...picks.others, first],
  }
}

export function listFrom(name: string, picks: Picks): Hex[] {
  const { shade } = compose(name, place(picks.main, picks.others).measured, picks.mood)

  return listOf({ ...shade, selection: shade.selectionBackground })
}

export function picksView(picks: Picks): PicksView {
  const { left } = place(picks.main, picks.others)

  return {
    main: picks.main,
    offers: [...picks.found, ...picks.spot].map((hex) => ({
      hex,
      main: hex === picks.main,
      used: picks.others.includes(hex),
      left: left.includes(hex),
    })),
    used: picks.others.length,
    left,
    mood: picks.mood,
  }
}
