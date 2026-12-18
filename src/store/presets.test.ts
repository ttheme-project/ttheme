import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { readInstalled, writeInstalled } from './installed.ts'
import { pinnedLooks } from './looks.ts'
import { type Homes, homesOf } from './paths.ts'
import {
  activePath,
  activePreset,
  configPath,
  DEFAULT_PRESET,
  dropPreset,
  makePreset,
  pinsPath,
  presetNames,
  usePreset,
} from './presets.ts'
import { moveNames } from './rename.ts'

const DUSK = 'alice@pastel/dusk'
const DAWN = 'alice@pastel/dawn'

function homes(): Homes {
  const base = mkdtempSync(join(tmpdir(), 'ttheme-presets-'))

  const at = homesOf(
    {
      XDG_CONFIG_HOME: join(base, 'config'),
      XDG_DATA_HOME: join(base, 'data'),
      XDG_STATE_HOME: join(base, 'state'),
      XDG_CACHE_HOME: join(base, 'cache'),
    },
    base,
  )

  mkdirSync(join(at.configHome, 'ttheme'), { recursive: true })
  writeFileSync(
    join(at.configHome, 'ttheme', 'installed.json'),
    JSON.stringify({ terminals: [], palettes: [DUSK, DAWN], startup: DUSK }),
  )

  return at
}

test('a preset named by the state is on only while its folder is there, and default otherwise', () => {
  const at = homes()
  assert.equal(activePreset(at), DEFAULT_PRESET)

  mkdirSync(join(at.stateHome, 'ttheme'), { recursive: true })
  writeFileSync(activePath(at.stateHome), 'outside\n')
  assert.equal(activePreset(at), DEFAULT_PRESET)

  makePreset(at, 'outside', {})
  assert.equal(activePreset(at), 'outside')
  assert.equal(configPath(at), join(at.configHome, 'ttheme', 'presets', 'outside', 'config.zsh'))

  writeFileSync(activePath(at.stateHome), '../outside\n')
  assert.equal(activePreset(at), DEFAULT_PRESET)
  assert.equal(configPath(at), join(at.configHome, 'ttheme', 'config.zsh'))
})

test('a new preset copies the settings and pins of the one on, and leaves no folder for default', () => {
  const at = homes()
  writeFileSync(join(at.configHome, 'ttheme', 'config.zsh'), ': ${TTHEME_MODE:=light}\n')
  writeFileSync(join(at.configHome, 'ttheme', 'pins'), `/work  ${DAWN}\n`)

  makePreset(at, 'outside', { startup: DAWN })
  usePreset(at, 'outside')

  assert.equal(readFileSync(configPath(at), 'utf8'), ': ${TTHEME_MODE:=light}\n')
  assert.equal(readFileSync(pinsPath(at), 'utf8'), `/work  ${DAWN}\n`)
  assert.deepEqual(presetNames(at.configHome), [DEFAULT_PRESET, 'outside'])

  usePreset(at, DEFAULT_PRESET)
  assert.equal(activePreset(at), DEFAULT_PRESET)
  assert.throws(() => dropPreset(at, DEFAULT_PRESET))
  dropPreset(at, 'outside')
  assert.deepEqual(presetNames(at.configHome), [DEFAULT_PRESET])
})

test("the default palette and off belong to the preset on, and installed.json keeps default's", () => {
  const at = homes()
  makePreset(at, 'outside', { startup: DUSK })
  usePreset(at, 'outside')

  writeInstalled(at, { ...readInstalled(at), startup: DAWN, off: true })
  assert.equal(readInstalled(at).startup, DAWN)
  assert.equal(readInstalled(at).off, true)

  const own = JSON.parse(readFileSync(join(at.configHome, 'ttheme', 'installed.json'), 'utf8'))
  assert.equal(own.startup, DUSK)
  assert.equal(own.off, undefined)

  usePreset(at, DEFAULT_PRESET)
  assert.equal(readInstalled(at).startup, DUSK)
  assert.equal(readInstalled(at).off, undefined)
})

test("every preset's pins name looks, and a rename reaches every preset", () => {
  const at = homes()
  writeFileSync(join(at.configHome, 'ttheme', 'pins'), `/work  ${DUSK}:shore_1\n`)
  makePreset(at, 'outside', { startup: DUSK })
  writeFileSync(pinsPath(at, 'outside'), `/work  ${DAWN}:tide_2\n`)

  assert.deepEqual(pinnedLooks(at.configHome), [`${DAWN}:tide_2`, `${DUSK}:shore_1`])

  moveNames(at, new Map([[DUSK, 'alice@pastel/dusk-two']]), [])
  assert.equal(readFileSync(pinsPath(at, DEFAULT_PRESET), 'utf8'), '/work  alice@pastel/dusk-two:shore_1\n')
  assert.match(
    readFileSync(join(at.configHome, 'ttheme', 'presets', 'outside', 'startup.json'), 'utf8'),
    /alice@pastel\/dusk-two/,
  )
})
