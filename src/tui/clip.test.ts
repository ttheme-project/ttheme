import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { pasteImage } from './clip.ts'

test('a screenshot saved over ssh keeps the one saved before it', async () => {
  const home = mkdtempSync(join(tmpdir(), 'ttheme-clip-'))
  mkdirSync(join(home, 'Downloads'))
  const env = { HOME: home, SSH_TTY: '/dev/pts/9' }

  const first = await pasteImage(Uint8Array.of(1), 'plum-ttheme', env, 'linux')
  const second = await pasteImage(Uint8Array.of(2), 'plum-ttheme', env, 'linux')

  assert.ok(first.kind === 'saved' && second.kind === 'saved')
  assert.notEqual(first.path, second.path)
  assert.deepEqual([...readFileSync(first.path)], [1])
  assert.deepEqual([...readFileSync(second.path)], [2])
})
