import { existsSync, readFileSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { type Hex, isHex } from '../core/color.ts'
import type { Mode } from '../core/mode.ts'
import { isRecord, listAt } from '../core/record.ts'
import type { Colors } from '../core/seeds.ts'
import { colorsOf, listOf } from '../core/slots.ts'
import { writeAtomic } from './edits.ts'
import { type StateHome, ttState } from './paths.ts'

const KEEP = 50
const SLOTS = 20

export interface AppliedVersion {
  at?: number
  colors: Colors
}

interface Stored {
  at?: number
  list: Hex[]
}

export function appliedPath(stateHome: StateHome): string {
  return join(ttState(stateHome), 'applied.json')
}

function keyOf(name: string, mode: Mode): string {
  return `${name} ${mode}`
}

function storedOf(value: Record<string, unknown>): Stored | undefined {
  const list = listAt(value, 'list').flatMap((one) => {
    const hex = String(one)

    return isHex(hex) ? [hex] : []
  })

  if (list.length !== SLOTS) {
    return undefined
  }

  const at = Number(value.at)

  return value.at !== undefined && Number.isFinite(at) ? { at, list } : { list }
}

function readAll(stateHome: StateHome): Record<string, Stored[]> | undefined {
  const path = appliedPath(stateHome)

  if (!existsSync(path)) {
    return {}
  }

  let parsed: unknown

  try {
    parsed = JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    return undefined
  }

  if (!isRecord(parsed)) {
    return undefined
  }

  return Object.fromEntries(
    Object.entries(parsed).flatMap(([key, entries]) =>
      Array.isArray(entries)
        ? [
            [
              key,
              entries
                .filter(isRecord)
                .map(storedOf)
                .filter((one) => one !== undefined),
            ],
          ]
        : [],
    ),
  )
}

export function readApplied(stateHome: StateHome, name: string, mode: Mode): AppliedVersion[] {
  return (readAll(stateHome)?.[keyOf(name, mode)] ?? []).map((one) => ({
    ...(one.at === undefined ? {} : { at: one.at }),
    colors: colorsOf(one.list),
  }))
}

function same(one: readonly Hex[], other: readonly Hex[]): boolean {
  return one.every((hex, i) => hex === other[i])
}

export function keepApplied(
  stateHome: StateHome,
  name: string,
  mode: Mode,
  before: Colors | undefined,
  after: Colors,
  at = Date.now(),
): void {
  const path = appliedPath(stateHome)
  const read = readAll(stateHome)

  if (!read) {
    renameSync(path, `${path}.bad`)
  }

  const all = read ?? {}
  const key = keyOf(name, mode)
  const kept = all[key] ?? []
  const last = listOf(after)
  const first = before && listOf(before)

  if (kept.length === 0 && first && !same(first, last)) {
    kept.push({ list: first })
  }

  const latest = kept.at(-1)

  if (latest && same(latest.list, last)) {
    return
  }

  kept.push({ at, list: last })
  all[key] = kept.slice(-KEEP)
  writeAtomic(path, `${JSON.stringify(all, undefined, 2)}\n`)
}
