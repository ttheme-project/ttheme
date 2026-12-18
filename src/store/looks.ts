import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { presetDir, presetNames } from './presets.ts'

export const LOOK_SEP = ':'

const KEY = /^[A-Za-z0-9._-]+$/

const PINNED = /^(?:[~/]|ssh:)\S*\s/

export interface LookParts {
  palette: string
  key: string
}

export function lookName(palette: string, key: string): string {
  return `${palette}${LOOK_SEP}${key}`
}

export function lookParts(name: string): LookParts | undefined {
  const at = name.lastIndexOf(LOOK_SEP)

  if (at <= 0) {
    return undefined
  }

  const key = name.slice(at + 1)

  return KEY.test(key) ? { palette: name.slice(0, at), key } : undefined
}

function readPins(path: string): string {
  try {
    return readFileSync(path, 'utf8')
  } catch {
    return ''
  }
}

export function pinnedLooks(configHome: string): string[] {
  const looks = presetNames(configHome).flatMap((preset) =>
    readPins(join(presetDir(configHome, preset), 'pins'))
      .split('\n')
      .flatMap((line) => {
        const kept = line.trimEnd()

        if (!PINNED.test(kept)) {
          return []
        }

        const name = kept.slice(kept.search(/\S+$/))

        return lookParts(name) ? [name] : []
      }),
  )

  return [...new Set(looks)].toSorted()
}

export function pinCount(configHome: string, preset: string): number {
  return readPins(join(presetDir(configHome, preset), 'pins'))
    .split('\n')
    .filter((line) => PINNED.test(line.trimEnd())).length
}
