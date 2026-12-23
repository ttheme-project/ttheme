import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { inMode, type PaletteEntry } from '../../src/core/manifest.ts'
import { type Mode, otherOf } from '../../src/core/mode.ts'
import { cells } from '../../src/core/text.ts'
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

interface Dial {
  row: number
  rows: Packed[][]
}

interface Frame {
  lines: Packed[][]
  thumb?: Rect
  dial?: Dial
}

const BOLD = 1
const FAINT = 2
const PHONE_COLS = 48
const NEAR = '@near'
const LIGHT = '@light'
const TURN = 0.02
const HINT = 'hatsune-miku | Vocaloid'
const HOME = 'hatsune-miku'
const ESC = String.fromCharCode(27)
const BEL = String.fromCharCode(7)
const SGR = new RegExp(`${ESC}\\[([0-9;:]*)m|([^${ESC}]+)`, 'g')
const OSC = new RegExp(`${ESC}\\][^${BEL}${ESC}]*(?:${BEL}|${ESC}\\\\)`, 'g')
const EXAMPLE = /(Search… e\.g\. )(.*)$/
const TURNED = /^(.+)-(\d+)$/
const CAPTURED = /^(.+)@(\d+)\.ansi$/

const SHOWS = new Map([
  ['shell', '~ ❯ ttheme'],
  ['picture', `◆ ${HOME} `],
  ['saved', 'Saved'],
  ['check', 'Passes every contrast check'],
  ['pins', 'api/ ← here'],
  ['preset', 'no pictures, new tabs hatsune-miku, 2 pins'],
  ['share-how', '● A link'],
  ['share-out', 'https://ttheme.dev/builder/'],
  ['market', 'alice@pastel  github.com/alice/'],
  ['browse', '╭─ alice@pastel ─'],
])

const [dir = '', out = ''] = process.argv.slice(2)
const homes = homesOf()
const { palettes } = readAvailable(homes)
const installed = readInstalled(homes).palettes

function paletteOf(slug: string) {
  return find(palettes, slug, installed)
}

function shadesOf(palette: PaletteEntry, mode: Mode): string[] {
  const { background, foreground, cursor, selection, ansi } = inMode(palette, mode)

  return [background, foreground, cursor, selection, ...ansi].map((color) => color.toLowerCase())
}

function slotsOf(slug: string | undefined, mode: Mode): Map<string, number> {
  const slots = new Map<string, number>()

  if (slug === undefined) return slots

  for (const one of [mode, otherOf(mode)])
    for (const [at, color] of shadesOf(paletteOf(slug), one).entries()) if (!slots.has(color)) slots.set(color, at)

  return slots
}

function paired(entries: readonly PaletteEntry[], mode: Mode): Map<string, string> {
  const pairs = new Map<string, string>()

  for (const entry of entries) {
    const [light, dark] = [shadesOf(entry, 'light'), shadesOf(entry, 'dark')]

    for (const [at, color] of (mode === 'light' ? light : dark).entries())
      if (!pairs.has(color)) pairs.set(color, `light-dark(${light[at]},${dark[at]})`)
  }

  return pairs
}

const everyone = [...installed.map((name) => paletteOf(name)), ...palettes]

