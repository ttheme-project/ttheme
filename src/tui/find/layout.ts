import { STRIP } from '../../core/picture-panel.ts'

export const SAMPLE_REACH = 68
export const TILE = { pitch: 25, cols: 22, rows: 9, height: 13 }

export const MIN = { cols: 25, rows: 21 }
export const HELD = { cols: 10, rows: 3, pitch: 12, top: 4 }
export const GRID_TOP = HELD.top + HELD.rows + 1
export const HELD_ID = 2 ** 30
export const STRIP_ID = HELD_ID + 2 ** 20

export const TRY_ID = 2 ** 31

export function heldFit(cols: number): number {
  return Math.max(0, Math.floor((cols - 1) / HELD.pitch))
}

export function gridLayout(cols: number, rows: number) {
  const height = rows - GRID_TOP - 2

  return {
    perRow: Math.max(1, Math.floor((cols - 1) / TILE.pitch)),
    rowsVis: Math.max(1, Math.floor(height / TILE.height)),
    height,
  }
}

export const TUNE_PER_ROW = TILE.cols / TILE.rows
export const TUNE_THUMB = Math.round(TUNE_PER_ROW * STRIP.rows)
