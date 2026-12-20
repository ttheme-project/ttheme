import type { Packed, TourData, TourFrame } from '@/lib/tour'
import captured from '@/tour.json' with { type: 'json' }

function runOf(raw: readonly (string | number)[]): Packed {
  const [text, t, g, flags, ink, ground] = raw
  const run: Packed = [String(text), Number(t), Number(g), Number(flags)]

  if (raw.length > 4) run.push(String(ink ?? ''), String(ground ?? ''))

  return run
}

export const TOUR_DATA: TourData = {
  frames: Object.fromEntries(
    Object.entries(captured.frames).map(([id, frame]): [string, TourFrame] => [
      id,
      { pal: frame.pal, lines: frame.lines.map((runs) => runs.map(runOf)) },
    ]),
  ),
}
