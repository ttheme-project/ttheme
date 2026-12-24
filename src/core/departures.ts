import type { Anchors } from './anchors.ts'
import { deltaE, type Hex, oklch } from './color.ts'
import { slotOf } from './mirror.ts'
import type { Shade } from './theme.ts'

export interface Departure {
  slot: string
  part: string
  measured: Hex
  final: Hex
  delta: number
  shift: number | undefined
  far: boolean
  turned: boolean
}

const FAR = 10
const TURNED = 12
const GREY = 0.012

function hueShift(from: Hex, to: Hex): number | undefined {
  const a = oklch(from)
  const b = oklch(to)

  return a.c < GREY && b.c < GREY ? undefined : ((b.h - a.h + 540) % 360) - 180
}

export function departures(anchors: Anchors['slots'], shade: Shade): Departure[] {
  return anchors.map(([slot, { part, hex }]) => {
    const final = slotOf(shade, slot)
    const delta = deltaE(hex, final)
    const shift = hueShift(hex, final)

    return {
      slot,
      part,
      measured: hex,
      final,
      delta,
      shift,
      far: delta > FAR,
      turned: shift !== undefined && Math.abs(shift) > TURNED,
    }
  })
}
