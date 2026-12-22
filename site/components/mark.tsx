import { flatOf } from '@/lib/mark-masks'
import { GLYPH, pathOf, pointsOf, STROKES } from '../../src/core/mark.ts'

const BOX = `${GLYPH.x} ${GLYPH.y} ${GLYPH.width} ${GLYPH.height}`

type Stroke = (typeof STROKES)[number]

const EYE = STROKES.filter((stroke) => stroke.tone !== 0)

const EYE_EDGE = Math.max(...EYE.flatMap((stroke) => pointsOf(stroke).map(([x]) => x + stroke.width / 2)))

const EYE_BOX = `${GLYPH.x} ${GLYPH.y} ${EYE_EDGE - GLYPH.x} ${GLYPH.height}`

const percent = (value: number) => `${(value * 100).toFixed(3)}%`

function spotOf(stroke: Stroke): string {
  const points = pointsOf(stroke)
  const xs = points.map(([x]) => x)
  const ys = points.map(([, y]) => y)
  const half = stroke.width / 2
  const across = (x: number) => percent((x - GLYPH.x) / GLYPH.width)
  const down = (y: number) => percent((y - GLYPH.y) / GLYPH.height)

  return [
    `--mouth-left:${across(Math.min(...xs) - half)}`,
    `--mouth-right:${across(Math.max(...xs) + half)}`,
    `--mouth-top:${down(Math.min(...ys) - half)}`,
    `--mouth-line:${down(Math.max(...ys))}`,
  ].join(';')
}

const MOUTH = STROKES.find((stroke) => stroke.tone === 0)

const MARK_EM = 0.75

const MARK_DROP_EM = 0.03

function restOf(stroke: Stroke): string {
  const points = pointsOf(stroke)
  const xs = points.map(([x]) => x)
  const half = stroke.width / 2
  const em = (value: number) => ((value / GLYPH.height) * MARK_EM).toFixed(4)
  const line = Math.max(...points.map(([, y]) => y)) - GLYPH.y - GLYPH.height / 2

  return [
    `--mouth-from:${em(Math.min(...xs) - half - GLYPH.x)}`,
    `--mouth-to:${em(Math.max(...xs) + half - GLYPH.x)}`,
    `--mouth-line:${(Number(em(line)) + MARK_DROP_EM).toFixed(4)}`,
  ].join(';')
}

export const MOUTH_REST = MOUTH ? restOf(MOUTH) : undefined

function Ink({ stroke, mouth = false }: { stroke: Stroke; mouth?: boolean }) {
  const moving = mouth && stroke.tone === 0

  return (
    <path
      d={pathOf(stroke)}
      stroke={`var(--mark${stroke.tone})`}
      stroke-width={String(stroke.width)}
      data-mouth-path={moving ? '' : undefined}
      style={moving ? `--flat:path("${flatOf(stroke)}")` : undefined}
    />
  )
}

export function Mark({ mouth = false }: { mouth?: boolean } = {}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={BOX}
      fill="none"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      data-slot="mark"
    >
      {STROKES.map((stroke) => (
        <Ink stroke={stroke} mouth={mouth} />
      ))}
    </svg>
  )
}

export function MouthSpot() {
  return MOUTH ? <mark-mouth style={spotOf(MOUTH)} /> : null
}

export function Eye({ class: className }: { class?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={EYE_BOX}
      fill="none"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      data-slot="eye"
      class={className}
    >
      {EYE.map((stroke) => (
        <Ink stroke={stroke} />
      ))}
    </svg>
  )
}
