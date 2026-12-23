import { siDiscord, type SimpleIcon, siX } from 'simple-icons'
import type { Raster } from '@/lib/raster'
import type { Theme } from '@/lib/themes'
import { GLYPH, glyphSvg } from '../../src/core/mark.ts'
import { mixOk } from '../../src/core/oklab.ts'

const HEIGHT = 42

const RADIUS = 10

const MIDDLE = HEIGHT / 2

const BEND = 0.7 * MIDDLE

const SIZE = 15.5

const GAP = 6

const SCALE = 3

const BLURPLE = '#5865f2'

interface Slice {
  name: string
  svg: string
}

function logo(icon: SimpleIcon, x: number, size: number, ink: string): string {
  return `<path transform="translate(${x} ${MIDDLE - size / 2}) scale(${size / 24})" d="${icon.path}" fill="${ink}"/>`
}

export function linkChips(kit: Raster, theme: Theme, dark: boolean): Slice[] {
  const { display, ui } = kit.family
  const baseline = MIDDLE + 0.5 + SIZE * 0.35

  const word = (label: string, x: number, family: string, weight: number, fill: string) => {
    const ink = kit.ink(label, family, SIZE, weight, 0)

    return {
      end: x + ink.width,
      svg: `<text x="${x - ink.x}" y="${baseline}" font-family="${family}" font-size="${SIZE}" font-weight="${weight}" fill="${fill}">${label}</text>`,
    }
  }

  const scale = MIDDLE / 1.4 / GLYPH.height
  const inks = [theme.background, mixOk(theme.background, theme.cursor, 0.48), theme.background]

  const mark = glyphSvg(
    inks,
    `translate(15 ${MIDDLE + 0.5 - (GLYPH.height * scale) / 2}) scale(${scale}) translate(${-GLYPH.x} ${-GLYPH.y})`,
  )

  const site = word('ttheme.dev', 15 + GLYPH.width * scale + GAP, display, 900, theme.background)
  const bend = Math.ceil(site.end + 7)
  const discordAt = bend + BEND + 13
  const discord = word('Discord', discordAt + 20 + GAP, ui, 500, theme.foreground)
  const xAt = discord.end + 22
  const width = Math.ceil(xAt + 15.5 + 17)

  const row = [
    `<rect width="${width}" height="${HEIGHT}" rx="${RADIUS}" fill="${mixOk(theme.background, theme.foreground, dark ? 0.17 : 0.09)}"/>`,
    `<path d="M${RADIUS} ${HEIGHT}A${RADIUS} ${RADIUS} 0 0 1 0 ${HEIGHT - RADIUS}V${RADIUS}A${RADIUS} ${RADIUS} 0 0 1 ${RADIUS} 0H${bend}L${bend + BEND} ${MIDDLE}L${bend} ${HEIGHT}Z" fill="${theme.cursor}"/>`,
    mark,
    site.svg,
    logo(siDiscord, discordAt, 20, BLURPLE),
    discord.svg,
    logo(siX, xAt, 15.5, dark ? '#ffffff' : '#000000'),
  ].join('')

  const cuts = [0, Math.round(discordAt - 6), Math.round(discord.end + 11), width]

  return ['site', 'discord', 'x'].map((name, index) => {
    const from = cuts[index] ?? 0
    const wide = (cuts[index + 1] ?? width) - from

    return {
      name,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${wide * SCALE}" height="${HEIGHT * SCALE}" viewBox="${from} 0 ${wide} ${HEIGHT}">${row}</svg>`,
    }
  })
}