function palOf(frame: string): string | undefined {
  return frame === 'pins' ? undefined : /^(use|pv)-/.test(frame) ? frame.slice(frame.indexOf('-') + 1) : HOME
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

interface Inks {
  slots: Map<string, number>
  pairs: Map<string, string>
}

function side(color: Pen['fg'], { slots, pairs }: Inks, plain: number): Side {
  if (!color) return { slot: plain }

  if (color[0] === 'i') return color[1] < 16 ? { slot: 4 + color[1] } : { slot: plain }
  const slot = slots.get(color[1])

  return slot === undefined ? { slot: plain, literal: pairs.get(color[1]) ?? color[1] } : { slot }
}

function packed(text: string, pen: Pen, inks: Inks): Packed {
  let ink = side(pen.fg, inks, 1)
  let ground = side(pen.bg, inks, 0)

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

function linesOf(text: string, inks: Inks): Packed[][] {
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

      const run = packed(scrub(part[2] ?? ''), pen, inks)
      const last = runs.at(-1)

      if (last?.length === 4 && run.length === 4 && last[1] === run[1] && last[2] === run[2] && last[3] === run[3])
        last[0] += run[0]
      else runs.push(run)
    }

    pinHint(runs)

    while (runs.length > 0 && (runs.at(-1) as Packed)[0].trim() === '' && (keyLine || plainRun(runs.at(-1) as Packed)))
      runs.pop()

    const last = runs.at(-1)

    if (last?.[2] === 0 && !last[5]) last[0] = last[0].trimEnd()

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

function textOf(line: Packed[]): string {
  return line.map((run) => run[0]).join('')
}

function solid(text: string): string {
  return text.replaceAll(' ', '')
}

function missedOf(frame: string, lines: Packed[][]): string | undefined {
  const rows = lines.map(textOf)
  const slug = palOf(frame)

  const wanted = frame.startsWith('use-')
    ? `~ ❯ ttheme use ${slug}`
    : frame.startsWith('pv-')
      ? `◆ ${slug} `
      : SHOWS.get(frame)

  if (wanted === undefined) return 'is a scene no one described'

  const shown =
    solid(rows.join('')).includes(solid(wanted)) || rows.some((row) => row.startsWith('▌') && row.includes(` ${slug} `))

  return shown ? undefined : `does not show "${wanted}"`
}

function dialOf({ lines, dial }: Frame, turned: Packed[][]): Dial {
  const row = dial?.row ?? lines.findIndex((line) => textOf(line).includes('▶ Opacity'))
  const rows = [...(dial?.rows ?? [lines[row] ?? []]), turned[row] ?? []]
  const value = ((rows.length - 1) * TURN).toFixed(2)

  if (!textOf(rows.at(-1) ?? []).includes(value)) throw new Error(`the opacity never came to ${value}`)

  return { row, rows }
}

const missed: string[] = []

function framesIn(mode: Mode): Map<string, Frame> {
  const at = join(dir, mode, 'screens')
  const pairs = paired(everyone, mode)
  const frames = new Map<string, Frame>()

  const files = readdirSync(at)
    .flatMap((file) => {
      const [, name = '', cols = ''] = CAPTURED.exec(file) ?? []

      return name === '' ? [] : [{ file, name, cols: Number(cols) }]
    })
    .toSorted((one, other) => other.cols - one.cols || one.name.localeCompare(other.name, 'en', { numeric: true }))

  for (const { file, name, cols } of files) {
    const [, turned] = TURNED.exec(name) ?? []
    const frame = turned ?? name
    const key = `${frame}${cols === PHONE_COLS ? NEAR : ''}`
    const lines = linesOf(readFileSync(join(at, file), 'utf8'), { slots: slotsOf(palOf(frame), mode), pairs })
    const miss = missedOf(frame, lines)
    const screen = turned === undefined ? undefined : frames.get(key)

    if (miss) missed.push(`${name} at ${cols} columns, ${mode}, ${miss}`)

    if (screen) screen.dial = dialOf(screen, lines)
    else {
      const thumb = thumbOf(lines)

      frames.set(key, { lines, ...(thumb ? { thumb } : {}) })
    }
  }

  return frames
}

function wordsOf(frame: Frame | undefined): string {
  return JSON.stringify([frame?.lines.map(textOf), frame?.dial?.rows.map(textOf)])
}

const frames = new Map<string, Frame>()

function keep(screens: Map<string, Frame>, mark: string): void {
  for (const [key, frame] of screens)
    if (wordsOf(frame) !== wordsOf(frames.get(key) ?? frames.get(key.replace(NEAR, ''))))
      frames.set(`${key}${mark}`, frame)
}

keep(framesIn('dark'), '')

keep(framesIn('light'), LIGHT)

for (const frame of SHOWS.keys()) if (!frames.has(frame)) missed.push(`${frame} was never captured`)

if (missed.length > 0) throw new Error(`the keys landed somewhere else:\n${missed.join('\n')}`)

writeFileSync(out, `${JSON.stringify({ frames: Object.fromEntries(frames) })}\n`)

console.log(`${frames.size} frames into ${out}`)
