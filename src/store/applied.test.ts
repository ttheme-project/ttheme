import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { grow, SEEDS } from '../core/seeds.ts'
import { appliedPath, keepApplied, readApplied } from './applied.ts'
import type { StateHome } from './paths.ts'

const first = grow(SEEDS)
const second = grow({ ...SEEDS, hue: 40 })
const third = grow({ ...SEEDS, hue: 80 })

function home(): StateHome {
  return mkdtempSync(join(tmpdir(), 'ttheme-applied-')) as StateHome
}

test('the first apply keeps the colors it started from undated, then each apply that changes something once', () => {
  const at = home()
  keepApplied(at, 'kai@dust/dusk', 'dark', first, second, 1000)
  keepApplied(at, 'kai@dust/dusk', 'dark', second, second, 2000)
  keepApplied(at, 'kai@dust/dusk', 'dark', second, third, 3000)
  assert.deepEqual(readApplied(at, 'kai@dust/dusk', 'dark'), [
    { colors: first },
    { at: 1000, colors: second },
    { at: 3000, colors: third },
  ])
  assert.deepEqual(readApplied(at, 'kai@dust/dusk', 'light'), [])
  assert.deepEqual(readApplied(at, 'kai@dust/dawn', 'dark'), [])
})

test('a palette keeps its 50 latest applied versions', () => {
  const at = home()

  for (let i = 0; i < 60; i++) {
    keepApplied(at, 'kai@dust/dusk', 'dark', undefined, grow({ ...SEEDS, hue: i * 5 }), i)
  }

  const kept = readApplied(at, 'kai@dust/dusk', 'dark')
  assert.equal(kept.length, 50)
  assert.equal(kept[0]?.at, 10)
  assert.equal(kept.at(-1)?.at, 59)
})

test('a history file that no longer parses is set aside, not written over', () => {
  const at = home()
  const path = appliedPath(at)
  mkdirSync(join(path, '..'), { recursive: true })
  writeFileSync(path, '{"kai@dust/dawn dark": [')
  keepApplied(at, 'kai@dust/dusk', 'dark', undefined, first, 1000)
  assert.ok(existsSync(`${path}.bad`))
  assert.deepEqual(readApplied(at, 'kai@dust/dusk', 'dark'), [{ at: 1000, colors: first }])
})
