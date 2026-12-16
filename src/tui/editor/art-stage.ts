import { type Hex, rgb } from '../../core/color.ts'
import { need } from '../../core/need.ts'
import type { Rgba } from '../../core/png.ts'
import {
  ART_Z,
  blend,
  BODY_Z,
  type Box,
  canvas,
  type Cell,
  clamp,
  hairOf,
  inside,
  ORIGIN_Z,
  PANEL_Z,
  type Point,
  rgbaOf,
  roundRect,
  STAGE_Z,
  stamp,
  TABS_Z,
  toSegment,
} from './art-canvas.ts'
import type { Chart, Mock, Name, Piece } from './art.ts'

export const LIGHTS: Hex[] = ['#ff5f57', '#febc2e', '#28c840']

interface Outline {
  x0: number
  y0: number
  w: number
  h: number
  r: number
  bar: number
}

function outlineOf(mock: Mock, cell: Cell): Outline {
  const { panel, frame } = mock
  const x0 = (frame.col + 0.5 - panel.col) * cell.w
  const y0 = (frame.row + 0.5 - panel.row) * cell.h

  return {
    x0,
    y0,
    w: (frame.cols - 1) * cell.w,
    h: (frame.rows - 1) * cell.h,
    r: cell.h / 2,
    bar: (frame.row + 2.5 - panel.row) * cell.h,
  }
}

function stagePixels(mock: Mock, cell: Cell, box: Box, cols: number, rows: number): Rgba {
  const image = canvas(cols * cell.w, rows * cell.h)
  const { width, height, data } = image
  const s = outlineOf(mock, cell)
  const ox = (box.col - mock.panel.col) * cell.w
  const oy = (box.row - mock.panel.row) * cell.h
  const middle = s.y0 + cell.h
  const unit = Math.min(cell.h, cell.w * 2.5)
  const dot = 0.3 * unit
  const lights = mock.lights === false ? [] : LIGHTS.map((hex, k) => ({ x: s.x0 + (1 + k) * unit, fill: rgb(hex) }))
  const lift = cell.h * 0.3
  const spread = 2 * (cell.h * 0.42) ** 2
  const reach = cell.h * 1.5
  const depth = mock.dark ? 0.5 : 0.18
  const edge = mock.dark ? 0.14 : 0.16
  const [sr, sg, sb] = rgb(mock.stage)
  const [br, bg, bb] = rgb(mock.bar)
  const [ir, ig, ib] = rgb(mock.ink)

  for (let y = 0; y < height; y++) {
    const gy = oy + y + 0.5
    const lit = Math.abs(gy - middle) < dot + 1.5

    for (let x = 0; x < width; x++) {
      const gx = ox + x + 0.5
      const d = roundRect(gx, gy, s.x0, s.y0, s.w, s.h, s.r)
      let r = br
      let g = bg
      let b = bb

      if (d < -1 && gy >= s.bar) {
        r = sr
        g = sg
        b = sb
      } else if (d >= -1 || gy >= s.bar) {
        const fall = roundRect(gx, gy - lift, s.x0, s.y0, s.w, s.h, s.r)
        const dark = 1 - (fall <= 0 ? depth : fall >= reach ? 0 : depth * Math.exp(-(fall * fall) / spread))
        const cover = gy < s.bar ? clamp(0.5 - d) : 0
        const ring = (clamp(1.5 - d) - clamp(0.5 - d)) * edge
        r = sr * dark + (br - sr * dark) * cover
        g = sg * dark + (bg - sg * dark) * cover
        b = sb * dark + (bb - sb * dark) * cover
        r += (ir - r) * ring
        g += (ig - g) * ring
        b += (ib - b) * ring
      }

      if (lit) {
        for (const light of lights) {
          if (Math.abs(gx - light.x) < dot + 1.5) {
            const dl = Math.hypot(gx - light.x, gy - middle) - dot
            const fill = clamp(0.5 - dl)
            const rim = 1 - (fill - clamp(-0.5 - dl)) * 0.18
            r = (r + (light.fill[0] - r) * fill) * rim
            g = (g + (light.fill[1] - g) * fill) * rim
            b = (b + (light.fill[2] - b) * fill) * rim
          }
        }
      }

      const i = (y * width + x) * 4
      data[i] = Math.round(r)
      data[i + 1] = Math.round(g)
      data[i + 2] = Math.round(b)
      data[i + 3] = 255
    }
  }

  return image
}

