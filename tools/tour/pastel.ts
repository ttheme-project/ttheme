import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { draftOf, paletteToml } from '../../src/core/draft.ts'
import { marketplaceToml } from '../../src/core/scaffold.ts'
import { MARKETPLACE_FILE } from '../../src/core/theme.ts'
import { readAvailable } from '../../src/store/available.ts'
import { writeOwnIn } from '../../src/store/local.ts'
import { homesOf } from '../../src/store/paths.ts'

const NAMES = [
  'blueberry',
  'cotton-candy',
  'honey',
  'lavender',
  'lemon',
  'matcha',
  'melon-soda',
  'mint',
  'peach',
  'ramune',
  'strawberry-milk',
  'taro',
]

const [dir = ''] = process.argv.slice(2)
const { palettes } = readAvailable(homesOf())
const apart = Math.floor(palettes.length / NAMES.length)

mkdirSync(dir, { recursive: true })

writeFileSync(join(dir, MARKETPLACE_FILE), marketplaceToml({ owner: 'alice', name: 'pastel' }))

for (const [at, name] of NAMES.entries()) {
  const palette = palettes[at * apart]

  if (!palette) throw new Error(`only ${palettes.length} palettes to color ${NAMES.length} from`)
  const { background, foreground, cursor, selection, ansi, other } = draftOf(palette)
  writeOwnIn(
    dir,
    name,
    paletteToml({ name, background, foreground, cursor, selection, ansi, ...(other ? { other } : {}) }),
  )
}
