import pkg from '../../package.json' with { type: 'json' }
import { GATE_RULES } from '../core/contrast.ts'
import { type Bundle, paletteEntry } from '../core/manifest.ts'
import type { Theme } from '../core/theme.ts'
import { noPalettes } from '../messages/build.ts'

export function bundleOf(themes: Theme[]): Bundle {
  if (themes.length === 0) {
    throw new Error(noPalettes())
  }

  return {
    version: pkg.version,
    gate: GATE_RULES,
    palettes: themes.map((t) => paletteEntry(t)),
  }
}

export function bundleJson(bundle: Bundle): string {
  return `${JSON.stringify(bundle, null, 2)}\n`
}
