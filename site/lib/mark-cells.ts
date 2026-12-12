import { GLYPH, type Point, pointsOf, STROKES } from '../../src/core/mark.ts'

export type Tone = 0 | 1 | 2

export interface MarkCell {
  span: number
  up?: Tone
  down?: Tone
}

type Pixel = Tone | undefined

const SOLID = 0.45

const HALF_CELL = 0.6 / 0.66

function reaches(points: readonly Point[], u: number, v: number, reach: number): boolean {
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1] ?? [0, 0]
    const [bx, by] = points[i] ?? [0, 0]
    const dx = bx - ax
    const dy = by - ay
    const along = dx * dx + dy * dy
    const t = along ? Math.min(1, Math.max(0, ((u - ax) * dx + (v - ay) * dy) / along)) : 0

    if (Math.hypot(ax + dx * t - u, ay + dy * t - v) <= reach) return true
  }

  return false
}

function pixelsOf(cols: number, height: number, widths: Partial<Record<Tone, number>>): Pixel[][] {
  const lines = STROKES.map((stroke) => ({
    points: pointsOf(stroke),
    reach: (widths[stroke.tone] ?? stroke.width) / 2,
    tone: stroke.tone,
  }))

  const across = cols * HALF_CELL
  const scale = Math.min(height / GLYPH.height, across / GLYPH.width)
  const mouth = lines.find((line) => line.tone === 0)?.points.map(([x]) => x) ?? [GLYPH.x]
  const middle = ((Math.min(...mouth) + Math.max(...mouth)) / 2 - GLYPH.x) * scale
  const centered = (across - GLYPH.width * scale) / 2
  const column = (middle + centered) / HALF_CELL
  const left = centered + (Math.floor(column) + 0.5 - column) * HALF_CELL
  const top = (height - GLYPH.height * scale) / 2

  return Array.from({ length: height }, (_, y) =>
    Array.from({ length: cols }, (_, x): Pixel => {
      const hits = [0, 0, 0]

      for (let j = 0; j < 4; j++) {
        for (let i = 0; i < 4; i++) {
          const u = GLYPH.x + ((x + (i + 0.5) / 4) * HALF_CELL - left) / scale
          const v = GLYPH.y + (y + (j + 0.5) / 4 - top) / scale
          const tone = lines.findLast((line) => reaches(line.points, u, v, line.reach))?.tone

          if (tone !== undefined) hits[tone] = (hits[tone] ?? 0) + 1
        }
      }

      const most = Math.max(...hits)

      if (hits.reduce((sum, count) => sum + count, 0) / 16 < SOLID) return undefined

      return hits[1] === most ? 1 : hits[2] === most ? 2 : 0
    }),
  )
}

function runsOf(pairs: readonly (readonly [Pixel, Pixel])[]): MarkCell[] {
  const cells: MarkCell[] = []

  for (const [up, down] of pairs) {
    const last = cells.at(-1)

    if (last && last.up === up && last.down === down) last.span++
    else cells.push({ span: 1, ...(up === undefined ? {} : { up }), ...(down === undefined ? {} : { down }) })
  }

  while (cells.length > 0 && cells.at(-1)?.up === undefined && cells.at(-1)?.down === undefined) cells.pop()

  return cells
}

export function markCells(rows: number, widths: Partial<Record<Tone, number>> = {}): MarkCell[][] {
  const height = rows * 2
  const cols = Math.ceil((height * GLYPH.width) / GLYPH.height / HALF_CELL)
  const pixels = pixelsOf(cols, height, widths)

  const pairs = Array.from({ length: rows }, (_, row) =>
    Array.from({ length: cols }, (_, x) => [pixels[row * 2]?.[x], pixels[row * 2 + 1]?.[x]] as const),
  )

  const lead = Math.min(
    ...pairs
      .map((line) => line.findIndex(([up, down]) => up !== undefined || down !== undefined))
      .filter((at) => at >= 0),
  )

  return pairs.map((line) => runsOf(line.slice(lead)))
}

export function cellsWidth(lines: readonly MarkCell[][]): number {
  return Math.max(...lines.map((line) => line.reduce((sum, cell) => sum + cell.span, 0)))
}
