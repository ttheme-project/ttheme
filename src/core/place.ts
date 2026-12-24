import type { Hex } from './color.ts'
import { hueGap, ROLE_HUES } from './contrast.ts'
import { lookOf } from './tone.ts'

interface Placed {
  measured: Map<string, Hex>
  left: Hex[]
}

const DARK_TONE = 45
const TEXT_TONE = 75
const PALE_TONE = 78
const GREY_CHROMA = 0.038
const BESIDE = 15

function rolesOf(hue: number): number[] {
  return [...ROLE_HUES]
    .flatMap(([role, { center, width }]) => {
      const gap = hueGap(center, hue)

      return gap - width > BESIDE ? [] : [{ role, past: Math.max(0, gap - width), off: gap / width }]
    })
    .sort((a, b) => a.past - b.past || a.off - b.off)
    .map(({ role }) => role)
}

function slotsFor(hex: Hex): string[] {
  const { hue, chroma, tone } = lookOf(hex)

  if (tone < DARK_TONE) return ['selection']

  if (chroma < GREY_CHROMA) return tone > TEXT_TONE ? ['foreground'] : []

  return rolesOf(hue).flatMap((role) =>
    tone > PALE_TONE ? [`ansi${role + 8}`, `ansi${role}`] : [`ansi${role}`, `ansi${role + 8}`],
  )
}

export function place(main: Hex, others: readonly Hex[]): Placed {
  const placed: Placed = { measured: new Map([['cursor', main]]), left: [] }

  for (const hex of others) {
    const slot = slotsFor(hex).find((one) => !placed.measured.has(one))

    if (slot === undefined) placed.left.push(hex)
    else placed.measured.set(slot, hex)
  }

  return placed
}
