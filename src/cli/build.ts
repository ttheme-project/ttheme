import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, relative } from 'node:path'
import { aboutOf, type Commons, parseCommons } from '../core/commons.ts'
import { mirror } from '../core/mirror.ts'
import { readSet, setNameOf, SETS_DIR } from '../core/sets.ts'
import { WIRED } from '../core/terminals.ts'
import {
  fail,
  MARKETPLACE_FILE,
  marketplaceId,
  nameIn,
  OFFICIAL,
  OFFICIAL_SOURCE,
  type Shade,
  type Theme,
  themeOf,
} from '../core/theme.ts'
import {
  built,
  builtinName,
  characterSlug,
  emitted,
  filesLabel,
  needsBun,
  noFilesLabel,
  notMirrored,
  officialMissing,
  onlyTomlFiles,
  palettesLabel,
  setOfWork,
  slugHeldTwice,
} from '../messages/build.ts'
import { ROOT } from '../root.ts'
import { readMarketplaceInfo } from '../store/sources.ts'
import type { Emitter } from '../terminals/emit/types.ts'
import { WIRINGS } from '../terminals/index.ts'
import { bundleJson, bundleOf } from './emit-manifest.ts'
import { shellTables } from './emit-shell.ts'
import { fetchArchive } from './refresh.ts'

export const OFFICIAL_FIXTURE = join(ROOT, 'tests', 'fixture', 'official')
export const AUTHORITY_PATH = join(ROOT, 'node_modules', '@kecan0406', 'aninames', 'lib', 'authority.json')
const DIST = join(ROOT, 'dist')
const FETCH_TIMEOUT = 60_000

const TERMINAL_EMITTERS: Emitter[] = WIRED.map((id) => WIRINGS[id].emitter)

function sameShade(a: Shade, b: Shade): boolean {
  const own = ({ background, foreground, cursor, selectionBackground, ansi }: Shade) =>
    JSON.stringify([background, foreground, cursor, selectionBackground, ansi])

  return own(a) === own(b)
}

function tomlFiles(dir: string, at: string): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .filter((item) => !item.name.startsWith('.'))
    .map((item) => {
      if (item.isDirectory() || !item.name.endsWith('.toml')) {
        fail(`${at}/${item.name}`, onlyTomlFiles(at))
      }

      return item.name
    })
    .sort()
}

export function loadCommons(path = AUTHORITY_PATH): Commons {
  return parseCommons(readFileSync(path, 'utf8'))
}

export function loadBuiltin(dir: string, commons: Commons): Theme[] {
  if (
    marketplaceId(readMarketplaceInfo(readFileSync(join(dir, MARKETPLACE_FILE), 'utf8'), MARKETPLACE_FILE)) !== OFFICIAL
  ) {
    fail(MARKETPLACE_FILE, builtinName(OFFICIAL))
  }

  const seen = new Map<string, string>()

  const themes = tomlFiles(join(dir, SETS_DIR), SETS_DIR).flatMap((file) => {
    const at = `${SETS_DIR}/${file}`

    return readSet(at, readFileSync(join(dir, SETS_DIR, file), 'utf8')).map(({ slug, doc }) => {
      const name = nameIn(OFFICIAL, slug, doc)
      const first = seen.get(name)

      if (first !== undefined) {
        fail(at, slugHeldTwice(name, first))
      }

      seen.set(name, at)
      const theme = themeOf(`${at}: ${slug}`, doc, { name, builtin: true })

      const about = aboutOf(commons.works, theme.subject)

      if (about?.character && about.character.id !== slug) {
        fail(`${at}: ${slug}`, characterSlug(about.character.id))
      }

      if (theme.other && !sameShade(theme.other, mirror(theme))) {
        fail(`${at}: ${slug}`, notMirrored(relative(ROOT, join(dir, SETS_DIR, file))))
      }

      if (basename(file, '.toml') !== setNameOf(theme.subject)) {
        fail(`${at}: ${slug}`, setOfWork(SETS_DIR, setNameOf(theme.subject)))
      }

      return theme
    })
  })

  return themes
}

export async function fetchedOfficial(commons: Commons): Promise<Theme[]> {
  const archive = await fetchArchive(OFFICIAL_SOURCE, FETCH_TIMEOUT)

  if (!archive) {
    throw new Error(officialMissing(OFFICIAL_SOURCE))
  }

  const dir = mkdtempSync(join(tmpdir(), 'ttheme-official-'))

  try {
    for (const [path, text] of Object.entries(archive.files)) {
      mkdirSync(dirname(join(dir, path)), { recursive: true })
      writeFileSync(join(dir, path), text)
    }

    return loadBuiltin(dir, commons)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

export function writeSiteCommons(): void {
  writeFileSync(join(ROOT, 'site', 'commons.json'), readFileSync(AUTHORITY_PATH))
}

export async function build({ only }: { only?: string[] } = {}): Promise<void> {
  if (typeof Bun === 'undefined') {
    throw new Error(needsBun())
  }

  const terminals = only && only.length > 0 ? TERMINAL_EMITTERS.filter((e) => only.includes(e.id)) : TERMINAL_EMITTERS
  const commons = loadCommons()

  const themes =
    process.env.TTHEME_BUILD_OFFICIAL === 'fetch'
      ? await fetchedOfficial(commons)
      : loadBuiltin(OFFICIAL_FIXTURE, commons)

  if (terminals.length === TERMINAL_EMITTERS.length) {
    rmSync(DIST, { recursive: true, force: true })
  } else {
    for (const e of terminals) {
      rmSync(join(DIST, e.id), { recursive: true, force: true })
    }
  }

  let count = 0

  for (const emitter of terminals) {
    const perTheme = themes.flatMap((t) => emitter.emit?.(t) ?? [])
    const sharedOutputs = emitter.emitShared?.(themes) ?? []

    for (const out of [...perTheme, ...sharedOutputs]) {
      await Bun.write(join(DIST, out.path), out.content)
      count++
    }

    const label =
      perTheme.length > 0
        ? palettesLabel(themes.length, emitter.limits)
        : sharedOutputs.length > 0
          ? filesLabel(sharedOutputs.map((out) => basename(out.path)))
          : noFilesLabel(emitter.limits)

    console.log(emitted(emitter.id, label))
  }

  const bundle = bundleOf(themes)
  const tables = shellTables(bundle.palettes, commons.works)

  const shared = [
    { path: 'builtin.json', content: bundleJson(bundle) },
    { path: 'shell/palettes.zsh', content: tables.palettes },
    { path: 'shell/start.zsh', content: tables.start },
  ]

  for (const out of shared) {
    await Bun.write(join(DIST, out.path), out.content)
    count++
  }

  writeSiteCommons()

  console.log(emitted('shared', filesLabel(shared.map((out) => out.path))))

  console.log(`\n${built(themes.length, commons.works.length, count)}`)
}
