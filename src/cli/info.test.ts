import assert from 'node:assert/strict'
import { test } from 'node:test'
import { describeTerminal } from './info.ts'

test('a terminal reports its version from TERM_PROGRAM_VERSION', () => {
  assert.match(
    describeTerminal({ TERM_PROGRAM: 'ghostty', TERM_PROGRAM_VERSION: '1.3.1' }),
    /ghostty 1\.3\.1.*tmux no.*ssh no/,
  )
  assert.match(
    describeTerminal({ TERM_PROGRAM: 'ghostty', TERM_PROGRAM_VERSION: '1.3.1', CMUX_SURFACE_ID: 's1' }),
    /ghostty 1\.3\.1 in cmux.*tmux no.*ssh no/,
  )
  assert.match(
    describeTerminal({ WEZTERM_PANE: '0', TERM_PROGRAM: 'Kaku', TERM_PROGRAM_VERSION: '0.27.0' }),
    /wezterm in Kaku 0\.27\.0.*tmux no.*ssh no/,
  )
})

test('inside tmux the version in TERM_PROGRAM_VERSION is tmux, not the terminal', () => {
  assert.match(
    describeTerminal({
      GHOSTTY_RESOURCES_DIR: '/x',
      TERM_PROGRAM: 'tmux',
      TERM_PROGRAM_VERSION: '3.5a',
      TMUX: '/tmp/tmux-501/default,1,0',
    }),
    /ghostty \(version unknown\).*tmux 3\.5a.*ssh no/,
  )
  assert.match(
    describeTerminal({
      TERM_PROGRAM: 'tmux',
      TERM_PROGRAM_VERSION: '3.6',
      TMUX: '/tmp/tmux-501/default,1,0',
      TTHEME_ADAPTER: 'warp',
    }),
    /warp \(version unknown\).*tmux 3\.6.*ssh no/,
  )
  assert.match(
    describeTerminal({ TERM_PROGRAM: 'tmux', TMUX: '/tmp/tmux-501/default,1,0', TTHEME_ADAPTER: 'constructor' }),
    /unknown.*tmux yes.*ssh no/,
  )
})

test('Konsole spells its version out of KONSOLE_VERSION', () => {
  assert.match(describeTerminal({ KONSOLE_VERSION: '261200' }), /konsole 26\.12\.0.*tmux no.*ssh no/)
})

test('a terminal older than the oldest version ttheme supports says so, and one on it, newer or of unknown version does not', () => {
  const old = (env: Record<string, string>) => describeTerminal(env).includes('older than')
  const warp = (version: string) => old({ TERM_PROGRAM: 'WarpTerminal', TERM_PROGRAM_VERSION: version })
  assert.equal(old({ KONSOLE_VERSION: '221203' }), true)
  assert.equal(old({ KONSOLE_VERSION: '260803' }), false)
  assert.equal(warp('v0.2025.12.16.08.18.stable_00'), true)
  assert.equal(warp('v0.2026.12.16.08.18.stable_00'), false)
  assert.equal(old({ TERM_PROGRAM: 'ghostty', TERM_PROGRAM_VERSION: '1.4.1-main+039bf5cdc' }), false)
  assert.equal(old({ TERM_PROGRAM: 'Apple_Terminal', TERM_PROGRAM_VERSION: '455.1' }), true)
  assert.equal(old({ TERM_PROGRAM: 'Apple_Terminal', TERM_PROGRAM_VERSION: '464' }), false)
  assert.equal(old({ KITTY_WINDOW_ID: '1' }), false)
})

test('an unknown terminal names its TERM_PROGRAM and an ssh session says so', () => {
  assert.match(
    describeTerminal({ TERM_PROGRAM: 'Hyper', SSH_TTY: '/dev/pts/0' }),
    /unknown \(TERM_PROGRAM=Hyper\).*tmux no.*ssh yes/,
  )
})

test('a shell in an editor’s terminal names the editor, not the terminal whose variables it inherited', () => {
  assert.match(
    describeTerminal({ NVIM: '/tmp/nvim.sock', TERM_PROGRAM: 'ghostty', GHOSTTY_RESOURCES_DIR: '/x' }),
    /editor \(nvim\).*tmux no.*ssh no/,
  )
})
