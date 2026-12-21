import type { Terminal } from '../core/terminals.ts'
import { alacrittyFont } from './alacritty.ts'
import { ghosttyFont } from './ghostty.ts'
import { kittyFont } from './kitty.ts'
import type { At } from './types.ts'
import { weztermFont } from './wezterm.ts'

export function terminalFont(terminal: Terminal, at: At): string | undefined {
  if (terminal === 'ghostty') {
    return ghosttyFont(at)
  }

  if (terminal === 'kitty') {
    return kittyFont(at.configHome)
  }

  if (terminal === 'alacritty') {
    return alacrittyFont(at)
  }

  if (terminal === 'wezterm') {
    return weztermFont(at.configHome, at.home)
  }

  return undefined
}
