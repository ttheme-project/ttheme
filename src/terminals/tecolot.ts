import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { row } from '../messages/row.ts'
import { writeFile } from '../messages/terminals.ts'
import { pruneThemes, tilde } from './common.ts'
import { tecolot as emitter, tecolotTheme } from './emit/tecolot.ts'
import type { At, Wiring } from './types.ts'

const NAME = 'ttheme'
const STABLE = 'com.tirania.Tecolot'
const PREVIEW = 'com.tirania.Tecolot.preview'

function support(at: At, id: string): string {
  return join(at.home, 'Library', 'Application Support', id)
}

export function tecolotDir(at: At): string {
  return !existsSync(support(at, STABLE)) && existsSync(support(at, PREVIEW))
    ? support(at, PREVIEW)
    : support(at, STABLE)
}

function themes(at: At): string {
  return join(tecolotDir(at), 'Themes')
}

export function tecolotOwn(at: At): string {
  return join(themes(at), `${NAME}.json`)
}

export const tecolot: Wiring = {
  id: 'tecolot',
  emitter,
  shelf: { from: 'Themes', dir: themes },
  offered: (_, host) => host.platform === 'darwin',
  present: (setup) => existsSync(support(setup, STABLE)) || existsSync(support(setup, PREVIEW)),
  sync(ctx, out) {
    out.themes(tecolot)
    pruneThemes(tecolot, ctx, out)
    const theme = ctx.startup ? ctx.themes.find((t) => t.name === ctx.startup) : undefined

    if (theme) {
      out.write(tecolotOwn(ctx), tecolotTheme(NAME, theme))
    }
  },
  plan: (now) => [writeFile(tilde(tecolotOwn(now), now.home), 'a theme "ttheme" that is the startup palette')],
  notes: () => [],
  reload: { how: 'restart', what: 'themes' },
  next: (now) =>
    now.startup
      ? [row('Tecolot theme', 'Pick "ttheme" for Light and Dark Mode in Settings › Profiles › Appearance')]
      : [],
  unwire: (at) => ({
    edits: [],
    removals: existsSync(tecolotOwn(at)) ? [tecolotOwn(at)] : [],
    touches: [],
  }),
  release(moment) {
    return existsSync(tecolotOwn(moment))
      ? ['Took the theme "ttheme" out of Tecolot: pick another theme in its Settings › Profiles › Appearance']
      : []
  },
}
