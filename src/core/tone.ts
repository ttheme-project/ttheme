import { type Hex, lab, oklch } from './color.ts'
import { inGamut } from './fix.ts'

export interface Look {
  hue: number
  chroma: number
  tone: number
}

const STEPS = 16

export const toneOf = (hex: Hex) => lab(hex).l

export function lookOf(hex: Hex): Look {
  const { c, h } = oklch(hex)

  return { hue: h, chroma: c, tone: toneOf(hex) }
}

export function atTone(tone: number, chroma: number, hue: number): Hex {
  let lo = 0
  let hi = 1

  for (let i = 0; i < STEPS; i++) {
    const mid = (lo + hi) / 2

    if (toneOf(inGamut(mid, chroma, hue)) < tone) lo = mid
    else hi = mid
  }

  return inGamut((lo + hi) / 2, chroma, hue)
}
