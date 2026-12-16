import { mix } from '../../core/color.ts'
import { B, beat, bg, fg, type FindLine, type Part, type Seen } from './draw.ts'
import { stageCount, stageLabel } from './notes.ts'

const BAR = 56
const FADE = 4
const SWEEP = 20

function bar(line: FindLine | undefined, x: number, w: number, view: Seen, k: number, ratio?: number): void {
  const { background, cursor, selection } = view.colors
  const fillTo = ratio === undefined ? -1 : Math.round(w * ratio)
  const seg = Math.max(6, Math.round(w * 0.22))
  const u = (beat(view) % (SWEEP * 2)) / SWEEP
  const from = Math.round((w - seg) * (0.5 - 0.5 * Math.cos(Math.PI * (u < 1 ? u : 2 - u))))
  const on = mix(background, cursor, k)
  const off = mix(background, mix(selection, background, 0.15), k)

  const cells = Array.from({ length: w }, (_, i) => {
    const color = (fillTo >= 0 ? i < fillTo : i >= from && i < from + seg) ? on : off

    return i === 0 || i === w - 1 ? mix(color, background, 0.55) : color
  })

  let start = 0

  for (let i = 1; i <= w; i++) {
    const first = cells[start]

    if (first !== undefined && (i === w || cells[i] !== first)) {
      line?.put(x + start, ' '.repeat(i - start), bg(first))
      start = i
    }
  }
}

export function loaderFade(view: Seen): number {
  return view.loaderFrom === undefined ? 0 : Math.min(1, (beat(view) - view.loaderFrom) / FADE)
}

export function loader(lines: (FindLine | undefined)[], top: number, height: number, room: number, view: Seen): void {
  const { background, foreground } = view.colors
  const k = loaderFade(view)
  const row0 = top + (height >= 5 ? Math.floor((height - 5) / 2) : 0)
  lines[row0]?.center(room, [
    [stageLabel(view), B + fg(mix(background, foreground, k))],
    [stageCount(view, '  '), fg(mix(background, mix(foreground, background, 0.45), k))],
  ])
  const w = Math.min(BAR, room - 8)
  const ratio = view.hunt?.step === 'rank' ? view.hunt.done / view.hunt.total : undefined
  bar(lines[row0 + (height >= 3 ? 2 : 1)], Math.floor((room - w) / 2), w, view, k, ratio)

  if (height < 5) {
    return
  }

  lines[row0 + 4]?.center(
    room,
    view.sites.flatMap(({ name, arrived }, i): Part[] => [
      ...(i ? ([['    ', fg(mix(background, foreground, 0.25 * k))]] as Part[]) : []),
      [name, fg(mix(background, arrived ? mix(foreground, background, 0.2) : foreground, arrived ? k : 0.32 * k))],
    ]),
  )
}