function tabsPixels(mock: Mock, cell: Cell, box: Box): Rgba {
  const image = canvas(box.cols * cell.w, box.rows * cell.h)
  const at = (col: number) => (col - box.col) * cell.w
  const middle = (mock.frame.row + 1.5 - box.row) * cell.h
  const first = need(mock.tabs[0], 'the first tab')
  const last = need(mock.tabs.at(-1), 'the last tab')
  const chosen = mock.tabs[mock.active]
  const x0 = at(first.col) - 0.1 * cell.h
  const w = at(last.col + last.cols) + 0.1 * cell.h - x0
  const track = rgbaOf(mock.track)
  const lit = rgbaOf(mock.tab)

  const seps = mock.tabs.slice(1).flatMap((tab, i) => {
    const before = need(mock.tabs[i], 'the tab before')

    return i === mock.active || i + 1 === mock.active
      ? []
      : [Math.floor((at(before.col + before.cols) + at(tab.col)) / 2) + 0.5]
  })

  for (let y = 0; y < image.height; y++) {
    const gy = y + 0.5

    for (let x = 0; x < image.width; x++) {
      const gx = x + 0.5
      blend(
        image,
        x,
        y,
        track,
        clamp(0.5 - roundRect(gx, gy, x0, middle - 0.75 * cell.h, w, 1.5 * cell.h, 0.5 * cell.h)),
      )

      if (chosen) {
        const block = roundRect(
          gx,
          gy,
          at(chosen.col),
          middle - 0.65 * cell.h,
          chosen.cols * cell.w,
          1.3 * cell.h,
          0.4 * cell.h,
        )

        blend(image, x, y, lit, clamp(0.5 - block))
      }

      if (Math.abs(gy - middle) < 0.35 * cell.h) {
        for (const sx of seps) {
          blend(image, x, y, lit, clamp(1 - Math.abs(gx - sx)))
        }
      }
    }
  }

  return image
}

function bodyPixels(mock: Mock, cell: Cell, box: Box, rows: number): Rgba {
  const image = canvas(box.cols * cell.w, rows * cell.h)
  const { width, height, data } = image
  const s = outlineOf(mock, cell)
  const ox = (box.col - mock.panel.col) * cell.w
  const oy = (box.row - mock.panel.row) * cell.h
  const [r, g, b] = rgb(mock.body)

  for (let y = 0; y < height; y++) {
    const gy = oy + y + 0.5
    const below = clamp(gy - s.bar + 0.5)

    if (below <= 0) {
      continue
    }

    for (let x = 0; x < width; x++) {
      const cover = below * clamp(0.5 - roundRect(ox + x + 0.5, gy, s.x0, s.y0, s.w, s.h, s.r))
      const i = (y * width + x) * 4
      data[i] = r
      data[i + 1] = g
      data[i + 2] = b
      data[i + 3] = Math.round(cover * 255)
    }
  }

  return image
}

