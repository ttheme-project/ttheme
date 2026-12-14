import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { bannerSvg, socialSvg } from '@/lib/brand-art'
import { fallback, themes } from '@/lib/builtin'
import { raster } from '@/lib/raster'
import { inMode } from '@/lib/themes'
import { leadsOf } from '@/lib/works'

const out = join(process.argv[2] ?? '.', 'readme')

mkdirSync(out, { recursive: true })

const kit = await raster()

const leads = leadsOf(themes)
  .slice(0, 9)
  .map((theme) => inMode(theme, 'dark'))

writeFileSync(join(out, 'banner-dark.png'), kit.png(bannerSvg(inMode(fallback, 'dark'))))

writeFileSync(join(out, 'banner-light.png'), kit.png(bannerSvg(inMode(fallback, 'light'))))

writeFileSync(join(out, 'social.png'), kit.png(socialSvg(kit, inMode(fallback, 'dark'), leads)))
