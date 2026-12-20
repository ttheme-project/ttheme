import type { Packed, Rect, TourData, TourFrame } from '@/lib/tour'
import captured from '@/tour.json' with { type: 'json' }

interface Captured {
  pal: string | null
  lines: readonly (readonly (readonly (string | number)[])[])[]
  thumb?: readonly number[]
}

function runOf(raw: readonly (string | number)[]): Packed {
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

function frameOf(frame: Captured): TourFrame {
  const thumb = rectOf(frame.thumb)

  return { pal: frame.pal, lines: frame.lines.map((runs) => runs.map(runOf)), ...(thumb ? { thumb } : {}) }
}

export const TOUR_DATA: TourData = {
  frames: Object.fromEntries(
    Object.entries(captured.frames).map(([id, frame]): [string, TourFrame] => [id, frameOf(frame)]),
  ),
}
