import assert from 'node:assert/strict'
import { test } from 'node:test'

import { progressBar } from './progress.ts'

test('a progress bar goes only to a terminal that draws one, never to one that would post it as a notification', () => {
  const iterm = (version: string) => ({
    ITERM_SESSION_ID: 'w0t0p0',
    LC_TERMINAL: 'iTerm2',
    LC_TERMINAL_VERSION: version,
  })

  const wezterm = (version: string) => ({ WEZTERM_PANE: '0', TERM_PROGRAM: 'WezTerm', TERM_PROGRAM_VERSION: version })

  assert.equal(progressBar(iterm('3.6.5')), undefined)
  assert.ok(progressBar(iterm('3.6.6')))
  assert.ok(progressBar(iterm('3.6.10')))
  assert.equal(progressBar({ ITERM_SESSION_ID: 'w0t0p0' }), undefined)
  assert.equal(progressBar(wezterm('20240203-110809-5046fc22')), undefined)
  assert.ok(progressBar(wezterm('20250210-120000-0123abcd')))
  assert.equal(progressBar({ KITTY_WINDOW_ID: '1' }), undefined)
  assert.equal(progressBar({ KITTY_WINDOW_ID: '1' }, 'kitty(0.38.1)'), undefined)
  assert.ok(progressBar({ KITTY_WINDOW_ID: '1' }, 'kitty(0.39.0)'))
  assert.equal(progressBar({ KITTY_WINDOW_ID: '1' }, 'ghostty 1.4.1-main+039bf5cdc'), undefined)
  assert.equal(progressBar({ GHOSTTY_RESOURCES_DIR: '/x', TMUX: '/tmp/tmux' }), undefined)

  const ghostty = progressBar({ GHOSTTY_RESOURCES_DIR: '/x' })
  assert.equal(ghostty?.busy, '\x1b]9;4;3\x1b\\')
  assert.equal(ghostty?.share(0.426), '\x1b]9;4;1;43\x1b\\')
  assert.equal(ghostty?.share(Number.NaN), ghostty?.busy)
  assert.equal(progressBar({ KONSOLE_VERSION: '260400' })?.busy, '')
})
