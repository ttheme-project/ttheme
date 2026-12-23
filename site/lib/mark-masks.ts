import { CENTER, GLYPH, pathOf, type Point, pointsOf, STROKES, TILE } from '../../src/core/mark.ts'
import { need } from '../../src/core/need.ts'

type Stroke = (typeof STROKES)[number]

export const MOUTH_FRAMES = 36

const FRAME_GAP = 4

const FRAME = GLYPH.height + FRAME_GAP

const STRIP = FRAME * MOUTH_FRAMES - FRAME_GAP

const BOX = `${GLYPH.x} ${GLYPH.y} ${GLYPH.width} ${GLYPH.height}`

const EYE = STROKES.filter((stroke) => stroke.tone !== 0)

const MOUTH = need(
  STROKES.find((stroke) => stroke.tone === 0),
  "the mark's mouth",
)

const LOWER = need(EYE[0], "the mark's lower arm, drawn first")

const UPPER = need(EYE[1], "the mark's upper arm, drawn over the lower")

const percent = (value: number) => `${(value * 100).toFixed(2)}%`

function lifted([x, y]: Point, floor: number, share: number): Point {
  return [x, floor + (y - floor) * share]
}

function liftedOf(stroke: Stroke, share: number): Stroke {
  const floor = Math.max(...pointsOf(stroke).map(([, y]) => y))

  return {
    ...stroke,
    start: lifted(stroke.start, floor, share),
    steps: stroke.steps.map((step) =>
      'curve' in step
        ? {
            curve: [
              lifted(step.curve[0], floor, share),
              lifted(step.curve[1], floor, share),
              lifted(step.curve[2], floor, share),
            ] as const,
          }
        : { line: lifted(step.line, floor, share) },
    ),
  }
}

export function mouthAt(stroke: Stroke, share: number): string {
  return pathOf(liftedOf(stroke, share))
}

export function flatOf(stroke: Stroke): string {
  return mouthAt(stroke, 0)
}

export function springOf(css: string): number[] {
  const points = /--ease-spring:\s*linear\(([^)]*)\)/.exec(css)?.[1]?.split(',').map(Number) ?? []

  if (points.length < 2 || points.some(Number.isNaN))
    throw new Error('globals.css needs --ease-spring as linear() over even steps to pace the mark mouth')

  return points
}

function sampled(spring: readonly number[], along: number): number {
  const at = along * (spring.length - 1)
  const below = Math.floor(at)
  const from = spring[below] ?? 1

  return from + ((spring[below + 1] ?? from) - from) * (at - below)
}

function ink(stroke: Stroke, path = pathOf(stroke)): string {
  return `<path d='${path}' stroke-width='${stroke.width}'/>`
}

function maskOf(body: string, box = BOX): string {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='${box}' preserveAspectRatio='none' fill='none' stroke='#000' stroke-linecap='round' stroke-linejoin='round'>${body}</svg>`

  const encoded = encodeURIComponent(svg).replace(/['()]/g, (char) => `%${char.charCodeAt(0).toString(16)}`)

  return `url("data:image/svg+xml,${encoded}")`
}

function edges(stroke: Stroke): [number, number] {
  const xs = pointsOf(stroke).map(([x]) => x)

  return [Math.min(...xs) - stroke.width / 2, Math.max(...xs) + stroke.width / 2]
}

function rows(stroke: Stroke): [number, number] {
  const ys = pointsOf(stroke).map(([, y]) => y)

  return [Math.min(...ys) - stroke.width / 2, Math.max(...ys) + stroke.width / 2]
}

function mouthBox(mouth: Stroke, shares: readonly number[]): string[] {
  const [left, right] = edges(mouth)
  const top = Math.min(...shares.map((share) => rows(liftedOf(mouth, share))[0]))
  const bottom = rows(mouth)[1]
  const width = right - left
  const height = bottom - top
  const at = (frame: number) => percent((frame * FRAME + top - GLYPH.y) / (STRIP - height))

  return [
    `--mark-mouth-aspect:${(width / height).toFixed(4)}`,
    `--mark-mouth-size:${percent(GLYPH.width / width)} ${percent(STRIP / height)}`,
    `--mark-mouth-x:${percent((left - GLYPH.x) / (GLYPH.width - width))}`,
    `--mark-mouth-shut:${at(0)}`,
    `--mark-mouth-open:${at(shares.length - 1)}`,
  ]
}

function mouths(mouth: Stroke, shares: readonly number[]): string {
  const frames = shares.map(
    (share, frame) => `<g transform='translate(0 ${FRAME * frame})'>${ink(mouth, mouthAt(mouth, share))}</g>`,
  )

  return maskOf(frames.join(''), `${GLYPH.x} ${GLYPH.y} ${GLYPH.width} ${STRIP}`)
}

export function markMasks(spring: readonly number[]): string {
  const shares = Array.from({ length: MOUTH_FRAMES }, (_, frame) => sampled(spring, frame / (MOUTH_FRAMES - 1)))
  const eyeEdge = Math.max(edges(UPPER)[1], edges(LOWER)[1])
  const split = ((eyeEdge + edges(MOUTH)[0]) / 2 - GLYPH.x) / GLYPH.width
  const left = (32 + TILE * (GLYPH.x - CENTER[0])) / 64
  const top = (32 + TILE * (GLYPH.y - CENTER[1])) / 64
  const right = 1 - left - (TILE * GLYPH.width) / 64
  const bottom = 1 - top - (TILE * GLYPH.height) / 64

  const vars = [
    `--mark-low:${maskOf(ink(LOWER))}`,
    `--mark-up:${maskOf(ink(UPPER))}`,
    `--mark-face:${maskOf(ink(UPPER) + ink(MOUTH))}`,
    `--mark-eye:${maskOf(ink(LOWER) + ink(UPPER))}`,
    `--mark-mouths:${mouths(MOUTH, shares)}`,
    `--mark-frames:${percent(STRIP / GLYPH.height)}`,
    `--mark-steps:steps(${MOUTH_FRAMES}, jump-none)`,
    `--mark-split:${percent(split)}`,
    `--mark-inset:${[top, right, bottom, left].map(percent).join(' ')}`,
    `--mark-aspect:${(GLYPH.width / GLYPH.height).toFixed(4)}`,
    ...mouthBox(MOUTH, shares),
  ]

  return `:root{${vars.join(';')}}`
}
