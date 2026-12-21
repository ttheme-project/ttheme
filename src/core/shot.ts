import { type Hex, mix } from './color.ts'
import { marksOf, pathOf, STROKES } from './mark.ts'
import { sceneAt, sceneParts } from './scenes.ts'

export interface ShotColors {
  background: Hex
  foreground: Hex
  cursor: Hex
  selection: Hex
  ansi: readonly Hex[]
}

interface Box {
  x: number
  y: number
  w: number
  h: number
}

export interface ShotLayout {
  width: number
  height: number
  window: Box
  body: Box
  bar: number
  radius: number
  scale: number
}

export interface Shot {
  title: string
  colors: ShotColors
  layout: ShotLayout
  family: string
  advance: number
  picture?: string
}

const WIDE = 1600
const SHELL = 0
const SHADOW_STOPS = 12
const SHADOW_REACH = 3

export function shotLayout(width: number, height: number): ShotLayout {
  const scale = width / WIDE
  const pad = Math.round(56 * scale)
  const foot = Math.round(20 * scale)
  const bar = Math.round(48 * scale)
  const window = { x: pad, y: pad, w: width - 2 * pad, h: height - 2 * pad - foot }

  return {
    width,
    height,
    window,
    body: { x: window.x, y: window.y + bar, w: window.w, h: window.h - bar },
    bar,
    radius: Math.round(20 * scale),
    scale,
  }
}

function escaped(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}

interface Ink {
  fill: Hex
  weight: number
  back?: Hex
}

function inkOf(role: string, colors: ShotColors): Ink {
  const { background, foreground, cursor, selection, ansi } = colors

  if (role === 'd') {
    return { fill: mix(foreground, background, 0.45), weight: 400 }
  }

  if (role === 'b') {
    return { fill: foreground, weight: 700 }
  }

  if (role === 's') {
    return { fill: foreground, weight: 400, back: selection }
  }

  if (role === 'c') {
    return { fill: background, weight: 400, back: cursor }
  }

  const slot = /^([BK]?)(\d+)$/.exec(role)

  if (!slot) {
    return { fill: foreground, weight: 400 }
  }

  const color = ansi[Number(slot[2])] ?? foreground

  return slot[1] === 'K'
    ? { fill: ansi[0] ?? background, weight: 400, back: color }
    : { fill: color, weight: slot[1] === 'B' ? 700 : 400 }
}

function rowsOf(shot: Shot): string {
  const { colors, layout, advance } = shot
  const { body, scale } = layout
  const scene = sceneAt(SHELL).lines
  const top = 34 * scale
  const line = Math.min(32 * scale, (body.h - top) / (scene.length + 4.2))
  const size = line * 0.69
  const cell = size * advance
  const left = body.x + 36 * scale
  const columns = Math.floor((body.w - 2 * 36 * scale) / cell)
  let y = body.y + top
  let rows = `<text x="${left}" y="${y + size}" font-size="${size}" font-weight="700" fill="${colors.foreground}">${escaped(shot.title)}</text>`

  y += line * 1.5

  for (let i = 0; i < 8; i++) {
    const x = left + i * cell * 5
    const half = line / 2
    rows += `<rect x="${x}" y="${y}" width="${cell * 4}" height="${half}" fill="${colors.ansi[i] ?? colors.foreground}"/>`
    rows += `<rect x="${x}" y="${y + half}" width="${cell * 4}" height="${half}" fill="${colors.ansi[i + 8] ?? colors.foreground}"/>`
  }

  y += line * 1.7

  for (const text of scene) {
    const parts = sceneParts(text, columns)

    if (!parts) {
      continue
    }

    let column = 0
    let backs = ''
    let glyphs = ''

    for (const [run, role] of parts) {
      const ink = inkOf(role, colors)
      const chars = Array.from(run)

      if (ink.back) {
        backs += `<rect x="${left + column * cell}" y="${y + line * 0.12}" width="${chars.length * cell}" height="${line}" fill="${ink.back}"/>`
      }

      for (const [i, char] of chars.entries()) {
        if (char !== ' ') {
          glyphs += `<tspan x="${(left + (column + i) * cell).toFixed(2)}" fill="${ink.fill}" font-weight="${ink.weight}">${escaped(char)}</tspan>`
        }
      }

      column += chars.length
    }

    rows += `${backs}<text y="${y + size + line * 0.19}" font-size="${size}">${glyphs}</text>`
    y += line
  }

  return rows
}

function cornered({ x, y, w, h }: Box, r: number): string {
  return `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`
}

