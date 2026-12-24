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
const AREA = { step: 12, share: 0.3 }

function near(hex: Hex, among: readonly Hex[]): Hex | undefined {
  let least = APART
  let nearest: Hex | undefined

  for (const one of among) {
    const gap = deltaE(one, hex)

    if (gap < least) {
      least = gap
      nearest = one
    }
  }

  return nearest
}

function skin(hex: Hex): boolean {
  const { l, c, h } = oklch(hex)

  return l > 0.78 && c > 0.02 && c < 0.1 && h > 25 && h < 85
}

interface Pixels {
  data: Uint8ClampedArray
  width: number
}

interface Bin {
  count: number
  even: number
  red: number
  green: number
  blue: number
}

function alike(data: Uint8ClampedArray, at: number, other: number): boolean {
  if ((data[other + 3] ?? 0) < OPAQUE) return false

  for (let channel = 0; channel < 3; channel++)
    if (Math.abs((data[at + channel] ?? 0) - (data[other + channel] ?? 0)) > AREA.step) return false

  return true
}

function evenAt({ data, width }: Pixels, at: number): boolean {
  const row = width * 4
  const along = at % row

  return (
    ((along > 0 && alike(data, at, at - 4)) || (along < row - 4 && alike(data, at, at + 4))) &&
    ((at >= row && alike(data, at, at - row)) || (at + row < data.length && alike(data, at, at + row)))
  )
}

function binsOf(pixels: Pixels, whole: boolean): Bin[] {
  const { data } = pixels
  const bins = new Map<number, Bin>()

  for (let at = 0; at < data.length; at += 4) {
    const red = data[at] ?? 0
    const green = data[at + 1] ?? 0
    const blue = data[at + 2] ?? 0

    if ((data[at + 3] ?? 0) < OPAQUE || (whole && Math.min(red, green, blue) > WHITE)) continue
    const key = ((red >> 3) << 10) | ((green >> 3) << 5) | (blue >> 3)
    const even = whole && evenAt(pixels, at) ? 1 : 0
    const bin = bins.get(key)

    if (bin) {
      bin.count++
      bin.even += even
      bin.red += red
      bin.green += green
      bin.blue += blue
    } else bins.set(key, { count: 1, even, red, green, blue })
  }

  return [...bins.values()]
}

export function heldBy(pixels: Pixels, blends: readonly Hex[], whole: boolean): Hex[] {
  const groups = blends.map((hex) => ({ ...lab(hex), count: 0, even: 0, most: 0, held: hex }))

  for (const { count, even, red, green, blue } of binsOf(pixels, whole)) {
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
    group.even += even

    if (count > group.most) {
      group.most = count
      group.held = hexOf(color)
    }
  }

  const held = groups.filter(({ count }) => count > 0).toSorted((a, b) => b.count - a.count)
  const areas = held.filter(({ count, even }) => even >= count * AREA.share)

  return (whole && areas.length > 0 ? areas : held).map(({ held }) => held)
}

export function span(at: number, reach: number, side: number) {
  const from = Math.max(0, at - reach)

  return { from, size: Math.min(side, at + reach) - from }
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
  if (seen.length === 0) return picks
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

export function leftOver({ main, others }: Picks): Hex[] {
  return place(main, others).left
}

export function picksView(picks: Picks): PicksView {
  const left = leftOver(picks)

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
