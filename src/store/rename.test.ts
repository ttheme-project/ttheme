import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import type { PaletteEntry } from '../core/manifest.ts'
import { OFFICIAL_SOURCE } from '../core/theme.ts'
import { homesOf, ttData } from './paths.ts'
import { moveNames, namesMoved, renamedState, renamesOf } from './rename.ts'

const named = (...names: string[]) => names.map((name) => ({ name }) as PaletteEntry)

const renames = renamesOf(
  named(
    'ttheme-project@ttheme/briarwood-rocks/rue',
    'ttheme-project@ttheme/briarwood-rocks/rue-ann',
    'ttheme-project@ttheme/lumen-song/kestra',
    'kai@dust/starfall/wren',
    'kai@dust/dusk',
  ),
)

test('every palette whose name gained its work maps from the name it had, and only where that name is one palette', () => {
  assert.deepEqual(Object.fromEntries(renames), {
    'ttheme/rue': 'ttheme-project@ttheme/briarwood-rocks/rue',
    'ttheme/rue-ann': 'ttheme-project@ttheme/briarwood-rocks/rue-ann',
    'ttheme/kestra': 'ttheme-project@ttheme/lumen-song/kestra',
    'kai@dust/wren': 'kai@dust/starfall/wren',
  })

  assert.deepEqual(
    Object.fromEntries(
      renamesOf(named('kai@dust/starfall/wren', 'kai@dust/harbor/wren', 'kai@dust/lumen/pip', 'kai@dust/pip')),
    ),
    {},
  )
})

test('an install from before takes the new names, and a palette no marketplace has any more keeps its old one', () => {
  const was = {
    terminals: [],
    palettes: ['ttheme/rue', 'ttheme/gone', 'kai@dust/wren', 'kai@dust/dusk'],
    startup: 'ttheme/rue-ann',
    marketplaces: ['ttheme', 'kai/dust'],
    updates: { ttheme: true, 'kai/dust': true },
  }

  assert.ok(namesMoved(was, renames))
  const state = renamedState(was, renames)
  assert.deepEqual(state.palettes, [
    'ttheme-project@ttheme/briarwood-rocks/rue',
    'ttheme/gone',
    'kai@dust/starfall/wren',
    'kai@dust/dusk',
  ])
  assert.equal(state.startup, 'ttheme-project@ttheme/briarwood-rocks/rue-ann')
  assert.deepEqual(state.marketplaces, [OFFICIAL_SOURCE, 'kai/dust'])
  assert.deepEqual(state.updates, { 'kai/dust': true })
  assert.ok(!namesMoved(state, renames))
})

test('the files that name a palette take its new name, pictures by their whole stem, and a local set its upstream', () => {
  const homes = homesOf({}, mkdtempSync(join(tmpdir(), 'ttheme-rename-')))
  const config = join(homes.configHome, 'ttheme')
  const pictures = join(ttData(homes.dataHome), 'backgrounds')
  const mine = join(config, 'marketplace', 'mine')
  mkdirSync(join(pictures, 'originals'), { recursive: true })
  mkdirSync(join(mine, 'sets'), { recursive: true })
  writeFileSync(join(config, 'pins'), '~/work/**  ttheme/rue-ann\nssh:*.prod  kai@dust/wren\n')
  writeFileSync(join(config, 'tone.json'), '{"ttheme/kestra":{"dark":{}},"kai@dust/dusk":{}}\n')
  writeFileSync(join(ttData(homes.dataHome), 'kept.json'), '{"palettes":[{"name":"ttheme/rue"}]}\n')
  writeFileSync(join(pictures, 'ttheme--rue.conf'), 'background-image = ttheme--rue@fill-42.png\n')
  writeFileSync(join(pictures, 'ttheme--rue@fill-42.png'), '')
  writeFileSync(join(pictures, 'ttheme--rue-gone.conf'), 'background-image = ttheme--rue-gone@fill-40.png\n')
  writeFileSync(join(pictures, 'shown.conf'), 'config-file = ?ttheme--rue-ann.conf\n')
  writeFileSync(join(pictures, 'kai--dust--wren.0f7a78a1.png'), '')
  writeFileSync(join(pictures, 'originals', 'ttheme--rue-safebooru_1'), '')
  writeFileSync(join(mine, 'sets', 'starfall.toml'), '[[palette]]\nslug = "wren"\nupstream.palette = "ttheme/kestra"\n')

  moveNames(homes, renames, [mine])

  assert.equal(
    readFileSync(join(config, 'pins'), 'utf8'),
    '~/work/**  ttheme-project@ttheme/briarwood-rocks/rue-ann\nssh:*.prod  kai@dust/starfall/wren\n',
  )
  assert.equal(
    readFileSync(join(config, 'tone.json'), 'utf8'),
    '{"ttheme-project@ttheme/lumen-song/kestra":{"dark":{}},"kai@dust/dusk":{}}\n',
  )
  assert.match(
    readFileSync(join(ttData(homes.dataHome), 'kept.json'), 'utf8'),
    /"ttheme-project@ttheme\/briarwood-rocks\/rue"/,
  )
  assert.deepEqual(readdirSync(pictures).sort(), [
    'kai--dust--starfall--wren.0f7a78a1.png',
    'originals',
    'shown.conf',
    'ttheme--rue-gone.conf',
    'ttheme-project--ttheme--briarwood-rocks--rue.conf',
    'ttheme-project--ttheme--briarwood-rocks--rue@fill-42.png',
  ])
  assert.equal(
    readFileSync(join(pictures, 'ttheme-project--ttheme--briarwood-rocks--rue.conf'), 'utf8'),
    'background-image = ttheme-project--ttheme--briarwood-rocks--rue@fill-42.png\n',
  )
  assert.equal(
    readFileSync(join(pictures, 'ttheme--rue-gone.conf'), 'utf8'),
    'background-image = ttheme--rue-gone@fill-40.png\n',
  )
  assert.equal(
    readFileSync(join(pictures, 'shown.conf'), 'utf8'),
    'config-file = ?ttheme-project--ttheme--briarwood-rocks--rue-ann.conf\n',
  )
  assert.deepEqual(readdirSync(join(pictures, 'originals')), [
    'ttheme-project--ttheme--briarwood-rocks--rue-safebooru_1',
  ])
  assert.match(
    readFileSync(join(mine, 'sets', 'starfall.toml'), 'utf8'),
    /upstream\.palette = "ttheme-project@ttheme\/lumen-song\/kestra"/,
  )
})
