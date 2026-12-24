import type { Raster } from '@/lib/raster'
import type { Theme } from '@/lib/themes'
import { INK, wordmarkSvg } from '@/lib/wordmark'
import { GLYPH, glyphSvg, marksOf } from '../../src/core/mark.ts'
import { mixOk } from '../../src/core/oklab.ts'

const xml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const TAGLINE = 'Character terminal palettes'

const SLOPE = 0.7

const WORD_TOP = -714

function inksOf(theme: Theme): string[] {
  return marksOf(theme.background, theme.foreground, theme.cursor, theme.selectionBackground)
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
