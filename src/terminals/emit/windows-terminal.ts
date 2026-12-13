import { need } from '../../core/need.ts'
import type { Theme } from '../../core/theme.ts'
import { owned } from '../../core/theme.ts'
import type { Emitter, Output } from './types.ts'

const NAMES = ['black', 'red', 'green', 'yellow', 'blue', 'purple', 'cyan', 'white']

function wtScheme(theme: Theme) {
  return {
    name: owned(theme.name),
    background: theme.background,
    foreground: theme.foreground,
    cursorColor: theme.cursor,
    selectionBackground: theme.selectionBackground,
    ...Object.fromEntries(NAMES.map((name, i) => [name, need(theme.ansi[i], 'an ANSI color')])),
    ...Object.fromEntries(
      NAMES.map((name, i) => [
        `bright${name[0]?.toUpperCase()}${name.slice(1)}`,
        need(theme.ansi[i + 8], 'a bright ANSI color'),
      ]),
    ),
  }
}

export function wtFragment(themes: Theme[], profile?: string, startup?: string, tabbed = false): string {
  const tab = tabbed ? themes.find((theme) => theme.name === startup)?.cursor : undefined

  const doc = {
    ...(profile && startup
      ? { profiles: [{ updates: profile, colorScheme: owned(startup), ...(tab ? { tabColor: tab } : {}) }] }
      : {}),
    schemes: themes.map(wtScheme),
  }

  return `${JSON.stringify(doc, null, 2)}\n`
}

export const windowsTerminal: Emitter = {
  id: 'windows-terminal',
  limits: 'a picture belongs to a profile, which a pane cannot change, so none; OSC repaints per pane',

  emit(theme: Theme): Output[] {
    return [
      {
        path: `windows-terminal/schemes/${owned(theme.name)}.json`,
        content: `${JSON.stringify(wtScheme(theme), null, 2)}\n`,
      },
    ]
  },

  emitShared(themes: Theme[]): Output[] {
    return [{ path: 'windows-terminal/ttheme.json', content: wtFragment(themes) }]
  },
}
