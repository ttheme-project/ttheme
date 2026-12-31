import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import type { Mode, Setting } from '../core/mode.ts'
import { owned } from '../core/theme.ts'
import { editBlock, ownColors, writeFile } from '../messages/terminals.ts'
import type { Cell, Padding } from '../pictures/stage.ts'
import { type DataHome, ttData, ttTerminals } from '../store/paths.ts'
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
import { ghostty as emitter } from './emit/ghostty.ts'
import { bashLayer, bashNamed, hasZsh } from './shells.ts'
import type { At, Moment, Now, Wiring } from './types.ts'

const COLOR_KEYS = [
  'background',
  'foreground',
  'palette',
  'cursor-color',
  'cursor-text',
  'selection-background',
  'selection-foreground',
]

function ghosttyConfig(configHome: string): string {
  return join(configHome, 'ghostty', 'config')
}

function ghosttyOwn(dataHome: DataHome): string {
  return join(ttTerminals(dataHome), 'ghostty.conf')
}

function ghosttyFiles(at: At, platform: NodeJS.Platform = process.platform): string[] {
  const support = join(at.home, 'Library', 'Application Support', 'com.mitchellh.ghostty')

  return [
    ghosttyConfig(at.configHome),
    join(at.configHome, 'ghostty', 'config.ghostty'),
    ...(platform === 'darwin' ? [join(support, 'config'), join(support, 'config.ghostty')] : []),
  ]
}

function configText(path: string): string | undefined {
  try {
    return statSync(path).isFile() ? readFileSync(path, 'utf8') : undefined
  } catch {
    return undefined
  }
}

function unquoted(value: string): string {
  return value.length >= 2 && value.startsWith('"') && value.endsWith('"') ? value.slice(1, -1) : value
}

function included(raw: string, file: string, home: string): string | undefined {
  const path = unquoted(unquoted(raw.trim()).replace(/^\?/, ''))

  if (path === '') {
    return undefined
  }

  return resolve(dirname(file), path.startsWith('~/') ? join(home, path.slice(2)) : path)
}

const BALANCES = new Map<string, 0 | 1 | 2>([
  ['0', 0],
  ['f', 0],
  ['F', 0],
  ['false', 0],
  ['1', 1],
  ['t', 1],
  ['T', 1],
  ['true', 1],
  ['equal', 2],
])

function ghosttyLines(at: At, platform: NodeJS.Platform): string[] {
  const files = ghosttyFiles(at, platform)
  const seen = new Set<string>()
  const lines: string[] = []

  for (let i = 0; i < files.length; i++) {
    const file = files[i] ?? ''

    if (seen.has(file)) {
      continue
    }

    seen.add(file)

    for (const line of configText(file)?.split('\n') ?? []) {
      lines.push(line)
      const eq = line.indexOf('=')

      if (eq >= 0 && line.startsWith('config-file')) {
        const next = included(line.slice(eq + 1), file, at.home)

        if (next !== undefined) {
          files.push(next)
        }
      }
    }
  }

  return lines
}

export function ghosttyFont(at: At, platform: NodeJS.Platform = process.platform): string | undefined {
  let families: string[] = []

  for (const line of ghosttyLines(at, platform)) {
    const eq = line.indexOf('=')

    if (eq >= 0 && line.slice(0, eq).trim() === 'font-family') {
      const family = unquoted(line.slice(eq + 1).trim())
      families = family === '' ? [] : [...families, family]
    }
  }

  return families[0]
}

export function ghosttyPadding(at: At, cell: Cell, platform: NodeJS.Platform = process.platform): Padding {
  const pad = { left: 2, right: 2, top: 2, bottom: 2 }
  let balance: 0 | 1 | 2 = 0
  let fontSize = 0

  for (const line of ghosttyLines(at, platform)) {
    const eq = line.indexOf('=')

    if (eq < 0) {
      continue
    }

    const value = line.slice(eq + 1).replaceAll(' ', '')
    const pair = /^(\d+)(?:,(\d+))?$/.exec(value)

    if (line.startsWith('window-padding-x') && pair) {
      pad.left = Number(pair[1])
      pad.right = Number(pair[2] ?? pair[1])
    } else if (line.startsWith('window-padding-y') && pair) {
      pad.top = Number(pair[1])
      pad.bottom = Number(pair[2] ?? pair[1])
    } else if (line.startsWith('window-padding-balance')) {
      balance = BALANCES.get(value) ?? balance
    } else if (line.startsWith('font-size') && /^\d+(?:\.\d+)?$/.test(value)) {
      fontSize = Math.trunc(Number(value))
    }
  }

  const scale = fontSize && cell.h * 10 < fontSize * 20 ? 1 : 2

  return {
    left: pad.left * scale,
    right: pad.right * scale,
    top: pad.top * scale,
    bottom: pad.bottom * scale,
    balance,
  }
}

