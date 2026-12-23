import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { bannerSvg, socialSvg } from '@/lib/brand-art'
import { fallback } from '@/lib/builtin'
import { linkChips } from '@/lib/link-chips'
import { raster } from '@/lib/raster'
import { inMode } from '@/lib/themes'

const out = join(process.argv[2] ?? '.', 'readme')

mkdirSync(out, { recursive: true })

const kit = await raster()

writeFileSync(join(out, 'banner-dark.png'), kit.png(bannerSvg(kit, inMode(fallback, 'dark'))))

writeFileSync(join(out, 'banner-light.png'), kit.png(bannerSvg(kit, inMode(fallback, 'light'))))

writeFileSync(join(out, 'social.png'), kit.png(socialSvg(kit, inMode(fallback, 'dark'))))

for (const mode of ['dark', 'light'] as const) {
  for (const { name, svg } of linkChips(kit, inMode(fallback, mode), mode === 'dark')) {
    writeFileSync(join(out, `link-${name}-${mode}.png`), kit.png(svg))
  }
}
