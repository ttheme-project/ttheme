import type { Raster } from '@/lib/raster'
import type { Theme } from '@/lib/themes'
import { INK, WORDMARK, wordmarkSvg } from '@/lib/wordmark'
import { APP, CENTER, GLYPH, glyphSvg, marksOf, pathOf, STROKES, tileBody } from '../../src/core/mark.ts'
import { mixOk } from '../../src/core/oklab.ts'

const xml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const TAGLINE = 'Character terminal palettes'

const SLOPE = 0.7

const BACK = STROKES.find((stroke) => stroke.tone !== 0)

const WORD_TOP = -714

const WORD_BOTTOM = 11

const MARK_EM = 0.75

const GAP_EM = 0.3

export function inksOf(theme: Theme): string[] {
  return marksOf(theme.background, theme.foreground, theme.cursor, theme.selectionBackground)
}

export function svgOf(body: string, box: string, size?: { width: number; height: number }): string {
  const sized = size ? ` width="${size.width}" height="${size.height}"` : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}"${sized}>${body}</svg>`
}

function glyphOf(inks: readonly string[], back: number, transform = ''): string {
  const paths = STROKES.map((stroke) => {
    const faded = stroke === BACK && back < 1 ? ` stroke-opacity="${back}"` : ''

    return `<path d="${pathOf(stroke)}" stroke="${inks[stroke.tone]}" stroke-width="${stroke.width}"${faded}/>`
  })

  const placed = transform ? ` transform="${transform}"` : ''

  return `<g fill="none" stroke-linecap="round" stroke-linejoin="round"${placed}>${paths.join('')}</g>`
}

export const MARK_BOX = `${GLYPH.x} ${GLYPH.y} ${GLYPH.width} ${GLYPH.height}`

export function markBody(inks: readonly string[], back = 1): string {
  return glyphOf(inks, back)
}

const MARK_SCALE = (MARK_EM * 1000) / GLYPH.height

const WORD_LEFT = GLYPH.width * MARK_SCALE + GAP_EM * 1000

const MARK_TOP = -GAP_EM * 1000 - (MARK_EM * 1000) / 2

const LOCKUP_BOTTOM = Math.max(WORD_BOTTOM, MARK_TOP + MARK_EM * 1000)

export const LOCKUP_BOX = `0 ${WORD_TOP} ${WORD_LEFT + INK.width} ${LOCKUP_BOTTOM - WORD_TOP}`

export function lockupBody(inks: readonly string[], word: string, back = 1): string {
  const mark = glyphOf(inks, back, `translate(0 ${MARK_TOP}) scale(${MARK_SCALE}) translate(${-GLYPH.x} ${-GLYPH.y})`)

  return `${mark}<path transform="translate(${WORD_LEFT - INK.x} 0)" d="${WORDMARK}" fill="${word}"/>`
}

export const WORDMARK_BOX = `${INK.x} ${WORD_TOP} ${INK.width} ${WORD_BOTTOM - WORD_TOP}`

export function wordmarkBody(word: string): string {
  return `<path d="${WORDMARK}" fill="${word}"/>`
}

export const TILE_BOX = '0 0 64 64'

export function tileOf(theme: Theme): string {
  return tileBody(theme.background, mixOk(theme.background, theme.foreground, 0.22), inksOf(theme))
}

export function avatarOf(ground: string, inks: readonly string[]): string {
  const placed = `translate(32 32) scale(${APP}) translate(${-CENTER[0]} ${-CENTER[1]})`

  return `<rect width="64" height="64" fill="${ground}"/>${glyphSvg(inks, placed)}`
}

export function onCursor(theme: Theme): string {
  const ink = theme.background

  return avatarOf(theme.cursor, [ink, mixOk(ink, theme.cursor, 0.4), ink])
}

interface Notch {
  width: number
  height: number
  ground: number
  mark?: number
  word: number
  lines: readonly string[]
  line: number
  gap: number
  inset?: number
  radius?: number
}

function fieldOf(theme: Theme, width: number, height: number, ground: number): string {
  const apex = ground + (SLOPE * height) / 2

  return `<rect width="${width}" height="${height}" fill="${theme.cursor}"/><path d="M0 0H${ground}L${apex} ${height / 2}L${ground} ${height}H0Z" fill="${theme.background}"/>`
}

function markIn(theme: Theme, size: number, x: number, y: number): string {
  const scale = size / GLYPH.height
  const placed = `translate(${x - (GLYPH.width * scale) / 2} ${y - size / 2}) scale(${scale}) translate(${-GLYPH.x} ${-GLYPH.y})`

  return glyphSvg(inksOf(theme), placed)
}

