import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { codeOf } from '../core/caught.ts'
import { isRecord } from '../core/record.ts'
import { listing, writeAtomic } from './edits.ts'
import { cacheHome, dataHome, type Homes, stateHome, ttCache, ttData, ttShell, ttState, ttTerminals } from './paths.ts'

const DATA = [
  'ttheme.zsh',
  'ttheme.zsh.zwc',
  'ttheme.js',
  'launch-tab.zsh',
  'versions',
  'current',
  'kept.json',
  'backgrounds',
]

const SHELL = ['palettes.zsh', 'palettes.zsh.zwc', 'start.zsh', 'start.zsh.zwc']

const TERMINALS = [
  'ghostty.conf',
  'kitty.conf',
  'kitty.py',
  'wezterm.lua',
  'alacritty.toml',
  'terminal-app.js',
  'terminal-app',
]

const CACHE = ['commons.json', 'schemes.json', 'marketplaces']
const WARP = /^warp(-[a-z]+)?\.(base|system|contrast|later)$/

type Base = 'data' | 'state' | 'cache'

interface Move {
  base: Base
  from: string
  to: string
}

function moves(homes: Homes): Move[] {
  const old = join(homes.configHome, 'ttheme')

  const into = (base: Base, names: readonly string[], dir: string) =>
    names.map((name): Move => ({ base, from: join(old, name), to: join(dir, name) }))

  let warp: string[] = []

  try {
    warp = readdirSync(old).filter((name) => WARP.test(name))
  } catch {
    warp = []
  }

  return [
    ...into('data', DATA, ttData(homes.dataHome)),
    ...into('data', SHELL, ttShell(homes.dataHome)),
    ...into('data', TERMINALS, ttTerminals(homes.dataHome)),
    ...into('cache', CACHE, ttCache(homes.cacheHome)),
    ...into('state', warp, ttState(homes.stateHome)),
  ]
}

function present(path: string): boolean {
  try {
    lstatSync(path)

    return true
  } catch {
    return false
  }
}

function waiting(homes: Homes): Move[] {
  return moves(homes).filter(({ from, to }) => from !== to && present(from))
}

export function oldLayout(homes: Homes): boolean {
  return waiting(homes).length > 0
}

// A base is read from the old folder only while the new one holds none of its files: a file put
// back in the old folder after the move (an open tab's old layer, a dotfiles checkout) must not
// send every read back to a folder the move emptied.
export function heldHomes(homes: Homes): Homes {
  const all = moves(homes)
  const left = waiting(homes)

  const held = (base: Base) =>
    left.some((move) => move.base === base) && !all.some((move) => move.base === base && present(move.to))

  return {
    configHome: homes.configHome,
    dataHome: held('data') ? dataHome({ XDG_DATA_HOME: homes.configHome }) : homes.dataHome,
    stateHome: held('state') ? stateHome({ XDG_STATE_HOME: homes.configHome }) : homes.stateHome,
    cacheHome: held('cache') ? cacheHome({ XDG_CACHE_HOME: homes.configHome }) : homes.cacheHome,
  }
}

function moveOne(from: string, to: string): void {
  mkdirSync(dirname(to), { recursive: true })

  try {
    renameSync(from, to)
  } catch (error) {
    if (codeOf(error) !== 'EXDEV') {
      throw error
    }

    const part = `${to}.ttheme-move`
    rmSync(part, { recursive: true, force: true })
    cpSync(from, part, { recursive: true, verbatimSymlinks: true })
    renameSync(part, to)
    rmSync(from, { recursive: true, force: true })
  }
}

// Each picture folder keeps its own index: the old one's palettes, and its pictures the new one
// lacks, join the new index, or their files would come over with nothing naming them.
function mergeStores(from: string, to: string): void {
  try {
    const old: unknown = JSON.parse(readFileSync(from, 'utf8'))
    const now: unknown = JSON.parse(readFileSync(to, 'utf8'))

    if (
      !isRecord(old) ||
      !isRecord(now) ||
      old.version !== now.version ||
      !isRecord(old.palettes) ||
      !isRecord(now.palettes)
    ) {
      return
    }

    const palettes = now.palettes

    for (const [name, rack] of Object.entries(old.palettes)) {
      const here = palettes[name]

      if (!here) {
        palettes[name] = rack
        continue
      }

      if (!isRecord(here) || !Array.isArray(here.pictures)) {
        return
      }

      const keys = new Set(here.pictures.map((picture) => (isRecord(picture) ? picture.key : undefined)))
      const brought: unknown[] = isRecord(rack) && Array.isArray(rack.pictures) ? rack.pictures : []
      here.pictures.push(...brought.filter((picture) => isRecord(picture) && !keys.has(picture.key)))
    }

    const owing = isRecord(old.owed) ? old.owed : {}

    for (const [name, owed] of Object.entries(owing)) {
      const held = isRecord(now.owed) ? now.owed : {}
      const mine: unknown[] = Array.isArray(held[name]) ? held[name] : []

      if (!Array.isArray(owed)) {
        return
      }

      const theirs: unknown[] = owed
      now.owed = { ...held, [name]: [...new Set([...mine, ...theirs])] }
    }

    writeAtomic(to, `${JSON.stringify(now, null, 2)}\n`)
  } catch {
    // An index either side cannot read stays as the new folder has it.
  }
}

function mergeInto(from: string, to: string): void {
  if (!present(to)) {
    moveOne(from, to)

    return
  }

  if (lstatSync(from).isDirectory() && lstatSync(to).isDirectory()) {
    for (const name of readdirSync(from)) {
      mergeInto(join(from, name), join(to, name))
    }
  } else if (basename(to) === 'images.json') {
    mergeStores(from, to)
  }

  rmSync(from, { recursive: true, force: true })
}

function repoint(dir: string, from: string, to: string, home: string): void {
  const forms = [from, ...(from.startsWith(`${home}/`) ? [`~${from.slice(home.length)}`] : [])]
  const into = to.startsWith(`${home}/`) ? `~${to.slice(home.length)}` : to

  for (const name of listing(dir).filter((file) => file.endsWith('.conf'))) {
    const path = join(dir, name)
    const text = readFileSync(path, 'utf8')
    const next = forms.reduce((out, form) => out.replaceAll(`${form}/`, `${into}/`), text)

    if (next !== text) {
      writeAtomic(path, next)
    }
  }
}

export function moveLayout(homes: Homes, home = homedir()): string[] {
  const moved = waiting(homes).map(({ from, to }) => {
    mergeInto(from, to)

    return to
  })

  const pictures = join(ttData(homes.dataHome), 'backgrounds')

  if (moved.includes(pictures)) {
    repoint(pictures, join(homes.configHome, 'ttheme', 'backgrounds'), pictures, home)
  }

  return moved
}

export function heldAt(homes: Homes, name: string): string | undefined {
  const old = join(homes.configHome, 'ttheme', name)
  const now = join(ttData(homes.dataHome), name)

  return existsSync(now) ? now : existsSync(old) ? old : undefined
}
