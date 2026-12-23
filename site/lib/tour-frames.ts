import { CAST } from '@/lib/lead-cast'
import { CHAPTERS, filmOf, type Packed, type Rect, type TourData, type TourFrame } from '@/lib/tour'
import captured from '@/tour.json' with { type: 'json' }

type Raw = readonly (string | number)[]

interface Captured {
  lines: readonly (readonly Raw[])[]
  thumb?: readonly number[]
  dial?: { row: number; rows: readonly (readonly Raw[])[] }
}

function runOf(raw: Raw): Packed {
  const [text, t, g, flags, ink, ground] = raw
  const run: Packed = [String(text), Number(t), Number(g), Number(flags)]

  if (raw.length > 4) run.push(String(ink ?? ''), String(ground ?? ''))

  return run
}

function rectOf(raw: readonly number[] | undefined): Rect | undefined {
  const [row, col, rows, cols] = raw ?? []

  return row === undefined || col === undefined || rows === undefined || cols === undefined
    ? undefined
    : [row, col, rows, cols]
}

const linesOf = (lines: Captured['lines']) => lines.map((runs) => runs.map(runOf))

function frameOf({ lines, thumb, dial }: Captured): TourFrame {
  const rect = rectOf(thumb)

  return {
    lines: linesOf(lines),
    ...(rect ? { thumb: rect } : {}),
    ...(dial ? { dial: { row: dial.row, rows: linesOf(dial.rows) } } : {}),
  }
}

function told(data: TourData): TourData {
  for (const near of [false, true])
    for (const mode of ['dark', 'light'] as const)
      for (const at of CHAPTERS.keys())
        for (const { worn, tab } of filmOf(at, data, { near, mode }).shots)
          for (const name of [worn, tab])
            if (!CAST.some((member) => member.name === name))
              throw new Error(`the landing's tour wears ${name}, which its cast no longer has`)

  return data
}

export const TOUR_DATA: TourData = told({
  frames: Object.fromEntries(
    Object.entries(captured.frames).map(([id, frame]): [string, TourFrame] => [id, frameOf(frame)]),
  ),
})
