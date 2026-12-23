import assert from 'node:assert/strict'
import { test } from 'node:test'

import { progressBar } from './progress.ts'

test('a progress bar goes only to a terminal that draws one, never to one that would post it as a notification', () => {
  assert.ok(progressBar({ ITERM_SESSION_ID: 'w0t0p0' }))
  assert.ok(progressBar({ KITTY_WINDOW_ID: '1' }))
  assert.equal(progressBar({ WEZTERM_PANE: '0' }), undefined)
  assert.equal(progressBar({ GHOSTTY_RESOURCES_DIR: '/x', TMUX: '/tmp/tmux' }), undefined)

  const ghostty = progressBar({ GHOSTTY_RESOURCES_DIR: '/x' })
  assert.equal(ghostty?.busy, '\x1b]9;4;3\x1b\\')
  assert.equal(ghostty?.share(0.426), '\x1b]9;4;1;43\x1b\\')
  assert.equal(ghostty?.share(Number.NaN), ghostty?.busy)
  assert.equal(progressBar({ KONSOLE_VERSION: '260803' })?.busy, '')
})
