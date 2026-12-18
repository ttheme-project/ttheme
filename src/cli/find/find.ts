import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import type { PaletteEntry } from '../../core/manifest.ts'
import { need } from '../../core/need.ts'
import * as booru from '../../pictures/booru-net.ts'
import { find, readAvailable } from '../../store/available.ts'
import { readInstalled } from '../../store/installed.ts'
import { type Homes, homesOf } from '../../store/paths.ts'
import { writeSettings } from '../../store/wiring.ts'
import { viewsInWindow, viewVar } from '../../terminals/terminal.ts'
import type { Start } from '../../tui/find/attach.ts'
import { Finder, type FindIO } from '../../tui/find/finder.ts'
import { tagOf } from '../../tui/find/tags.ts'
import { interactive } from '../../tui/terminal.ts'
import { aligns as alignsFor, refreshesPictures } from '../sync.ts'
import { visit } from '../visit.ts'

const spawned = promisify(execFile)

function ioFor(homes: Homes, entry: PaletteEntry): FindIO {
  return {
    net: booru,
    store: (pairs) => {
      for (const [name, value] of pairs) {
        process.env[name] = value
      }

      writeSettings(homes, pairs)
    },
    visit,
    aligns: () => alignsFor(readInstalled(homes).terminals),
    refreshes: () => refreshesPictures(homes),
    refresh: async () => {
      await spawned(process.execPath, [need(process.argv[1], 'the running script'), 'image', entry.name, 'tuned'])
    },
  }
}

export async function findFor(
  homes: Homes,
  entry: PaletteEntry,
  start?: Start,
): Promise<{ saved: string | undefined; installs: number }> {
  const manifest = readAvailable(homes)
  const finder = new Finder(homes, manifest, entry, tagOf(manifest.works, entry), ioFor(homes, entry), start)
  await finder.run(true)

  if (viewsInWindow(process.env)) {
    process.stdout.write(viewVar(''))
  }

  return { saved: finder.saved, installs: finder.installs }
}

export async function runFind(name: string): Promise<number> {
  const homes = homesOf()
  const manifest = readAvailable(homes)
  const entry = find(manifest.palettes, name)

  if (!interactive()) {
    throw new Error('needs a terminal')
  }

  const finder = new Finder(homes, manifest, entry, tagOf(manifest.works, entry), ioFor(homes, entry))
  const code = await finder.run(process.env.TTHEME_HANDOVER === '1')
  const saved = finder.saved && code !== 0

  if (saved) {
    process.stderr.write(`${finder.saved}\n`)
  }

  await finder.removed
  await Promise.all([flushed(process.stdout), flushed(process.stderr)])
  process.exit(saved ? 0 : code)
}

function flushed(stream: NodeJS.WriteStream): Promise<void> {
  return new Promise((done) => {
    stream.write('', () => done())
  })
}
