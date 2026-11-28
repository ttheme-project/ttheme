import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { heldHomes, moveLayout, oldLayout } from './layout.ts'
import { homesOf, ttData } from './paths.ts'

function oldInstall(env: Record<string, string> = {}) {
  const home = mkdtempSync(join(tmpdir(), 'ttheme-layout-'))
  const homes = homesOf(env, home)
  const old = join(homes.configHome, 'ttheme')
  mkdirSync(join(old, 'backgrounds'), { recursive: true })
  writeFileSync(join(old, 'kept.json'), '{"palettes":[]}\n')
  writeFileSync(join(old, 'backgrounds', 'juno.png'), 'juno')

  return { home, homes, old }
}

test('a data folder that is the config folder leaves every file where it is, and is no old layout', () => {
  const { home, old } = oldInstall()
  const homes = homesOf({ XDG_DATA_HOME: join(home, '.config') }, home)

  assert.equal(oldLayout(homes), false)
  assert.deepEqual(moveLayout(homes, home), [])
  assert.equal(readFileSync(join(old, 'backgrounds', 'juno.png'), 'utf8'), 'juno')
  assert.ok(existsSync(join(old, 'kept.json')))
})

test('a move into a folder half there keeps the pictures only the old one holds', () => {
  const { home, homes, old } = oldInstall()
  writeFileSync(join(old, 'backgrounds', 'ember.png'), 'ember')
  mkdirSync(join(ttData(homes.dataHome), 'backgrounds'), { recursive: true })
  writeFileSync(join(ttData(homes.dataHome), 'backgrounds', 'juno.png'), 'juno')

  moveLayout(homes, home)

  assert.deepEqual(readdirSync(join(ttData(homes.dataHome), 'backgrounds')).sort(), ['ember.png', 'juno.png'])
  assert.equal(existsSync(join(old, 'backgrounds')), false)
})

test('a tuned picture names its file in the new folder after the move', () => {
  const { home, homes, old } = oldInstall()
  writeFileSync(
    join(old, 'backgrounds', 'juno.tune.conf'),
    `background-image = ~/.config/ttheme/backgrounds/juno@fill-40.png\nbackground-image-fit = cover\n`,
  )

  moveLayout(homes, home)

  assert.equal(
    readFileSync(join(ttData(homes.dataHome), 'backgrounds', 'juno.tune.conf'), 'utf8'),
    `background-image = ~/.local/share/ttheme/backgrounds/juno@fill-40.png\nbackground-image-fit = cover\n`,
  )
})

test('a file put back in the old folder after the move leaves every other kind read from its new folder', () => {
  const { home, homes, old } = oldInstall()
  mkdirSync(join(old, 'marketplaces', 'alice'), { recursive: true })
  moveLayout(homes, home)
  writeFileSync(join(old, 'warp.base'), '"dark"\n')

  const held = heldHomes(homes)

  assert.equal(held.dataHome, homes.dataHome)
  assert.equal(held.cacheHome, homes.cacheHome)
  assert.equal(held.stateHome, homes.configHome)
})

test('a move into a picture folder half there keeps the old index entries the new one lacks', () => {
  const { home, homes, old } = oldInstall()

  const store = (name: string, key: string) =>
    JSON.stringify({ version: 1, palettes: { [name]: { active: key, pictures: [{ key, stem: key, fill: 40 }] } } })

  writeFileSync(join(old, 'backgrounds', 'images.json'), store('juno', 'a'))
  mkdirSync(join(ttData(homes.dataHome), 'backgrounds'), { recursive: true })
  writeFileSync(join(ttData(homes.dataHome), 'backgrounds', 'images.json'), store('ember', 'b'))

  moveLayout(homes, home)

  const merged = JSON.parse(readFileSync(join(ttData(homes.dataHome), 'backgrounds', 'images.json'), 'utf8'))
  assert.deepEqual(Object.keys(merged.palettes).sort(), ['ember', 'juno'])
})
