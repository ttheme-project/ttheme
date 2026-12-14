import type { Raster } from '@/lib/raster'
import type { Theme } from '@/lib/themes'
import { INK, WORDMARK, wordmarkSvg } from '@/lib/wordmark'
import { APP, CENTER, GLYPH, glyphSvg, marksOf, pathOf, STROKES, tileBody } from '../../src/core/mark.ts'
import { mixOk } from '../../src/core/oklab.ts'

const xml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const TAGLINE = 'Character terminal palettes'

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

function lockupAt(theme: Theme, size: number, middle: number, baseline: number) {
  const height = size * MARK_EM
  const scale = height / GLYPH.height
  const gap = size * GAP_EM
  const width = (INK.width * size) / 1000
  const left = middle - (GLYPH.width * scale + gap + width) / 2
  const top = baseline - size * GAP_EM - height / 2
  const glyph = glyphSvg(inksOf(theme), `translate(${left} ${top}) scale(${scale}) translate(${-GLYPH.x} ${-GLYPH.y})`)

  return `${glyph}${wordmarkSvg(left + GLYPH.width * scale + gap, baseline, size, theme.foreground)}`
}

function ground(theme: Theme, width: number, height: number, radius: number) {
  return `<rect width="${width}" height="${height}" rx="${radius}" fill="${theme.background}"/>`
}

export function bannerSvg(theme: Theme): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="320" viewBox="0 0 1280 320">${ground(theme, 1280, 320, 22)}${lockupAt(theme, 104, 640, 160 + 104 * GAP_EM)}</svg>`
}

export function socialSvg(kit: Raster, theme: Theme, leads: Theme[]): string {
  const row = leads.length * 64 + (leads.length - 1) * 16

  const tiles = leads.map((lead, index) => {
    const hair = mixOk(lead.background, lead.foreground, 0.22)

    return `<g transform="translate(${640 - row / 2 + index * 80} 436)">${tileBody(lead.background, hair, inksOf(lead), 1)}</g>`
  })

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="640" viewBox="0 0 1280 640">${ground(theme, 1280, 640, 0)}${lockupAt(theme, 128, 640, 250 + 128 * GAP_EM)}<text x="640" y="362" text-anchor="middle" font-family="${kit.family.ui}" font-size="26" font-weight="500" fill="${mixOk(theme.background, theme.foreground, 0.82)}">${xml(TAGLINE)}</text>${tiles.join('')}</svg>`
}

export function xBannerSvg(kit: Raster, theme: Theme): string {
  const field = `<rect width="1500" height="500" fill="${theme.cursor}"/><path d="M0 0H560L735 250L560 500H0Z" fill="${theme.background}"/>`
  const mark = glyphSvg(inksOf(theme), 'translate(82.1 49.1) scale(5.41)')
  const word = wordmarkSvg(840, 300, 172, theme.background)
  const line = `<text x="846" y="370" font-family="${kit.family.ui}" font-size="30" font-weight="500" fill="${mixOk(theme.cursor, theme.background, 0.75)}">in your terminal</text>`

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="500" viewBox="0 0 1500 500">${field}${mark}${word}${line}</svg>`
}
