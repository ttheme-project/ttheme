import type { PaletteEntry, UpstreamEntry } from './manifest.ts'
import { type Mode, modeOf } from './mode.ts'
import { need } from './need.ts'
import type { Colors } from './seeds.ts'
import { colorsOf, listOf } from './slots.ts'

export interface Sides {
  colors: Colors
  other?: Colors
}

interface Followed {
  colors: Colors
  base: Colors
  taken: number[]
  conflicts: number[]
}

export interface Following {
  sides: Sides
  upstream: UpstreamEntry
  taken: number
  conflicts: { mode: Mode; slots: number[] }[]
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

const MODE_SLOTS = [0, 1]

export function follow(mine: Colors, base: Colors, theirs: Colors): Followed {
  const own = listOf(mine)
  const was = listOf(base)
  const colors = [...own]
  const next = [...was]
  const taken: number[] = []
  const conflicts: number[] = []

  for (const [slot, their] of listOf(theirs).entries()) {
    const before = need(was[slot], 'a color of the base')
    const kept = need(own[slot], 'a color of the copy')

    if (same(their, before)) {
      continue
    }

    if (same(kept, before)) {
      colors[slot] = their
      next[slot] = their
      taken.push(slot)
    } else if (same(kept, their)) {
      next[slot] = their
    } else {
      conflicts.push(slot)
    }
  }

  if (modeOf(colorsOf(colors)) === modeOf(mine) && modeOf(colorsOf(next)) === modeOf(base)) {
    return { colors: colorsOf(colors), base: colorsOf(next), taken, conflicts }
  }

  const their = listOf(theirs)

  for (const slot of MODE_SLOTS) {
    colors[slot] = need(own[slot], 'a color of the copy')
    next[slot] = need(was[slot], 'a color of the base')
  }

  return {
    colors: colorsOf(colors),
    base: colorsOf(next),
    taken: taken.filter((slot) => !MODE_SLOTS.includes(slot)),
    conflicts: [
      ...new Set([
        ...MODE_SLOTS.filter(
          (slot) => !same(need(own[slot], 'a color of the copy'), need(their[slot], 'a color of the parent')),
        ),
        ...conflicts,
      ]),
    ],
  }
}

function inMode(sides: Sides, mode: Mode): Colors | undefined {
  return [sides.colors, sides.other].find((c) => c !== undefined && modeOf(c) === mode)
}

export function following(mine: Sides, upstream: UpstreamEntry, theirs: Sides): Following | undefined {
  if (!upstream.colors) {
    return undefined
  }

  const sides: Sides = { ...mine }
  const bases = [upstream.colors, ...(upstream.other ? [upstream.other] : [])]
  const moved: Colors[] = []
  let taken = 0
  const conflicts: Following['conflicts'] = []

  for (const base of bases) {
    const mode = modeOf(base)
    const own = inMode(mine, mode)
    const their = inMode(theirs, mode)

    if (!own || !their) {
      moved.push(base)
      continue
    }

    const done = follow(own, base, their)
    moved.push(done.base)
    taken += done.taken.length

    if (done.conflicts.length > 0) {
      conflicts.push({ mode, slots: done.conflicts })
    }

    if (own === mine.colors) {
      sides.colors = done.colors
    } else {
      sides.other = done.colors
    }
  }

  const [colors, other] = moved

  return {
    sides,
    upstream: { palette: upstream.palette, ...(colors ? { colors } : {}), ...(other ? { other } : {}) },
    taken,
    conflicts,
  }
}

export function moves(upstream: UpstreamEntry, done: Following): boolean {
  const bases = [upstream.colors, upstream.other]
  const next = [done.upstream.colors, done.upstream.other]

  return bases.some((base, at) => {
    const now = next[at]

    if (base === undefined || now === undefined) return false

    const current = listOf(now)

    return listOf(base).some((c, slot) => !same(c, need(current[slot], 'a color of the parent')))
  })
}

export function sidesOf(
  entry: Pick<PaletteEntry, 'background' | 'foreground' | 'cursor' | 'selection' | 'ansi' | 'other'>,
): Sides {
  return {
    colors: {
      background: entry.background,
      foreground: entry.foreground,
      cursor: entry.cursor,
      selection: entry.selection,
      ansi: entry.ansi,
    },
    ...(entry.other ? { other: entry.other } : {}),
  }
}

export function upstreamFrom(entry: PaletteEntry): UpstreamEntry {
  const { colors, other } = sidesOf(entry)

  return { palette: entry.name, colors, ...(other ? { other } : {}) }
}