export function mockPieces(mock: Mock, cell: Cell): Piece[] {
  const { panel, frame } = mock
  const right = frame.col + frame.cols - 1
  const bottom = frame.row + frame.rows - 1
  const side = frame.rows - 4
  const size = `${cell.w}x${cell.h} ${panel.cols}x${panel.rows} ${frame.col},${frame.row} ${frame.cols}x${frame.rows}`
  const look = `${mock.stage} ${mock.bar} ${mock.ink} ${mock.dark}`

  const band = (name: Name, box: Box, cols: number, rows: number): Piece => ({
    name,
    key: `${size} ${look}`,
    box,
    z: STAGE_Z,
    paint: () => stagePixels(mock, cell, box, cols, rows),
  })

  const whole = (name: Name, box: Box) => band(name, box, box.cols, box.rows)

  const body = (name: Name, box: Box, rows: number): Piece => ({
    name,
    key: `${size} ${mock.body}`,
    box,
    z: BODY_Z,
    paint: () => bodyPixels(mock, cell, box, rows),
  })

  const top = frame.row + 3 - panel.row
  const foot = panel.row + panel.rows - bottom
  const end = panel.col + panel.cols
  const first = mock.tabs[0]
  const last = mock.tabs.at(-1)

  const strip = first &&
    last && { row: frame.row, col: first.col - 1, cols: last.col + last.cols - first.col + 2, rows: 3 }

  const spans = mock.tabs.map((tab) => `${tab.col}+${tab.cols}`).join(',')

  const tabs: Piece[] = strip
    ? [
        {
          name: 'tabs',
          key: `${cell.w}x${cell.h} ${mock.track} ${mock.tab} ${mock.active} ${spans}`,
          box: strip,
          z: TABS_Z,
          paint: () => tabsPixels(mock, cell, strip),
        },
      ]
    : []

  return [
    ...tabs,
    whole('stage-top-left', { row: panel.row, col: panel.col, cols: frame.col + 10 - panel.col, rows: top }),
    band('stage-top', { row: panel.row, col: frame.col + 10, cols: right - frame.col - 12, rows: top }, 1, top),
    whole('stage-top-right', { row: panel.row, col: right - 2, cols: end - right + 2, rows: top }),
    whole('stage-bottom-left', { row: bottom, col: panel.col, cols: frame.col + 3 - panel.col, rows: foot }),
    band('stage-bottom', { row: bottom, col: frame.col + 3, cols: right - frame.col - 5, rows: foot }, 1, foot),
    whole('stage-bottom-right', { row: bottom, col: right - 2, cols: end - right + 2, rows: foot }),
    band(
      'stage-left',
      { row: frame.row + 3, col: panel.col, cols: frame.col - panel.col + 1, rows: side },
      frame.col - panel.col + 1,
      1,
    ),
    band('stage-right', { row: frame.row + 3, col: right, cols: end - right, rows: side }, end - right, 1),
    body('body-seam', { row: frame.row + 2, col: frame.col, cols: frame.cols, rows: 1 }, 1),
    body('body-left', { row: frame.row + 3, col: frame.col, cols: 1, rows: side }, 1),
    body('body-right', { row: frame.row + 3, col: right, cols: 1, rows: side }, 1),
    body('body-bottom', { row: bottom, col: frame.col, cols: frame.cols, rows: 1 }, 1),
  ]
}

function gridPixels(chart: Chart, cell: Cell): Rgba {
  const across = chart.ticks.length > 0 ? chart.box.cols : 1
  const down = chart.rules.length > 0 ? chart.box.rows : 1
  const image = canvas(across * cell.w, down * cell.h)
  const { width, height } = image
  const hair = hairOf(cell)
  const faint = rgbaOf(chart.ink, 0.14)

  for (const y of chart.rules) {
    const line = { x: 0, y: Math.min(height - hair, Math.floor(y * cell.h)), w: width, h: hair }
    stamp(image, line, faint, inside(line))
  }

  for (const x of chart.ticks) {
    const line = { x: Math.min(width - hair, Math.floor(x * cell.w)), y: 0, w: hair, h: height }
    stamp(image, line, faint, inside(line))
  }

  return image
}

