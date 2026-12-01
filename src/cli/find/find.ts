import { execFile } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { promisify } from 'node:util'
import type { PaletteEntry } from '../../core/manifest.ts'
import { need } from '../../core/need.ts'
import * as booru from '../../pictures/booru-net.ts'
import { find, readAvailable } from '../../store/available.ts'
import { writeAtomic } from '../../store/edits.ts'
import { readInstalled } from '../../store/installed.ts'
import { type Homes, homesOf } from '../../store/paths.ts'
import { withSetting } from '../../store/wiring.ts'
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
      const path = join(homes.configHome, 'ttheme', 'config.zsh')
      const before = existsSync(path) ? readFileSync(path, 'utf8') : ''

      for (const [name, value] of pairs) {
        process.env[name] = value
      }

      writeAtomic(
        path,
        pairs.reduce((text, [name, value]) => withSetting(text, name, value), before),
      )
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
  // Preview redraws its whole screen when find returns, so find leaves its own up instead of clearing it first.
  const code = await finder.run(process.env.TTHEME_HANDOVER === '1')
  const saved = finder.saved && code !== 0

  if (saved) {
    process.stderr.write(`${finder.saved}\n`)
  }

  await finder.removed
  await Promise.all([flushed(process.stdout), flushed(process.stderr)])
  // A request find gave up on keeps this process alive until its connection finishes opening, up to half a
  // second, while preview waits on it to draw again: once find is done and its output is out, it ends here.
  process.exit(saved ? 0 : code)
}

function flushed(stream: NodeJS.WriteStream): Promise<void> {
  return new Promise((done) => {
    stream.write('', () => done())
  })
}
