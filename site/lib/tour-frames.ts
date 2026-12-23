import { CAST } from '@/lib/lead-cast'
import { filmOf, type Packed, type Rect, type TourData, type TourFrame } from '@/lib/tour'
import { CHAPTERS } from '@/lib/tour-chapters'
import captured from '@/tour.json' with { type: 'json' }

type Raw = readonly (string | number)[]

interface Captured {
  lines: readonly (readonly Raw[])[]
  thumb?: readonly number[]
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

function frameOf({ lines, thumb }: Captured): TourFrame {
  const rect = rectOf(thumb)

  return { lines: lines.map((runs) => runs.map(runOf)), ...(rect ? { thumb: rect } : {}) }
}

function told(data: TourData): TourData {
  for (const { name: home } of CAST)
    for (const near of [false, true])
      for (const mode of ['dark', 'light'] as const)
        for (const at of CHAPTERS.keys())
          for (const { worn, tab } of filmOf(at, data, { home, near, mode }).shots)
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
