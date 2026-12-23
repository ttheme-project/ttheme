import { existsSync } from 'node:fs'
import { dirname, isAbsolute, join } from 'node:path'
import { need } from '../core/need.ts'
import { owned } from '../core/theme.ts'
import { editBlock, leftAlone, ownColors, writeFile } from '../messages/terminals.ts'
import { backupPath } from '../store/edits.ts'
import { type DataHome, ttTerminals } from '../store/paths.ts'
import {
  BLOCK,
  BLOCK_BEGIN,
  BLOCK_END,
  fromHome,
  GENERATED,
  MANAGED,
  removeBlock,
  upsertBlock,
} from '../store/wiring.ts'
import { pruneThemes, readText, stripped, tilde } from './common.ts'
import { alacritty as emitter } from './emit/alacritty.ts'
import type { At, Now, Wiring } from './types.ts'

export function alacrittyColors(content: string): boolean {
  const outside = content.replace(BLOCK, '')

  return /^[ \t]*\[colors[\].]/m.test(outside) || /^[ \t]*colors[ \t]*[.=]/m.test(outside)
}

const TOML_GENERAL = /^[ \t]*\[general\][ \t]*(?:#.*)?\r?$/m
const TOML_TABLE = /^[ \t]*\[/m
const TOML_IMPORT = /^[ \t]*import[ \t]*=/m
const TOML_GENERAL_KEY = /^[ \t]*general[ \t]*[.=]/m

function importLine(pointer: string): string {
  return `import = [${JSON.stringify(pointer)}]`
}

export function upsertAlacrittyImport(content: string, pointer: string): string | undefined {
  const outside = content.replace(BLOCK, '')
  const general = TOML_GENERAL.exec(outside)

  if (!general) {
    const first = outside.search(TOML_TABLE)
    const root = first < 0 ? outside : outside.slice(0, first)

    if (TOML_GENERAL_KEY.test(outside) || TOML_IMPORT.test(root)) {
      return undefined
    }

    return upsertBlock(content, `# ${MANAGED}\n[general]\n${importLine(pointer)}`)
  }

  const at = general.index + general[0].length
  const rest = outside.slice(at)
  const next = rest.search(TOML_TABLE)

  if (TOML_IMPORT.test(next < 0 ? rest : rest.slice(0, next))) {
    return undefined
  }

  return `${outside.slice(0, at)}\n${BLOCK_BEGIN}\n# ${MANAGED}\n${importLine(pointer)}\n${BLOCK_END}${rest}`
}

function alacrittyCandidates(at: At): string[] {
  return [
    ...new Set([
      join(at.configHome, 'alacritty', 'alacritty.toml'),
      join(at.configHome, 'alacritty.toml'),
      join(at.home, '.config', 'alacritty', 'alacritty.toml'),
      join(at.home, '.alacritty.toml'),
    ]),
  ]
}

function alacrittyImports(file: string, text: string, home: string): string[] {
  const [, list = ''] = /^[ \t]*import[ \t]*=[ \t]*\[([^\]]*)\]/m.exec(text) ?? []

  return [...list.matchAll(/"([^"]+)"|'([^']+)'/g)].map(([, double, single]) => {
    const path = (double ?? single ?? '').replace(/^~(?=\/)/, home)

    return isAbsolute(path) ? path : join(dirname(file), path)
  })
}

function alacrittyFamily(file: string, home: string, seen: Set<string>): string | undefined {
  if (seen.has(file)) {
    return undefined
  }

  seen.add(file)
  const text = readText(file)

  const found =
    /^\[font\.normal\][^[]*?^\s*family\s*=\s*"([^"]+)"/ms.exec(text) ??
    /^\s*normal\s*=\s*\{[^}]*family\s*=\s*"([^"]+)"/m.exec(text) ??
    /^\s*font\.normal\.family\s*=\s*"([^"]+)"/m.exec(text)

  if (found?.[1]) {
    return found[1]
  }

  for (const imported of alacrittyImports(file, text, home).toReversed()) {
    const family = alacrittyFamily(imported, home, seen)

    if (family) {
      return family
    }
  }

  return undefined
}

export function alacrittyFont(at: At): string | undefined {
  const file = alacrittyCandidates(at).find((each) => existsSync(each))

  return file ? alacrittyFamily(file, at.home, new Set()) : undefined
}

interface AlacrittyConfig {
  file: string
  yaml?: string
  leftover?: string[]
}

