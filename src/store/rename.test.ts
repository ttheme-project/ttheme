import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { OFFICIAL_SOURCE } from '../core/theme.ts'
import { homesOf, ttData } from './paths.ts'
import { officialRenames, renamedState, renameOfficial } from './rename.ts'

const renames = officialRenames([
  { name: 'ttheme-project@ttheme/briarwood-rocks/rue' },
  { name: 'ttheme-project@ttheme/briarwood-rocks/rue-ann' },
  { name: 'ttheme-project@ttheme/lumen-song/kestra' },
] as never)

test('an install from before the official marketplace takes its new names, and a palette it no longer has keeps the old one', () => {
  const state = renamedState(
    {
      terminals: [],
      palettes: ['ttheme/rue', 'ttheme/gone', 'kai@dust/rue'],
      startup: 'ttheme/rue-ann',
      marketplaces: ['ttheme', 'kai/dust'],
      updates: { ttheme: true, 'kai/dust': true },
    },
    renames,
  )

  assert.deepEqual(state.palettes, ['ttheme-project@ttheme/briarwood-rocks/rue', 'ttheme/gone', 'kai@dust/rue'])
  assert.equal(state.startup, 'ttheme-project@ttheme/briarwood-rocks/rue-ann')
  assert.deepEqual(state.marketplaces, [OFFICIAL_SOURCE, 'kai/dust'])
  assert.deepEqual(state.updates, { 'kai/dust': true })
})

test('the files that name a palette take its new name, pictures by their stem, the longest slug first', () => {
  const homes = homesOf({}, mkdtempSync(join(tmpdir(), 'ttheme-rename-')))
  const config = join(homes.configHome, 'ttheme')
  const pictures = join(ttData(homes.dataHome), 'backgrounds')
  mkdirSync(config, { recursive: true })
  mkdirSync(join(pictures, 'originals'), { recursive: true })
  writeFileSync(join(config, 'pins'), '~/work/**  ttheme/rue-ann\nssh:*.prod  ttheme/rue\n')
  writeFileSync(join(config, 'tone.json'), '{"ttheme/kestra":{"dark":{}},"kai@dust/rue":{}}\n')
  writeFileSync(join(ttData(homes.dataHome), 'kept.json'), '{"palettes":[{"name":"ttheme/rue"}]}\n')
  writeFileSync(join(pictures, 'ttheme--rue.conf'), 'background-image = ttheme--rue@fill-42.png\n')
  writeFileSync(join(pictures, 'ttheme--rue@fill-42.png'), '')
  writeFileSync(join(pictures, 'ttheme--rue-ann.tune.conf'), '')
  writeFileSync(join(pictures, 'shown.conf'), 'config-file = ?ttheme--rue-ann.conf\n')
  writeFileSync(join(pictures, 'originals', 'ttheme--rue-safebooru_1'), '')
  writeFileSync(join(pictures, 'kai--dust--rue.conf'), '')

  renameOfficial(homes, renames)

  assert.equal(
    readFileSync(join(config, 'pins'), 'utf8'),
    '~/work/**  ttheme-project@ttheme/briarwood-rocks/rue-ann\nssh:*.prod  ttheme-project@ttheme/briarwood-rocks/rue\n',
  )
  assert.equal(
    readFileSync(join(config, 'tone.json'), 'utf8'),
    '{"ttheme-project@ttheme/lumen-song/kestra":{"dark":{}},"kai@dust/rue":{}}\n',
  )
  assert.match(
    readFileSync(join(ttData(homes.dataHome), 'kept.json'), 'utf8'),
    /"ttheme-project@ttheme\/briarwood-rocks\/rue"/,
  )
  assert.deepEqual(readdirSync(pictures).sort(), [
    'kai--dust--rue.conf',
    'originals',
    'shown.conf',
    'ttheme-project--ttheme--briarwood-rocks--rue-ann.tune.conf',
    'ttheme-project--ttheme--briarwood-rocks--rue.conf',
    'ttheme-project--ttheme--briarwood-rocks--rue@fill-42.png',
  ])
  assert.equal(
    readFileSync(join(pictures, 'ttheme-project--ttheme--briarwood-rocks--rue.conf'), 'utf8'),
    'background-image = ttheme-project--ttheme--briarwood-rocks--rue@fill-42.png\n',
  )
  assert.equal(
    readFileSync(join(pictures, 'shown.conf'), 'utf8'),
    'config-file = ?ttheme-project--ttheme--briarwood-rocks--rue-ann.conf\n',
  )
  assert.deepEqual(readdirSync(join(pictures, 'originals')), [
    'ttheme-project--ttheme--briarwood-rocks--rue-safebooru_1',
  ])
})
