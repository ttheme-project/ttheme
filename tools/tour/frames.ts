import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { cells } from '../../src/core/text.ts'
import { slugOf } from '../../src/core/theme.ts'
import { find, readAvailable } from '../../src/store/available.ts'
import { readInstalled } from '../../src/store/installed.ts'
import { homesOf } from '../../src/store/paths.ts'

type Packed = [string, number, number, number, string?, string?]

interface Pen {
  fg?: ['i', number] | ['h', string]
  bg?: ['i', number] | ['h', string]
  bold?: boolean
  faint?: boolean
  reverse?: boolean
}

type Rect = [number, number, number, number]

const BOLD = 1
const FAINT = 2
const HINT = 'hatsune-miku | Vocaloid'
const PINNED = 'hatsune-miku'
const ESC = String.fromCharCode(27)
const BEL = String.fromCharCode(7)
const SGR = new RegExp(`${ESC}\\[([0-9;:]*)m|([^${ESC}]+)`, 'g')
const OSC = new RegExp(`${ESC}\\][^${BEL}${ESC}]*(?:${BEL}|${ESC}\\\\)`, 'g')
const EXAMPLE = /(Search… e\.g\. )(.*)$/

const [dir = '', out = '', ...walk] = process.argv.slice(2)
const homes = homesOf()
const { palettes, works } = readAvailable(homes)
const installed = readInstalled(homes).palettes

function paletteOf(slug: string) {
  return find(palettes, slug, installed)
}

function isPalette(slug: string): boolean {
  return installed.some((name) => slugOf(name) === slug)
}

function slotsOf(slug: string): Map<string, number> {
  const palette = paletteOf(slug)
  const slots = new Map<string, number>()

  for (const shade of palette.other ? [palette, palette.other] : [palette]) {
    for (const [at, color] of [
      shade.background,
      shade.foreground,
      shade.cursor,
      shade.selection,
      ...shade.ansi,
    ].entries())
      if (!slots.has(color.toLowerCase())) slots.set(color.toLowerCase(), at)
  }

  return slots
}

function palOf(frame: string): string {
  const slug = frame.replace(/^(use|check|pv|pic)-/, '')

  if (frame === 'pins') return 'izumi-konata'

  if (/^(use|check|pic)-/.test(frame) || (frame.startsWith('pv-') && isPalette(slug))) return slug

  if (!frame.startsWith('pv-')) return 'hatsune-miku'
  const at = walk.indexOf(slug)
  const before = walk.slice(0, Math.max(at, 0)).findLast(isPalette)

  if (at < 0 || !before) throw new Error(`${frame} is not a row the preview walk passed below a palette`)

  return before
}

function hex(rgb: number[]): string {
  return `#${rgb.map((n) => n.toString(16).padStart(2, '0')).join('')}`
}

function sgr(params: string, pen: Pen): Pen {
  const nums = params === '' ? [0] : params.split(';').map((n) => Number(n || 0))
  let next: Pen = { ...pen }

  for (let at = 0; at < nums.length; at += 1) {
    const n = nums[at] as number

    if (n === 0) next = {}
    else if (n === 1) next.bold = true
    else if (n === 2) next.faint = true
    else if (n === 7) next.reverse = true
    else if (n === 22) next = { ...next, bold: false, faint: false }
    else if (n === 27) next.reverse = false
    else if (n >= 30 && n <= 37) next.fg = ['i', n - 30]
    else if (n >= 90 && n <= 97) next.fg = ['i', n - 82]
    else if (n === 39) delete next.fg
    else if (n >= 40 && n <= 47) next.bg = ['i', n - 40]
    else if (n >= 100 && n <= 107) next.bg = ['i', n - 92]
    else if (n === 49) delete next.bg
    else if (n === 38 || n === 48) {
      const key = n === 38 ? 'fg' : 'bg'

      if (nums[at + 1] === 5) {
        next[key] = ['i', nums[at + 2] as number]
        at += 2
      } else if (nums[at + 1] === 2) {
        next[key] = ['h', hex(nums.slice(at + 2, at + 5))]
        at += 4
      }
    }
  }

  return next
}

interface Side {
  slot: number
  literal?: string
}

function side(color: Pen['fg'], slots: Map<string, number>, plain: number): Side {
  if (!color) return { slot: plain }

  if (color[0] === 'i') return color[1] < 16 ? { slot: 4 + color[1] } : { slot: plain }
  const slot = slots.get(color[1])

  return slot === undefined ? { slot: plain, literal: color[1] } : { slot }
}

function packed(text: string, pen: Pen, slots: Map<string, number>): Packed {
  let ink = side(pen.fg, slots, 1)
  let ground = side(pen.bg, slots, 0)

  if (pen.reverse) [ink, ground] = [ground, ink]
  const flags = (pen.bold ? BOLD : 0) | (pen.faint ? FAINT : 0)
  const run: Packed = [text, ink.slot, ground.slot, flags]

  if (ink.literal || ground.literal) run.push(ink.literal ?? '', ground.literal ?? '')

  return run
}

