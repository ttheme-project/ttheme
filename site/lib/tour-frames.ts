import { CAST } from '@/lib/lead-cast'
import {
  boxOf,
  frameAt,
  type Packed,
  type Rect,
  rowOf,
  STORY,
  textsOf,
  type TourData,
  type TourFrame,
} from '@/lib/tour'
import captured from '@/tour.json' with { type: 'json' }

type Raw = readonly (string | number)[]

interface Printed {
  cols?: number
  lines: readonly (readonly Raw[])[]
  thumb?: readonly number[]
  dial?: { row: number; rows: readonly (readonly Raw[])[] }
}

interface Captured extends Printed {
  pal: string
  near?: Printed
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

const linesOf = (lines: Printed['lines']) => lines.map((runs) => runs.map(runOf))

function printedOf({ cols, lines, thumb, dial }: Printed) {
  const rect = rectOf(thumb)

  return {
    ...(cols === undefined ? {} : { cols }),
    lines: linesOf(lines),
    ...(rect ? { thumb: rect } : {}),
    ...(dial ? { dial: { row: dial.row, rows: linesOf(dial.rows) } } : {}),
  }
}

function frameOf({ pal, near, ...printed }: Captured): TourFrame {
  return { pal, ...printedOf(printed), ...(near ? { near: printedOf(near) } : {}) }
}

function told(data: TourData): TourData {
  const worn = STORY.flat().flatMap(({ tabs }) => tabs.flatMap(({ palette }) => palette ?? []))
  const stranger = worn.find((palette) => !CAST.some(({ name }) => name === palette))

  if (stranger) throw new Error(`the landing's tour wears ${stranger}, which its cast no longer has`)

  for (const { frame: name, play, focus, near } of STORY.flat())
    for (const at of [false, true]) {
      const frame = frameAt(data, name, at)
      const texts = frame ? textsOf(frame) : []
      const boxes = [focus, near].flatMap((one) => (one ? [one.box] : []))

      const missing =
        [play?.from, play?.to].find((start) => start !== undefined && rowOf(texts, start) < 0) ??
        boxes.find((words) => !boxOf(texts, words))

      if (!frame || missing !== undefined)
        throw new Error(`tour.json's ${name} holds no "${missing ?? ''}", \`mise run site:tour\` captures it again`)
    }

  return data
}

export const TOUR_DATA: TourData = told({
  frames: Object.fromEntries(
    Object.entries(captured.frames).map(([id, frame]): [string, TourFrame] => [id, frameOf(frame)]),
  ),
})
