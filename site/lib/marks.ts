import { pair, type Shade, shades, type Theme } from '@/lib/themes'
import { marksOf } from '../../src/core/mark.ts'

const MARK_SLOTS = ['--bg', '--mark0', '--mark1', '--mark2']

export function markOf(background: string, foreground: string, cursor: string, selection: string): string[] {
  return [background, ...marksOf(background, foreground, cursor, selection)]
}

function markIn(shade: Shade): string[] {
  return markOf(shade.background, shade.foreground, shade.cursor, shade.selectionBackground)
}

export function markColors(theme: Theme): string[] {
  const { dark, light } = shades(theme)
  const [night, day] = [markIn(dark), markIn(light)]

  return night.map((color, index) => pair(day[index] ?? color, color))
}

export function markStyle(colors: readonly string[]): string {
  return MARK_SLOTS.map((slot, index) => `${slot}:${colors[index] ?? ''}`).join(';')
}