function fitted(text: string, width: number): string {
  if (cells(text) <= width) return text + ' '.repeat(width - cells(text))
  let cut = text

  while (cells(`${cut}…`) > width) cut = cut.slice(0, -1)

  return `${cut}…`
}

function scrub(text: string): string {
  return text.replace(/\bv?\d+\.\d+\.\d+\S*/g, (found) => ' '.repeat(found.length))
}

function pinHint(runs: Packed[]): void {
  const at = runs.findIndex((run) => EXAMPLE.test(run[0]))
  const hint = runs[at]
  const gap = runs[at + 1]

  if (!hint || gap?.[0].trim() !== '') return
  const width = cells(hint[0]) + cells(gap[0])

  hint[0] = hint[0].replace(EXAMPLE, (_, lead: string, example: string) => {
    const room = Math.max(cells(example), cells(example) + cells(gap[0]) - 2)

    return lead + fitted(HINT, room).trimEnd()
  })
  gap[0] = ' '.repeat(width - cells(hint[0]))
}

function plainRun(run: Packed): boolean {
  return run[1] === 1 && run[2] === 0 && run[3] === 0 && run.length === 4
}

function linesOf(text: string, slots: Map<string, number>): Packed[][] {
  let pen: Pen = {}
  const rows = text.replace(OSC, '').replace(/\n$/, '').split('\n')

  return rows.map((row, at) => {
    const keyLine = at === rows.length - 1
    const runs: Packed[] = []

    for (const part of row.matchAll(SGR)) {
      if (part[1] !== undefined) {
        pen = sgr(part[1], pen)
        continue
      }

      const run = packed(scrub(part[2] ?? ''), pen, slots)
      const last = runs.at(-1)

      if (last?.length === 4 && run.length === 4 && last[1] === run[1] && last[2] === run[2] && last[3] === run[3])
        last[0] += run[0]
      else runs.push(run)
    }

    pinHint(runs)

    while (runs.length > 0 && (runs.at(-1) as Packed)[0].trim() === '' && (keyLine || plainRun(runs.at(-1) as Packed)))
      runs.pop()

    return runs
  })
}

function thumbOf(lines: Packed[][]): Rect | undefined {
  const rows = lines.map((runs) => runs.map((run) => run[0]).join(''))
  const top = rows.findIndex((row) => row.includes('┏'))

  if (top < 0) return undefined
  const row = rows[top] as string
  const left = cells(row.slice(0, row.indexOf('┏')))
  const right = cells(row.slice(0, row.indexOf('┓')))
  const bottom = rows.findIndex((one, at) => at > top && one.includes('┗'))

  return bottom > top + 1 && right > left + 1 ? [top + 1, left + 1, bottom - top - 1, right - left - 1] : undefined
}

function missedOf(frame: string, lines: Packed[][], thumb: Rect | undefined): string | undefined {
  const rows = lines.map((runs) => runs.map((run) => run[0]).join(''))
  const [top = '', next = ''] = rows
  const slug = frame.replace(/^(use|check|pv|pic)-/, '')

  if (frame.startsWith('pin-')) return top.includes(`─ ${PINNED} ─`) ? undefined : `shows "${top.trim()}"`

  if (frame.startsWith('use-'))
    return next.startsWith('~ ❯ git status') ? undefined : `ttheme use said "${next.trim()}"`

  if (frame.startsWith('check-')) {
    const name = paletteOf(slug).name

    return next.startsWith(`${name} `) ? undefined : `ttheme check began "${next.trim()}", not ${name}`
  }

  if (frame.startsWith('pic-') && !thumb) return 'has no Picture panel open'

  if (/^(pv|pic)-/.test(frame) && isPalette(slug))
    return top.includes(`◆ ${slug} `) ? undefined : `shows "${top.trim()}"`

  if (frame.startsWith('pv-')) {
    const work = works.find((one) => one.id === slug)
    const row = rows.find((one) => one.startsWith('▌')) ?? ''

    if (!work) return `names no work in the marketplaces`

    return row.includes(`▾ ${work.name}`) ? undefined : `has its cursor on "${row.trim()}"`
  }

  return undefined
}

const frames: Record<string, { pal: string; lines: Packed[][]; thumb?: Rect }> = {}
const missed: string[] = []

for (const file of readdirSync(dir)
  .filter((one) => one.endsWith('.ansi'))
  .toSorted()) {
  const frame = basename(file, '.ansi')
  const pal = palOf(frame)
  const lines = linesOf(readFileSync(join(dir, file), 'utf8'), slotsOf(pal))
  const thumb = thumbOf(lines)
  const miss = missedOf(frame, lines, thumb)

  if (miss) missed.push(`${frame} ${miss}`)
  frames[frame] = { pal, lines, ...(thumb ? { thumb } : {}) }
}

if (missed.length > 0) throw new Error(`the keys landed somewhere else:\n${missed.join('\n')}`)

writeFileSync(out, `${JSON.stringify({ frames })}\n`)

console.log(`${Object.keys(frames).length} frames into ${out}`)