function setBy(at: At, key: string): string | undefined {
  return ghosttyFiles(at).find((file) => userSets(readText(file), key))
}

export function ghosttyBlock(terminalsDir: string, home: string): string {
  const own = join(terminalsDir, 'ghostty.conf')

  return `# ${MANAGED}\nconfig-file = ?${fromHome(own, home, '~') ?? own}`
}

export function ghosttyTheme(palette: string, setting: Setting): string {
  const named = (mode: Mode) => `${owned(palette)}.${mode}`

  return setting === 'system' ? `light:${named('light')},dark:${named('dark')}` : named(setting)
}

export function ghosttyOwnText(
  tthemeDir: string,
  theme: string | undefined,
  launch: boolean,
  integrate: boolean,
  shell: 'zsh' | 'bash' = 'zsh',
): string {
  return [
    `# ${GENERATED}`,
    ...(launch
      ? [`command = ${tthemeDir}/launch-tab.${shell}`, ...(integrate ? [`shell-integration = ${shell}`] : [])]
      : []),
    ...(theme ? [`theme = ${theme}`] : []),
    'config-file = ?../backgrounds/shown.conf',
    '',
  ].join('\n')
}

function rotates(now: Now): boolean {
  return settingValue(now, 'TTHEME_TAB_PALETTE') !== 'off'
}

function tabShell({ host }: Moment): 'zsh' | 'bash' {
  return bashLayer(host) && (bashNamed(host) || !hasZsh(host)) ? 'bash' : 'zsh'
}

function ownText(moment: Moment): string {
  const launch = rotates(moment) && setBy(moment, 'command') === undefined
  const shell = launch ? tabShell(moment) : undefined

  return ghosttyOwnText(
    ttData(moment.dataHome),
    moment.startup && ghosttyTheme(moment.startup, modeSetting(moment)),
    launch,
    setBy(moment, 'shell-integration') === undefined && (shell !== 'bash' || bashNamed(moment.host)),
    shell,
  )
}

export const ghostty: Wiring = {
  id: 'ghostty',
  emitter,
  shelf: { from: 'themes', dir: (at) => join(at.configHome, 'ghostty', 'themes') },
  offered: () => true,
  present: (setup) => existsSync(join(setup.configHome, 'ghostty')),
  sync(ctx, out) {
    out.themes(ghostty)
    pruneThemes(ghostty, ctx, out)

    out.write(ghosttyOwn(ctx.dataHome), ownText(ctx))
    const file = ghosttyConfig(ctx.configHome)
    out.wire(file, upsertBlock(readText(file), ghosttyBlock(ttTerminals(ctx.dataHome), ctx.home)))
  },
  plan(now) {
    return [
      editBlock(tilde(ghosttyConfig(now.configHome), now.home), 'config-file'),
      writeFile(tilde(ghosttyOwn(now.dataHome), now.home), blockKeys(ownText(now))),
    ]
  },
  notes(now) {
    const command = setBy(now, 'command')
    const colors = now.startup ? COLOR_KEYS.map((key) => setBy(now, key)).find(Boolean) : undefined

    return [
      ...(command && rotates(now)
        ? [
            `${tilde(command, now.home)} sets its own command, which ttheme leaves, so a new tab takes its palette once ${tabShell(now)} starts`,
          ]
        : []),
      ...(colors ? [ownColors(tilde(colors, now.home), 'a theme')] : []),
    ]
  },
  reload: 'config',
  unwire: (at) => ({ edits: stripped(ghosttyConfig(at.configHome), removeBlock), removals: [], touches: [] }),
}
