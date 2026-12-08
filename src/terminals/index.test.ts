import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { traitsOf, WIRED } from '../core/terminals.ts'
import { ROOT } from '../root.ts'
import { WIRINGS } from './index.ts'

const root = ROOT

test('every wired terminal is one module: its own id, emitter and shell adapter, and pictures in profiles exactly where it profiles', () => {
  for (const id of WIRED) {
    const wiring = WIRINGS[id]
    assert.equal(wiring.id, id)
    assert.equal(wiring.emitter.id, id, `${id} emits under another terminal's name`)
    assert.ok(existsSync(join(root, 'shell', 'adapters', `${id}.zsh`)), `${id} has no shell adapter`)
    assert.equal(
      wiring.pictures !== undefined,
      traitsOf(id).profiles === true,
      `${id} bakes pictures into profiles only if it profiles`,
    )
  }
})
