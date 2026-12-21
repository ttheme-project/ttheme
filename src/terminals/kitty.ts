import { existsSync } from 'node:fs'
import { join } from 'node:path'
import type { Mode } from '../core/mode.ts'
import { owned } from '../core/theme.ts'
import { row } from '../messages/row.ts'
import { editBlock, writeFile } from '../messages/terminals.ts'
import { backgroundsDir } from '../pictures/store.ts'
import { appearancePath } from '../store/appearance.ts'
import { type DataHome, ttTerminals } from '../store/paths.ts'
import {
  fromHome,
  GENERATED,
  MANAGED,
  modeSetting,
  removeBlock,
  settingValue,
  upsertBlock,
  userSets,
} from '../store/wiring.ts'
import { blockKeys, pruneThemes, readText, stripped, tilde } from './common.ts'
import { kitty as emitter, kittyWatcher } from './emit/kitty.ts'
import type { At, Now, Wiring } from './types.ts'

export function kittyBlock(terminalsDir: string, home: string): string {
  const own = join(terminalsDir, 'kitty.conf')

  return `# ${MANAGED}\ninclude ${fromHome(own, home, '$HOME') ?? own}`
}

export function kittyOwnText(
  theme: string | undefined,
  watcher: string,
  mode: Mode,
  user = '',
  appearance?: string,
  tabbed = true,
): string {
  return [
    `# ${GENERATED}`,
    `# mode ${mode}`,
    ...(appearance ? [`# appearance ${appearance}`] : []),
    ...(tabbed ? [] : ['# tab off']),
    ...(theme ? [`include ${theme}`] : []),
    `watcher ${watcher}`,
    ...(
      [
        ['window_logo_scale', '100'],
        ['window_logo_alpha', '1'],
      ] as const
    ).flatMap(([key, value]) => (userSets(user, key) ? [] : [`${key} ${value}`])),
    '',
  ].join('\n')
}

function kittyConfig(configHome: string): string {
  return join(configHome, 'kitty', 'kitty.conf')
}

export function kittyFont(configHome: string): string | undefined {
  let family: string | undefined

  for (const line of readText(kittyConfig(configHome)).split('\n')) {
    const [, value] = /^\s*font_family\s+(.+?)\s*$/.exec(line) ?? []
    const named = value && (/family=(?:"([^"]+)"|'([^']+)'|(\S+))/.exec(value) ?? undefined)
    const found = named ? (named[1] ?? named[2] ?? named[3]) : value

    if (found) {
      family = found === 'monospace' || found === 'auto' ? undefined : found
    }
  }

  return family
}

function kittyOwn(dataHome: DataHome): string {
  return join(ttTerminals(dataHome), 'kitty.conf')
}

function kittyWatcherPath(dataHome: DataHome): string {
  return join(ttTerminals(dataHome), 'kitty.py')
}

function themes(at: At): string {
  return join(at.configHome, 'kitty', 'themes')
}

function ownText(now: Now): string {
  const mode = now.mode

  return kittyOwnText(
    now.startup && join(themes(now), `${owned(now.startup)}.${mode}.conf`),
    kittyWatcherPath(now.dataHome),
    mode,
    readText(kittyConfig(now.configHome)),
    modeSetting(now) === 'system' ? appearancePath() : undefined,
    settingValue(now, 'TTHEME_TAB_COLOR') !== 'off',
  )
}

export const kitty: Wiring = {
  id: 'kitty',
  emitter,
  shelf: { from: 'themes', dir: themes },
  offered: () => true,
  present: (setup) => existsSync(join(setup.configHome, 'kitty')),
  sync(ctx, out) {
    out.themes(kitty)
    pruneThemes(kitty, ctx, out)
    out.write(
      kittyWatcherPath(ctx.dataHome),
      kittyWatcher({ themes: themes(ctx), backgrounds: backgroundsDir(ctx.dataHome), own: kittyOwn(ctx.dataHome) }),
    )
    out.write(kittyOwn(ctx.dataHome), ownText(ctx))
    const file = kittyConfig(ctx.configHome)
    out.wire(file, upsertBlock(readText(file), kittyBlock(ttTerminals(ctx.dataHome), ctx.home)))
  },
  plan(now) {
    return [
      editBlock(tilde(kittyConfig(now.configHome), now.home), 'include'),
      writeFile(tilde(kittyOwn(now.dataHome), now.home), blockKeys(ownText(now))),
    ]
  },
  notes(now) {
    const user = readText(kittyConfig(now.configHome))

    return userSets(user, 'window_logo_scale') || userSets(user, 'window_logo_alpha')
      ? ['kitty.conf sets its own window_logo_scale or window_logo_alpha, which pictures are drawn with']
      : []
  },
  reload: { how: 'self', what: 'colors' },
  next: () => [row('New kitty window', 'Pictures follow it')],
  unwire: (at) => ({ edits: stripped(kittyConfig(at.configHome), removeBlock), removals: [], touches: [] }),
}
