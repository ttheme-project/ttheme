import { copyFileSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import subsetFont from 'subset-font'
import { SHOT_FONTS, SHOT_WASM } from '../../src/pictures/shot.ts'

const [out = 'bin'] = process.argv.slice(2)
const require = createRequire(import.meta.url)
const fonts = join(import.meta.dirname, '..', '..', 'site', 'app', 'fonts')

const every = Array.from({ length: 0xffff - 0x20 }, (_, at) => String.fromCodePoint(0x20 + at))
  .filter((char) => !/\p{Surrogate}/u.test(char))
  .join('')

copyFileSync(require.resolve('@resvg/resvg-wasm/index_bg.wasm'), join(out, SHOT_WASM))

for (const [file, face] of [
  [SHOT_FONTS[0], 'JetBrainsMono-Regular.woff2'],
  [SHOT_FONTS[1], 'JetBrainsMono-Bold.woff2'],
] as const) {
  writeFileSync(join(out, file), await subsetFont(readFileSync(join(fonts, face)), every, { targetFormat: 'sfnt' }))
}
