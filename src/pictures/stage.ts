import type { Fits } from '../core/terminals.ts'
import { frameAt } from './backdrop.ts'

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

export interface Cell {
  w: number
  h: number
}

export interface Padding {
  left: number
  right: number
  top: number
  bottom: number
  balance: 0 | 1 | 2
}

export interface Stage {
  box: Box
  reaches: boolean
  margin: { x: number; y: number } | undefined
}

export interface Cut {
  col: number
  row: number
  cols: number
  rows: number
  X: number
  Y: number
  x: number
  y: number
  w: number
  h: number
}

const t = Math.trunc

export function stageOf(cols: number, rows: number, cell: Cell, padding?: Padding): Stage {
  const gw = cols * cell.w
  const gh = rows * cell.h

  if (!padding) {
    return { box: { x: 0, y: 0, w: gw, h: gh }, reaches: false, margin: undefined }
  }

  const w = gw + padding.left + padding.right + t(cell.w / 2)
  const h = gh + padding.top + padding.bottom + t(cell.h / 2)
  let left = padding.left
  let top = padding.top

  if (padding.balance) {
    left = t((w - gw) / 2)
    top = t((h - gh) / 2)
    const cap = t((padding.left + padding.right + cell.w) / 2)

    if (padding.balance === 1 && top > cap) {
      top = cap
    }
  }

  const tall = padding.balance === 1 ? padding.top + padding.bottom : Math.max(padding.top, padding.bottom)

  return {
    box: { x: -left, y: -top, w, h },
    reaches: true,
    margin: {
      x: t((Math.max(padding.left, padding.right) + cell.w - 1) / cell.w) + 1,
      y: t((tall + cell.h - 1) / cell.h) + 1,
    },
  }
}

export function lawFrame(iw: number, ih: number, W: number, H: number, cover: boolean, at: number, fits?: Fits): Box {
  if (fits === 'logo') {
    const [w, h] = H < W ? [t((iw * H) / ih), H] : [W, t((ih * W) / iw)]

    return { w, h, x: t((((at - 1) % 3) * (W - w)) / 2), y: t((t((at - 1) / 3) * (H - h)) / 2) }
  }

  return frameAt(iw, ih, W, H, 100, fits === 'center' ? 5 : at, cover)
}

export function cutOf(iw: number, ih: number, stage: Box, picture: Box, cell: Cell, reaches: boolean): Cut | undefined {
  const { x: ox, y: oy, w: W, h: H } = stage
  const { x: sx, y: sy, w: dw, h: dh } = picture
  const { w: cw, h: ch } = cell

  if (dw <= 0 || dh <= 0) {
    return undefined
  }

  let x0 = Math.max(sx, ox)
  let y0 = Math.max(sy, oy)
  let x1: number
  let y1: number
  let c0: number
  let c1: number
  let r0: number
  let rows = 0

  if (reaches) {
    x1 = Math.min(sx + dw, ox + W + cw)
    y1 = Math.min(sy + dh, oy + H + ch)
    c0 = x0 >= 0 ? t(x0 / cw) : -t((cw - 1 - x0) / cw)
    r0 = y0 >= 0 ? t(y0 / ch) : -t((ch - 1 - y0) / ch)

    if (sx + dw >= ox + W) {
      c1 = x1 >= 0 ? t((x1 + cw - 1) / cw) : -t(-x1 / cw)
    } else {
      c1 = x1 >= 0 ? t(x1 / cw) : -t((cw - 1 - x1) / cw)
    }

    x1 = Math.min(c1 * cw, sx + dw)
  } else {
    x1 = Math.min(sx + dw, W)
    y1 = Math.min(sy + dh, H)
    c0 = t((x0 + cw - 1) / cw)
    c1 = t(x1 / cw)
    r0 = t((y0 + ch - 1) / ch)
    const r1 = t(y1 / ch)
    x0 = c0 * cw
    x1 = c1 * cw
    y0 = r0 * ch
    y1 = r1 * ch
    rows = r1 - r0
  }

  if (c1 <= c0 || x1 <= x0 || y1 <= y0) {
    return undefined
  }

  return {
    col: c0,
    row: r0,
    cols: c1 - c0,
    rows,
    X: x0 - c0 * cw,
    Y: y0 - r0 * ch,
    x: t(((x0 - sx) * iw) / dw),
    y: t(((y0 - sy) * ih) / dh),
    w: t(((x1 - x0) * iw) / dw),
    h: t(((y1 - y0) * ih) / dh),
  }
}
