import { modeOf } from '../../core/mode.ts'
import type { Shade, Theme } from '../../core/theme.ts'
import { inOther, owned } from '../../core/theme.ts'
import type { Emitter, Output } from './types.ts'

export function tecolotTheme(name: string, shade: Shade): string {
  return `${JSON.stringify(
    {
      version: 1,
      theme: {
        name,
        ansi: shade.ansi,
        foreground: shade.foreground,
        background: shade.background,
        cursor: shade.cursor,
        cursorText: shade.background,
        selectionBackground: shade.selectionBackground,
        selectionText: shade.foreground,
      },
    },
    null,
    2,
  )}\n`
}

export const tecolot: Emitter = {
  id: 'tecolot',
  limits: 'reads its themes once, when it starts',

  emit(theme: Theme): Output[] {
    return [theme, ...inOther(theme)].map((shade) => ({
      path: `tecolot/Themes/${owned(theme.name)}.${modeOf(shade)}.json`,
      content: tecolotTheme(`ttheme: ${theme.name} (${modeOf(shade)})`, shade),
    }))
  },
}