export function advanceSvg(family: string, count: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="40"><text x="0" y="30" font-family="${escaped(family)}" font-size="10">${'0'.repeat(count)}</text></svg>`
}

function normal(x: number): number {
  const t = 1 / (1 + (0.3275911 * Math.abs(x)) / Math.SQRT2)
  const tail = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))))
  const half = 0.5 * tail * Math.exp(-(x * x) / 2)

  return x >= 0 ? 1 - half : half
}

function fade(id: string, along: 'x' | 'y', inward: boolean, stop: (share: number) => string): string {
  const end = along === 'x' ? 'x2="1" y2="0"' : 'x2="0" y2="1"'

  const stops = Array.from({ length: SHADOW_STOPS + 1 }, (_, i) => {
    const at = i / SHADOW_STOPS
    const share = normal(SHADOW_REACH * (2 * (inward ? at : 1 - at) - 1))

    return `<stop offset="${at.toFixed(3)}" ${stop(share)}/>`
  }).join('')

  return `<linearGradient id="${id}" x1="0" y1="0" ${end}>${stops}</linearGradient>`
}

interface Shadow {
  defs: string
  body: string
}

function shadowOf({ window, scale }: ShotLayout): Shadow {
  const reach = SHADOW_REACH * 22 * scale
  const lift = window.y + 16 * scale
  const x0 = Math.round(window.x - reach)
  const x1 = Math.round(window.x + reach)
  const x2 = Math.round(window.x + window.w - reach)
  const x3 = Math.round(window.x + window.w + reach)
  const y0 = Math.round(lift - reach)
  const y1 = Math.round(lift + reach)
  const y2 = Math.round(lift + window.h - reach)
  const y3 = Math.round(lift + window.h + reach)
  const opacity = 0.5
  const alpha = (share: number) => `stop-color="#000" stop-opacity="${(opacity * share).toFixed(4)}"`
  const light = (share: number) => `stop-color="rgb(${new Array(3).fill(Math.round(255 * share)).join(',')})"`

  const defs = [
    fade('shadow-t', 'y', true, alpha),
    fade('shadow-b', 'y', false, alpha),
    fade('shadow-l', 'x', true, alpha),
    fade('shadow-r', 'x', false, alpha),
    fade('shadow-ml', 'x', true, light),
    fade('shadow-mr', 'x', false, light),
    `<mask id="shadow-cl" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#shadow-ml)"/></mask>`,
    `<mask id="shadow-cr" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#shadow-mr)"/></mask>`,
  ].join('')

  const rect = (x: number, y: number, w: number, h: number, fill: string, mask = '') =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${fill})"${mask ? ` mask="url(#${mask})"` : ''}/>`

  const body = [
    rect(x1, y0, x2 - x1, y1 - y0, 'shadow-t'),
    rect(x1, y2, x2 - x1, y3 - y2, 'shadow-b'),
    rect(x0, y1, x1 - x0, y2 - y1, 'shadow-l'),
    rect(x2, y1, x3 - x2, y2 - y1, 'shadow-r'),
    rect(x0, y0, x1 - x0, y1 - y0, 'shadow-t', 'shadow-cl'),
    rect(x2, y0, x3 - x2, y1 - y0, 'shadow-t', 'shadow-cr'),
    rect(x0, y2, x1 - x0, y3 - y2, 'shadow-b', 'shadow-cl'),
    rect(x2, y2, x3 - x2, y3 - y2, 'shadow-b', 'shadow-cr'),
  ].join('')

  return { defs, body }
}

export function shotSvg(shot: Shot): string {
  const { colors, layout, picture } = shot
  const { width, height, window, body, bar, radius, scale } = layout
  const { background, foreground, cursor, selection } = colors
  const ground = mix(selection, cursor, 0.35)
  const inks = marksOf(ground, foreground, cursor, selection)
  const outline = cornered(window, radius)
  const shadow = shadowOf(layout)

  const lights = ['#ff5f57', '#febc2e', '#28c840']
    .map(
      (fill, i) =>
        `<circle cx="${window.x + (28 + i * 24) * scale}" cy="${window.y + bar / 2}" r="${7 * scale}" fill="${fill}"/>`,
    )
    .join('')

  const mark = STROKES.map(
    (stroke) =>
      `<path d="${pathOf(stroke)}" fill="none" stroke="${inks[stroke.tone]}" stroke-width="${stroke.width}" stroke-linecap="round" stroke-linejoin="round"/>`,
  ).join('')

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="${escaped(shot.family)}">`,
    `<defs><clipPath id="window"><path d="${outline}"/></clipPath>${shadow.defs}</defs>`,
    `<rect width="${width}" height="${height}" fill="${ground}"/>`,
    shadow.body,
    `<path d="${outline}" fill="${background}"/>`,
    '<g clip-path="url(#window)">',
    picture
      ? `<image x="${body.x}" y="${body.y}" width="${body.w}" height="${body.h}" preserveAspectRatio="none" xlink:href="${picture}"/>`
      : '',
    `<rect x="${window.x}" y="${window.y}" width="${window.w}" height="${bar}" fill="${mix(background, foreground, 0.06)}"/>`,
    lights,
    `<text x="${window.x + window.w / 2}" y="${window.y + bar / 2 + 6 * scale}" text-anchor="middle" font-size="${16 * scale}" fill="${mix(foreground, background, 0.4)}">${escaped(shot.title)} — zsh</text>`,
    rowsOf(shot),
    '</g>',
    `<path d="${outline}" fill="none" stroke="${mix(foreground, background, 0.8)}" stroke-width="${Math.max(1, scale)}"/>`,
    `<g transform="translate(${width - window.x - 118 * scale} ${height - 46 * scale}) scale(${0.55 * scale})">${mark}</g>`,
    `<text x="${width - window.x}" y="${height - 20 * scale}" text-anchor="end" font-size="${20 * scale}" font-weight="700" fill="${foreground}">ttheme</text>`,
    '</svg>',
  ].join('')
}
