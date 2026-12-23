import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import {
  avatarOf,
  bannerSvg,
  gravatarSvg,
  inksOf,
  linkSvg,
  LOCKUP_BOX,
  lockupBody,
  MARK_BOX,
  markBody,
  onCursor,
  paletteSvg,
  repoSvg,
  socialSvg,
  svgOf,
  TILE_BOX,
  tileOf,
  WORDMARK_BOX,
  wordmarkBody,
  xBannerSvg,
} from '@/lib/brand-art'
import { fallback, themes } from '@/lib/builtin'
import { raster } from '@/lib/raster'
import { inMode } from '@/lib/themes'

const root = process.argv[2]

if (!root) throw new Error('mise run brand <dir>: name the checkout of ttheme-project/brand to draw into')

const kit = await raster()
const dark = inMode(fallback, 'dark')
const light = inMode(fallback, 'light')
const FADED = 0.6

const VARIANTS = [
  { name: 'color-on-dark', inks: inksOf(dark), word: dark.foreground, back: 1 },
  { name: 'color-on-light', inks: inksOf(light), word: light.foreground, back: 1 },
  { name: 'black', inks: ['#000000', '#000000', '#000000'], word: '#000000', back: FADED },
  { name: 'white', inks: ['#ffffff', '#ffffff', '#ffffff'], word: '#ffffff', back: FADED },
]

function put(path: string, data: string | Buffer) {
  const file = join(root as string, path)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, data)
}

function both(path: string, body: string, box: string, height: number) {
  const [, , width = 0, tall = 1] = box.split(' ').map(Number)
  put(`${path}.svg`, `${svgOf(body, box)}\n`)
  put(`${path}.png`, kit.png(svgOf(body, box, { width: Math.round((height * width) / tall), height })))
}

for (const { name, inks, word, back } of VARIANTS) {
  both(`mark/${name}/ttheme-mark-${name}`, markBody(inks, back), MARK_BOX, 512)
  both(`lockup/${name}/ttheme-lockup-${name}`, lockupBody(inks, word, back), LOCKUP_BOX, 256)
  both(`wordmark/${name}/ttheme-wordmark-${name}`, wordmarkBody(word), WORDMARK_BOX, 256)
}

const SQUARES = [
  { path: 'tile/ttheme-tile-dark', body: tileOf(dark) },
  { path: 'tile/ttheme-tile-light', body: tileOf(light) },
  { path: 'avatar/ttheme-avatar-cursor', body: onCursor(dark) },
  { path: 'avatar/ttheme-avatar-dark', body: avatarOf(dark.background, inksOf(dark)) },
]

for (const { path, body } of SQUARES) both(path, body, TILE_BOX, 512)

const LINKS = [
  { path: 'site', name: 'Site' },
  { path: 'browse', name: 'Browse' },
  { path: 'github', name: 'GitHub' },
  { path: 'discord', name: 'Discord' },
  { path: 'x', name: 'X' },
]

const REPOS = [
  { name: 'marketplace', line: 'The palettes that come with ttheme' },
  { name: 'aninames', line: 'Anime names in every language' },
  { name: 'brand', line: 'Logos, colors and pictures' },
]

const WORN = ['hatsune-miku', 'megurine-luka', 'akemi-homura', 'kita-ikuyo'].map((name) => {
  const theme = themes.find((each) => each.subject?.endsWith(`/${name}`))

  if (!theme) throw new Error(`no built-in palette is called ${name}`)

  return { path: `palette/ttheme-palette-${name}.png`, svg: paletteSvg(inMode(theme, 'dark')) }
})

const PICTURES = [
  ...WORN,
  { path: 'social/ttheme-banner-dark.png', svg: bannerSvg(kit, dark) },
  { path: 'social/ttheme-banner-light.png', svg: bannerSvg(kit, light) },
  { path: 'social/ttheme-social.png', svg: socialSvg(kit, dark) },
  { path: 'social/ttheme-x-banner.png', svg: xBannerSvg(kit, dark) },
  { path: 'social/ttheme-gravatar-header.png', svg: gravatarSvg(kit, dark) },
  ...LINKS.map(({ path, name }) => ({ path: `link/ttheme-link-${path}.png`, svg: linkSvg(kit, dark, name) })),
  ...REPOS.map(({ name, line }) => ({ path: `social/ttheme-repo-${name}.png`, svg: repoSvg(kit, dark, name, line) })),
]

for (const { path, svg } of PICTURES) put(path, kit.png(svg))
