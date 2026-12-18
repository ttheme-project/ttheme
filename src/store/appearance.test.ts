import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { ghosttyTheme } from '../terminals/ghostty.ts'
import { appearancePath, knowAppearance, portalAppearance, portalStates } from './appearance.ts'
import type { Host } from './host.ts'
import { type Homes, homesOf } from './paths.ts'
import { modeFor } from './wiring.ts'

function inState<T>(run: (homes: Homes) => T): T {
  const base = mkdtempSync(join(tmpdir(), 'ttheme-appearance-'))
  const was = process.env.XDG_STATE_HOME
  process.env.XDG_STATE_HOME = join(base, 'state')

  try {
    return run(homesOf({ XDG_CONFIG_HOME: join(base, 'config'), XDG_STATE_HOME: join(base, 'state') }, base))
  } finally {
    if (was === undefined) {
      delete process.env.XDG_STATE_HOME
    } else {
      process.env.XDG_STATE_HOME = was
    }
  }
}

function setting({ configHome }: Homes, value: string): void {
  mkdirSync(join(configHome, 'ttheme'), { recursive: true })
  writeFileSync(join(configHome, 'ttheme', 'config.zsh'), `: \${TTHEME_MODE:=${value}}\n`)
}

const answering = (platform: NodeJS.Platform, answer: string | undefined): Host => ({
  platform,
  env: {},
  run: () => answer,
})

test('system wears the appearance last heard, and dark until one is', () => {
  inState((homes) => {
    setting(homes, 'system')
    assert.equal(modeFor(homes), 'dark')
    mkdirSync(join(appearancePath(), '..'), { recursive: true })
    writeFileSync(appearancePath(), 'light\n')
    assert.equal(modeFor(homes), 'light')
    setting(homes, 'dark')
    assert.equal(modeFor(homes), 'dark')
  })
})

test('the system seeds the appearance only while none was heard', () => {
  inState(() => {
    assert.equal(knowAppearance(answering('darwin', 'Dark')), 'dark')
    assert.equal(knowAppearance(answering('darwin', undefined)), 'dark')
  })
  inState(() => assert.equal(knowAppearance(answering('darwin', undefined)), 'light'))
  inState(() => assert.equal(knowAppearance(answering('linux', "'prefer-dark'")), 'dark'))
  inState(() => assert.equal(knowAppearance(answering('linux', "'default'")), 'light'))

  inState(() => {
    assert.equal(knowAppearance(answering('linux', undefined)), undefined)
    assert.throws(() => readFileSync(appearancePath()))
  })
})

test('the desktop portal is asked once per run, its no preference reads as light but names no side, and a portal that times out is not asked again', () => {
  const asking = (answers: (string | undefined)[], slow = false) => {
    const asked: string[] = []

    const host: Host = {
      platform: 'linux',
      env: { DBUS_SESSION_BUS_ADDRESS: 'unix:path=/run/user/1000/bus' },
      run: (_, args) => {
        asked.push(args.find((arg) => arg.startsWith('org.freedesktop.portal.Settings.')) ?? '')

        if (slow) {
          Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1600)
        }

        return answers.shift()
      },
    }

    return { host, asked }
  }

  const dark = asking(['(<uint32 1>,)'])
  assert.equal(portalAppearance(dark.host), 'dark')
  assert.equal(portalStates(dark.host), true)
  assert.equal(portalAppearance(dark.host), 'dark')
  assert.deepEqual(dark.asked, ['org.freedesktop.portal.Settings.ReadOne'])

  const none = asking(['(<uint32 0>,)'])
  assert.equal(portalAppearance(none.host), 'light')
  assert.equal(portalStates(none.host), false)

  const older = asking([undefined, '(<<uint32 2>>,)'])
  assert.equal(portalAppearance(older.host), 'light')
  assert.equal(portalStates(older.host), true)
  assert.deepEqual(older.asked, ['org.freedesktop.portal.Settings.ReadOne', 'org.freedesktop.portal.Settings.Read'])

  const stuck = asking([undefined, '(<<uint32 1>>,)'], true)
  assert.equal(portalAppearance(stuck.host), undefined)
  assert.deepEqual(stuck.asked, ['org.freedesktop.portal.Settings.ReadOne'])

  const busless = asking(['(<uint32 1>,)'])
  assert.equal(portalAppearance({ ...busless.host, env: {} }), undefined)
  assert.deepEqual(busless.asked, [])
})

test("Ghostty's theme names one mode's file, or both under system", () => {
  assert.equal(ghosttyTheme('kai@dust/rei', 'light'), 'ttheme-kai--dust--rei.light')
  assert.equal(ghosttyTheme('miku', 'system'), 'light:ttheme-miku.light,dark:ttheme-miku.dark')
})
