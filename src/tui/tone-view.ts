import { oklch } from '../core/color.ts'
import { missedRules } from '../core/contrast.ts'
import type { PaletteEntry } from '../core/manifest.ts'
import type { Colors } from '../core/seeds.ts'
import { gatedOf, lchText, listOf, misses } from '../core/slots.ts'
import { toneTuned } from '../messages/tui/tone-view.ts'
import { slotColors } from '../store/tone.ts'
import { contrastOf } from './parts.ts'

export const TONE_RULE: readonly [number, string][] = [
  [2, ' ANSI '],
  [12, ' Normal 0–7 '],
  [32, ' Bright 8–15 '],
]

function colorsOfEntry(entry: PaletteEntry): Colors {
  return {
    background: entry.background,
    foreground: entry.foreground,
    cursor: entry.cursor,
    selection: entry.selection,
    ansi: entry.ansi,
  }
}

export function toneLine(base: PaletteEntry, worn: PaletteEntry): string {
  const list = listOf(colorsOfEntry(worn))
  const given = slotColors(base).map((hex) => hex.toLowerCase())
  const bad = misses(list)
  const off = (slot: number) => list[slot]?.toLowerCase() !== given[slot]
  const tuned = list.filter((_, slot) => off(slot)).length
  const gate = contrastOf(missedRules(gatedOf(list)).length)
  const notes = tuned > 0 ? [toneTuned(tuned, gate), gate] : ['', gate]
  const cells = list.map((hex, slot) => `${lchText(oklch(hex))}${off(slot) ? 't' : '-'}${bad.has(slot) ? 'x' : '-'}`)

  return [...notes, ...cells].join('|')
}
