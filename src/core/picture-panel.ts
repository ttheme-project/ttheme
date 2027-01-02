export type PictureSize = 'fill' | number

export type Edge = 'whole' | 'cut' | 'sticker'

export type EdgeBlock = 'bare' | 'uncut' | 'off' | 'failed' | 'empty' | 'partial' | 'fills'

export type EdgeBlocks = Partial<Record<Edge, EdgeBlock>>

export const TUNE = { colors: 0, edge: 1, size: 2, position: 3, opacity: 4 } as const

export const TUNE_ROWS = [
  { label: 'Colors', row: 0 },
  { label: 'Edge', row: 1 },
  { label: 'Size', row: 2 },
  { label: 'Position', row: 4 },
  { label: 'Opacity', row: 7 },
] as const

export const TUNE_COLORINGS = [
  ['original', 'original'],
  ['tone', 'tinted'],
] as const

export const TUNE_EDGES = [
  ['whole', 'original'],
  ['cut', 'cut'],
  ['sticker', 'sticker'],
] as const satisfies readonly (readonly [Edge, string])[]

export const TUNE_VALUE_AT = 12
export const TUNE_SPARE = 20
export const TUNE_RESET = { cells: 7, roomy: 43 } as const
export const TUNE_TRACK_LEAST = 8
export const TUNE_SIZE_LEAST = 20
export const TUNE_SIZE_WHOLE = 100
export const STRIP = { rows: 3, short: 2, gap: 3, most: 5, step: 2, narrowest: 4, widest: 16 } as const

export function resetCells(col: number, end: number): number {
  return end - col >= TUNE_RESET.roomy ? TUNE_RESET.cells : 0
}

export function tuneTrack(col: number, end: number): number {
  return Math.max(TUNE_TRACK_LEAST, end - col - TUNE_SPARE - resetCells(col, end))
}

export function stripShown(count: number, cols: number, room: number): number {
  return Math.max(1, Math.min(count, STRIP.most, Math.floor((room + 1) / (cols + STRIP.gap))))
}

export interface StripFit {
  rows: number
  cols: number
  show: number
}

function fitAt(rows: number, count: number, perRow: number, room: number): StripFit {
  const cols = Math.max(STRIP.narrowest, Math.min(STRIP.widest, Math.round(rows * perRow)))

  return { rows, cols, show: stripShown(count, cols, room) }
}

export function stripFit(count: number, perRow: number, room: number): StripFit {
  const tall = fitAt(STRIP.rows, count, perRow, room)
  const short = fitAt(STRIP.short, count, perRow, room)

  return short.show > tall.show ? short : tall
}

export function stripFirst(focus: number, count: number, show: number): number {
  return Math.max(0, Math.min(count - show, focus - Math.floor(show / 2)))
}

export function frameCells(cols: number, rows: number): number {
  return 2 * (cols + 2) + 2 * rows
}

export function orbitLit(cell: number, tip: number, cells: number): boolean {
  return (tip - cell + cells) % cells < Math.floor(cells / 3)
}

export function resized(size: PictureSize, step: number, fill: number): PictureSize {
  if (step < 0) {
    if (size !== 'fill') {
      return Math.max(TUNE_SIZE_LEAST, size + step)
    }

    if (!fill) {
      return size
    }

    return Math.max(TUNE_SIZE_LEAST, Math.max(TUNE_SIZE_WHOLE, fill) + step + 1)
  }

  return size === 'fill' || size + step > fill ? 'fill' : size + step
}