export function notchSvg(kit: Raster, theme: Theme, notch: Notch): string {
  const { width, height, ground, mark, word, lines, gap, inset, radius } = notch
  const depth = (SLOPE * height) / 2
  const apex = ground + depth
  const span = (INK.width * word) / 1000
  const left = inset === undefined ? (apex + width - span) / 2 : apex + inset

  const size = Math.min(
    notch.line,
    ...lines.map((line) => kit.fit(line, kit.family.ui, 500, width - 72 - left, notch.line)),
  )

  const cap = (-WORD_TOP * word) / 1000
  const step = size * 1.4
  const baseline = height / 2 - (cap + gap + (lines.length - 1) * step + size / 4) / 2 + cap
  const quiet = mixOk(theme.cursor, theme.background, 0.75)

  const glyph = mark === undefined ? '' : markIn(theme, mark, (ground + depth / 2) / 2, height / 2)

  const texts = lines.map((line, index) => {
    const x = left + word * 0.035 - kit.ink(line, kit.family.ui, size, 500, 0).x

    return `<text x="${x}" y="${baseline + gap + index * step}" font-family="${kit.family.ui}" font-size="${size}" font-weight="500" fill="${quiet}">${xml(line)}</text>`
  })

  const body = `${fieldOf(theme, width, height, ground)}${glyph}${wordmarkSvg(left, baseline, word, theme.background)}${texts.join('')}`

  const art = radius
    ? `<defs><clipPath id="edge"><rect width="${width}" height="${height}" rx="${radius}"/></clipPath></defs><g clip-path="url(#edge)">${body}</g>`
    : body

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${art}</svg>`
}

export function bannerSvg(kit: Raster, theme: Theme): string {
  return notchSvg(kit, theme, {
    width: 1280,
    height: 320,
    ground: 380,
    mark: 132,
    word: 128,
    lines: [TAGLINE],
    line: 24,
    gap: 50,
    radius: 22,
  })
}

export function socialSvg(kit: Raster, theme: Theme): string {
  return notchSvg(kit, theme, {
    width: 1280,
    height: 640,
    ground: 360,
    mark: 196,
    word: 140,
    lines: [TAGLINE],
    line: 30,
    gap: 70,
    inset: 134,
  })
}

export function xBannerSvg(kit: Raster, theme: Theme): string {
  const field = `<rect width="1500" height="500" fill="${theme.cursor}"/><path d="M0 0H560L735 250L560 500H0Z" fill="${theme.background}"/>`
  const mark = glyphSvg(inksOf(theme), 'translate(82.1 49.1) scale(5.41)')
  const word = wordmarkSvg(840, 300, 172, theme.background)
  const line = `<text x="846" y="370" font-family="${kit.family.ui}" font-size="30" font-weight="500" fill="${mixOk(theme.cursor, theme.background, 0.75)}">in your terminal</text>`

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="500" viewBox="0 0 1500 500">${field}${mark}${word}${line}</svg>`
}

export function gravatarSvg(kit: Raster, theme: Theme): string {
  return notchSvg(kit, theme, {
    width: 1280,
    height: 288,
    ground: 440,
    word: 116,
    lines: [TAGLINE],
    line: 24,
    gap: 46,
  })
}

interface Named {
  height: number
  ground: number
  mark: number
  name: string
  line?: string
}

function namedSvg(kit: Raster, theme: Theme, { height, ground, mark, name, line }: Named): string {
  const width = 1280
  const apex = ground + (SLOPE * height) / 2
  const room = width - apex
  const { display, ui } = kit.family
  const size = kit.fit(name, display, 900, room - 96, 150)
  const small = line === undefined ? 0 : kit.fit(line, ui, 500, room - 96, 30)
  const middle = apex + room / 2 - 16

  const centered = (text: string, family: string, weight: number, em: number, y: number, fill: string) => {
    const ink = kit.ink(text, family, em, weight, 0)

    return `<text x="${middle - ink.width / 2 - ink.x}" y="${y}" font-family="${family}" font-size="${em}" font-weight="${weight}" fill="${fill}">${xml(text)}</text>`
  }

  const baseline = height / 2 + size * 0.36 - small
  const title = centered(name, display, 900, size, baseline, theme.background)

  const under =
    line === undefined
      ? ''
      : centered(line, ui, 500, small, baseline + small * 2.4, mixOk(theme.cursor, theme.background, 0.75))

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${fieldOf(theme, width, height, ground)}${markIn(theme, mark, (ground + (apex - ground) / 2) / 2, height / 2)}${title}${under}</svg>`
}

export function linkSvg(kit: Raster, theme: Theme, name: string): string {
  return namedSvg(kit, theme, { height: 720, ground: 300, mark: 210, name })
}

export function repoSvg(kit: Raster, theme: Theme, name: string, line: string): string {
  return namedSvg(kit, theme, { height: 640, ground: 300, mark: 196, name, line })
}

export function paletteSvg(theme: Theme): string {
  const size = 1080

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${fieldOf(theme, size, size, 600)}${markIn(theme, 400, 420, size / 2)}</svg>`
}
