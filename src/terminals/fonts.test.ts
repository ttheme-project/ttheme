import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { homesOf } from '../store/paths.ts'
import { terminalFont } from './fonts.ts'
import type { At } from './types.ts'

function home(files: Record<string, string>): At {
  const root = mkdtempSync(join(tmpdir(), 'ttheme-fonts-'))

  for (const [path, text] of Object.entries(files)) {
    const file = join(root, path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, text)
  }

  return { ...homesOf({}, root), home: root }
}

test('kitty finds the font a config sets in a file it includes', () => {
  const at = home({
    '.config/kitty/kitty.conf': 'include fonts.conf\nglobinclude parts/*.conf\n',
    '.config/kitty/fonts.conf': 'font_family Plum Mono\n',
    '.config/kitty/parts/b.conf': 'font_family family="Quill Mono"\n',
  })

  assert.equal(terminalFont('kitty', at), 'Quill Mono')
})

test('Alacritty finds the font a config sets in a file it imports', () => {
  const at = home({
    '.config/alacritty/alacritty.toml': '[general]\nimport = ["~/.config/alacritty/font.toml"]\n',
    '.config/alacritty/font.toml': '[font.normal]\nfamily = "Plum Mono"\n',
  })

  assert.equal(terminalFont('alacritty', at), 'Plum Mono')
})

test('WezTerm reads the font a config sets, past fallbacks and comments', () => {
  const at = home({
    '.config/wezterm/wezterm.lua': [
      "-- config.font = wezterm.font 'Old Mono'",
      "config.font = wezterm.font_with_fallback { { family = 'Quill Mono', weight = 'Medium' }, 'Plum Mono' }",
      "config.font_rules = { { italic = true, font = wezterm.font('Slant Mono', { italic = true }) } }",
      "config.font = wezterm.font_with_fallback { { family = 'Quill Mono' } }",
    ].join('\n'),
  })

  assert.equal(terminalFont('wezterm', at), 'Quill Mono')
})