function litPixels(lit: Chart['lit'], cols: number, rows: number, cell: Cell): Rgba {
  const image = canvas(cols * cell.w, rows * cell.h)

  for (const { x, w, color } of lit) {
    const band = { x: x * cell.w + 1, y: 1, w: w * cell.w - 2, h: image.height - 2 }
    const r = Math.min(cell.w * 0.45, band.h / 2)
    stamp(image, band, rgbaOf(color), (px, py) => 0.5 - roundRect(px, py, band.x, band.y, band.w, band.h, r))
  }

  return image
}

function markPixels(chart: Chart, cell: Cell): Rgba {
  const image = canvas(chart.box.cols * cell.w, chart.box.rows * cell.h)
  const at = (p: Point): Point => ({ x: p.x * cell.w, y: p.y * cell.h })
  const hair = hairOf(cell)
  const bar = Math.max(2, Math.round(cell.h * 0.18))
  const radius = Math.max(3, Math.min(cell.w * 0.42, cell.h * 0.21))
  const thick = Math.max(1.5, radius * 0.34)
  const edge = rgbaOf(chart.ink, 0.38)

  for (const { x0, x1, y, color } of chart.bars) {
    const area = { x: x0 * cell.w, y: y * cell.h - bar / 2, w: (x1 - x0) * cell.w, h: bar }
    stamp(image, area, rgbaOf(color), inside(area))
  }

  for (const { from, to, color, alpha } of chart.links) {
    const a = at(from)
    const b = at(to)

    const area = {
      x: Math.min(a.x, b.x) - 2,
      y: Math.min(a.y, b.y) - 2,
      w: Math.abs(a.x - b.x) + 4,
      h: Math.abs(a.y - b.y) + 4,
    }

    stamp(image, area, rgbaOf(color, alpha), (px, py) => hair / 2 + 0.5 - toSegment(px, py, a, b))
  }

  for (const dot of chart.dots) {
    const c = at(dot)
    const area = { x: c.x - radius - 3, y: c.y - radius - 3, w: 2 * radius + 6, h: 2 * radius + 6 }
    const from = (px: number, py: number) => Math.hypot(px - c.x, py - c.y)
    stamp(image, area, edge, (px, py) => clamp(radius + 1.5 - from(px, py)) - clamp(radius + 0.5 - from(px, py)))

    stamp(image, area, rgbaOf(dot.color), (px, py) => {
      const d = from(px, py)

      return dot.ring ? clamp(radius + 0.5 - d) - clamp(radius - thick + 0.5 - d) : radius + 0.5 - d
    })
  }

  return image
}

export function chartPieces(charts: readonly Chart[], cell: Cell): Piece[] {
  const size = `${cell.w}x${cell.h}`

  return charts.flatMap((chart) => {
    const { box, name, ink } = chart

    const pieces: Piece[] = [
      {
        name: `chart-${name}`,
        key: `${size} ${box.cols}x${box.rows} ${ink} ${JSON.stringify([chart.bars, chart.links, chart.dots])}`,
        box,
        z: ORIGIN_Z,
        paint: () => markPixels(chart, cell),
      },
    ]

    if (chart.rules.length > 0 || chart.ticks.length > 0) {
      pieces.push({
        name: `chart-${name}-grid`,
        key: `${size} ${box.cols}x${box.rows} ${ink} ${chart.rules.join(',')} ${chart.ticks.join(',')}`,
        box,
        z: ART_Z,
        paint: () => gridPixels(chart, cell),
      })
    }

    if (chart.lit.length > 0) {
      const from = Math.min(...chart.lit.map((band) => band.x))
      const to = Math.max(...chart.lit.map((band) => band.x + band.w))
      const lit = chart.lit.map((band) => ({ ...band, x: band.x - from }))

      pieces.push({
        name: `chart-${name}-lit`,
        key: `${size} ${box.rows} ${JSON.stringify(lit)}`,
        box: { row: box.row, col: box.col + from, cols: to - from, rows: box.rows },
        z: PANEL_Z,
        paint: () => litPixels(lit, to - from, box.rows, cell),
      })
    }

    return pieces
  })
}