function leftover(file: string): boolean {
  const content = readText(file)

  return BLOCK.test(content) && removeBlock(content) === '' && !existsSync(backupPath(file))
}

export function alacrittyConfig(at: At): AlacrittyConfig {
  const candidates = alacrittyCandidates(at)
  const left = candidates.filter(leftover)
  const found = candidates.find((file) => existsSync(file) && !left.includes(file))

  const yaml = found
    ? undefined
    : candidates.map((file) => file.replace(/\.toml$/, '.yml')).find((file) => existsSync(file))

  if (!found && !yaml) {
    return { file: left[0] ?? need(candidates[0], 'an Alacritty config path') }
  }

  return {
    file: found ?? need(candidates[0], 'an Alacritty config path'),
    ...(yaml ? { yaml } : {}),
    ...(left.length > 0 ? { leftover: left } : {}),
  }
}

function alacrittyOwn(dataHome: DataHome): string {
  return join(ttTerminals(dataHome), 'alacritty.toml')
}

function alacrittyOwnText(theme: string | undefined): string {
  return [`# ${GENERATED}`, ...(theme ? ['[general]', importLine(theme)] : []), ''].join('\n')
}

function pointer(at: At): string {
  const own = alacrittyOwn(at.dataHome)

  return fromHome(own, at.home, '~') ?? own
}

function themes(at: At): string {
  return join(at.configHome, 'alacritty', 'themes')
}

function themeOf(now: Now): string | undefined {
  return now.startup ? join(themes(now), `${owned(now.startup)}.${now.mode}.toml`) : undefined
}

export const alacritty: Wiring = {
  id: 'alacritty',
  emitter,
  shelf: { from: 'themes', dir: themes },
  offered: () => true,
  present: (setup) => existsSync(join(setup.configHome, 'alacritty')),
  version: (host) =>
    ['alacritty', ...(host.platform === 'darwin' ? ['/Applications/Alacritty.app/Contents/MacOS/alacritty'] : [])]
      .values()
      .map((command) => /\d+\.\d+\.\d+/.exec(host.run(command, ['--version']) ?? '')?.[0])
      .find((version) => version !== undefined),
  sync(ctx, out) {
    const theme = themeOf(ctx)
    const ahead = theme === undefined || existsSync(theme)

    if (ahead) {
      out.write(alacrittyOwn(ctx.dataHome), alacrittyOwnText(theme))
    }

    out.themes(alacritty)
    pruneThemes(alacritty, ctx, out)

    if (!ahead) {
      out.write(alacrittyOwn(ctx.dataHome), alacrittyOwnText(theme))
    }

    const config = alacrittyConfig(ctx)

    for (const file of config.leftover ?? []) {
      out.remove(file)
    }

    const wired = config.yaml ? undefined : upsertAlacrittyImport(readText(config.file), pointer(ctx))

    if (wired !== undefined) {
      out.wire(config.file, wired)
    }
  },
  plan(now) {
    const config = alacrittyConfig(now)

    return !config.yaml && upsertAlacrittyImport(readText(config.file), pointer(now)) !== undefined
      ? [
          editBlock(tilde(config.file, now.home), 'general.import'),
          writeFile(tilde(alacrittyOwn(now.dataHome), now.home), 'general.import'),
        ]
      : []
  },
  notes(now) {
    const config = alacrittyConfig(now)

    const freed = (config.leftover ?? []).map(
      (file) =>
        `${tilde(file, now.home)} held only ttheme's import and hid ${tilde(config.yaml ?? config.file, now.home)} from Alacritty, so ttheme removed it`,
    )

    if (config.yaml) {
      return [
        ...freed,
        `${tilde(config.yaml, now.home)} is the config Alacritty reads, and ttheme edits TOML only; \`alacritty migrate\` converts it, and ttheme wires the TOML at its next add, remove or default`,
      ]
    }

    const content = readText(config.file)

    return [
      ...freed,
      ...(existsSync(config.file) && upsertAlacrittyImport(content, pointer(now)) === undefined
        ? [
            leftAlone(
              tilde(config.file, now.home),
              'already imports files under [general]',
              `add ${pointer(now)} to that import list yourself`,
            ),
          ]
        : []),
      ...(now.startup && alacrittyColors(content)
        ? [ownColors(tilde(config.file, now.home), 'an imported palette')]
        : []),
    ]
  },
  reload: { how: 'self', what: 'config' },
  unwire: (at) => ({
    edits: alacrittyCandidates(at).flatMap((file) => stripped(file, removeBlock)),
    removals: [],
    touches: [],
  }),
}
