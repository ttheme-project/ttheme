import { STICKER_CREDITS } from '../../site/lib/lead-cast.ts'
import { toneFor } from '../../src/core/backdrop-tone.ts'
import type { Rgba } from '../../src/core/png.ts'
import { slugOf } from '../../src/core/theme.ts'
import { installBackdrop } from '../../src/pictures/backdrop.ts'
import { colorsOf, type Original } from '../../src/pictures/store.ts'
import { find, readAvailable } from '../../src/store/available.ts'
import { homesOf } from '../../src/store/paths.ts'

const WINDOW = { width: 1600, height: 900 }

const STICKER = { width: 141, height: 76 }

const names = process.argv.slice(2)
const homes = homesOf()
const { palettes } = readAvailable(homes)

function figure(): Rgba {
  const { width, height } = STICKER
  const data = new Uint8Array(width * height * 4)

  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const inside = ((x - width * 0.64) / (width * 0.32)) ** 2 + ((y - height / 2) / (height * 0.48)) ** 2 < 1
      data.set([226, 226, 226, inside ? 255 : 0], (y * width + x) * 4)
    }

  return { width, height, data }
}

function sourceOf(name: string, id: number): Original {
  const credit = STICKER_CREDITS.find((one) => one.name === name)
  const artist = credit?.namedOnLanding ? (credit.artist ?? credit.handle.replace(/^@/, '')) : undefined

  return {
    site: 'local',
    id,
    ext: 'png',
    bytes: new Uint8Array([id]),
    ...(credit && artist ? { artist: [artist], profiles: { [artist]: [credit.profile] } } : {}),
    ...(credit?.post ? { source: credit.post } : {}),
  }
}

for (const [at, name] of names.entries()) {
  const palette = find(palettes, name)
  const colors = colorsOf(palette)
  const tone = toneFor(colors, palette.backdrop?.slot ?? 'cursor')
  installBackdrop(homes.dataHome, colors, tone, figure(), sourceOf(slugOf(name), at + 1), WINDOW, 0, 'original', true)
}
