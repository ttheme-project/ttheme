import { type Mode, modeOf } from '../../core/mode.ts'
import type { Shade, Theme } from '../../core/theme.ts'
import { inOther, owned } from '../../core/theme.ts'
import { banner, type Emitter, type Output } from './types.ts'

export const FOOT_SECTIONS: Record<Mode, string> = { dark: 'colors-dark', light: 'colors-light' }

const bare = (hex: string): string => hex.replace(/^#/, '').toLowerCase()

export function footColors(shade: Shade): string[] {
  return [
    `foreground=${bare(shade.foreground)}`,
    `background=${bare(shade.background)}`,
    `cursor=${bare(shade.background)} ${bare(shade.cursor)}`,
    `selection-background=${bare(shade.selectionBackground)}`,
    ...shade.ansi.slice(0, 8).map((color, i) => `regular${i}=${bare(color)}`),
    ...shade.ansi.slice(8, 16).map((color, i) => `bright${i}=${bare(color)}`),
  ]
}

export function footSection(mode: Mode, shade: Shade): string[] {
  return [`[${FOOT_SECTIONS[mode]}]`, ...footColors(shade), '']
}

export function footShades(theme: Theme): Partial<Record<Mode, Shade>> {
  const shades = [theme, ...inOther(theme)]

  return Object.fromEntries(shades.map((shade) => [modeOf(shade), shade]))
}

export const foot: Emitter = {
  id: 'foot',
  limits:
    'foot 1.26 or later; a running foot server reads its config once, so a new default reaches its windows through the shell (OSC)',

  emit(theme: Theme): Output[] {
    const shades = footShades(theme)

    const sections = (['dark', 'light'] as const).flatMap((mode) => {
      const shade = shades[mode]

      return shade ? footSection(mode, shade) : []
    })

    return [{ path: `foot/themes/${owned(theme.name)}.ini`, content: [...banner(theme), '', ...sections].join('\n') }]
  },
}
