import { openSync } from 'node:fs'
import { performance } from 'node:perf_hooks'
import { ReadStream } from 'node:tty'
import { type Hex, luminance } from '../core/color.ts'
import { type Covered, coverOf, marksOf } from '../core/mark.ts'
import { mixOk } from '../core/oklab.ts'
import type { Colors } from '../core/seeds.ts'
import { characters } from '../core/text.ts'
import * as msg from '../messages/install.ts'
import { colorless } from '../terminals/osc.ts'
import { keysOf } from './keys.ts'
import { Inline } from './screen.ts'
import { ansiBg, ansiFg, FG_RESET, open, RESET, slotFg } from './style.ts'
import { HIDE_CURSOR } from './terminal.ts'

export interface Card extends Colors {
  name: string
}

export interface Cell {
  ch: string
  fg?: Hex
  bg?: Hex
  bold?: boolean
  dim?: boolean
}

type Grid = (Cell | undefined)[][]

const WIDTH = 60
const HEIGHT = 8
const MARK = 3
const MARK_WIDTH = 21
const MOUTH = 3.4
const LABEL = 29
const CARD = 24
const FRONT = 34
const STACK = 3
const FIRST = 0.1
const GAP = 0.36
const ENTER = 0.3
const REST = 0.08
const SPREAD = 0.42
const EMPTY = 0.18
const WEAR_AT = 0.16
const WEAR = 0.22
const TYPED = 0.04
const TYPE = 0.014
const FADE = 0.08
const LINGER = 0.22
const SOLID = 0.45
const FRAME = 1000 / 30
const SETTLE = 150
const TAB_NAME = 20

const GUTTER = `${slotFg(8)}│${FG_RESET}  `
let cover: Covered[][] | undefined

const coverNow = (): Covered[][] => (cover ??= coverOf(MARK_WIDTH, HEIGHT * 2, { 0: MOUTH }))

const clamp = (n: number): number => Math.min(1, Math.max(0, n))
const smooth = (n: number): number => n * n * (3 - 2 * n)
const easeOut = (n: number): number => 1 - (1 - n) ** 3
const easeInOut = (n: number): number => (n < 0.5 ? 4 * n ** 3 : 1 - (-2 * n + 2) ** 3 / 2)

function slugOf(name: string): string {
  return name.slice(name.lastIndexOf('/') + 1)
}

function startOf(card: number): number {
  return FIRST + card * GAP
}

function spreadOf(cards: number): number {
  return startOf(cards - 1) + ENTER + REST
}

function clip(text: string, room: number): string {
  const letters = characters(text)

  return letters.length > room ? `${letters.slice(0, room - 1).join('')}…` : text
}

function labelOf(card: Card): string[] {
  return ['ttheme', clip(slugOf(card.name), WIDTH - LABEL)]
}

export function deckLength(cards: readonly Card[]): number {
  const last = cards.at(-1)

  if (!last) {
    return 0
  }

  const longest = Math.max(...labelOf(last).map((line) => characters(line).length))

  return spreadOf(cards.length) + SPREAD + TYPED + longest * TYPE + FADE + LINGER
}

function fade(cell: Cell, to: Hex, by: number): Cell {
  return {
    ch: by >= 1 ? ' ' : cell.ch,
    ...(cell.fg ? { fg: mixOk(cell.fg, to, by) } : {}),
    ...(cell.bg ? { bg: mixOk(cell.bg, to, by) } : {}),
    ...(cell.bold ? { bold: true } : {}),
  }
}

function runOf(parts: readonly [string, Hex | undefined][], column: number, background: Hex): Cell | undefined {
  let at = 1

  for (const [text, fg] of parts) {
    const letters = characters(text)
    const ch = letters[column - at]

    if (ch !== undefined) {
      return { ch, ...(fg ? { fg } : {}), bg: background }
    }

    at += letters.length
  }

  return undefined
}

function cardCell(card: Card, inks: readonly Hex[], column: number, row: number): Cell {
  const { background, foreground, ansi } = card

  if (row === 0) {
    const tab = characters(` ${clip(slugOf(card.name), TAB_NAME)} `)
    const ch = column >= 1 ? tab[column - 1] : undefined

    return ch === undefined
      ? { ch: ' ', bg: mixOk(background, foreground, 0.07) }
      : { ch, fg: foreground, bg: card.selection, bold: true }
  }

  if (row === 2) {
    const prompt = runOf(
      [
        ['>', inks[1]],
        ['ω', inks[0]],
        [` ${msg.cardCommand()}`, foreground],
      ],
      column,
      background,
    )

    if (prompt) {
      return column <= 2 ? { ...prompt, bold: true } : prompt
    }
  }

  if (row === 4 && column >= 1 && column <= 16) {
    const slot = (column - 1) >> 1
    const top = ansi[slot]
    const bottom = ansi[slot + 8]

    return { ch: '▀', ...(top ? { fg: top } : {}), ...(bottom ? { bg: bottom } : {}) }
  }

  if (row === 6) {
    const status = runOf(
      [
        [msg.cardBranch(), ansi[5]],
        [' ✓', ansi[2]],
        [` ${msg.cardChanges()}`, mixOk(background, foreground, 0.6)],
      ],
      column,
      background,
    )

    if (status) {
      return status
    }
  }

  return { ch: ' ', bg: background }
}

function markOn(grid: Grid, inks: readonly (Hex | undefined)[], dim: boolean): void {
  const pixels = coverNow()

  for (let row = 0; row < HEIGHT; row++) {
    for (let x = 0; x < MARK_WIDTH; x++) {
      const up = pixels[2 * row]?.[x]
      const down = pixels[2 * row + 1]?.[x]
      const upOn = up !== undefined && up.cover >= SOLID
      const downOn = down !== undefined && down.cover >= SOLID

      if (!upOn && !downOn) {
        continue
      }

      const line = grid[row]
      const under = line?.[MARK + x]?.bg
      const ink = (covered: Covered): Hex | undefined => inks[covered.tone]
      let cell: Cell

      if (upOn && downOn) {
        const top = ink(up)
        const bottom = ink(down)
        cell =
          top === bottom
            ? { ch: '█', ...(top ? { fg: top } : {}) }
            : { ch: '▀', ...(top ? { fg: top } : {}), ...(bottom ? { bg: bottom } : {}) }
      } else {
        const lit = upOn ? ink(up) : downOn ? ink(down) : undefined
        cell = { ch: upOn ? '▀' : '▄', ...(lit ? { fg: lit } : {}), ...(under ? { bg: under } : {}) }
      }

      if (line) {
        line[MARK + x] = dim ? { ...cell, dim } : cell
      }
    }
  }
}

function wearingOf(t: number, shown: readonly number[], inks: readonly Hex[][]): (Hex | undefined)[] {
  const worn = shown.filter((card) => t >= startOf(card) + WEAR_AT)
  const now = worn.at(-1)
  const before = worn.at(-2)
  const plain = [undefined, undefined, undefined]

  if (now === undefined) {
    return plain
  }

  const by = smooth(clamp((t - startOf(now) - WEAR_AT) / WEAR))
  const from = before === undefined ? plain : (inks[before] ?? plain)

  return (inks[now] ?? []).map((ink, tone) => {
    const was = from[tone]

    return was ? mixOk(was, ink, by) : by < 0.5 ? undefined : ink
  })
}

export function deckFrame(t: number, cards: readonly Card[]): Grid {
  const grid: Grid = Array.from({ length: HEIGHT }, () =>
    Array.from({ length: WIDTH }, (): Cell | undefined => undefined),
  )

  const last = cards.length - 1
  const final = cards[last]

  if (!final) {
    return grid
  }

  const inks = cards.map((card) => marksOf(card.background, card.foreground, card.cursor, card.selection))
  const spread = spreadOf(cards.length)
  const ground = luminance(final.background) < 0.18 ? '#000000' : '#ffffff'
  const entered = (card: number): number => easeOut(clamp((t - startOf(card)) / ENTER))
  const opened = easeInOut(clamp((t - spread) / SPREAD))
  const emptied = smooth(clamp((t - spread) / EMPTY))
  const shown = cards.flatMap((_, card) => (t >= startOf(card) ? [card] : []))

  for (const [n, card] of shown.entries()) {
    const behind = shown.slice(n + 1).reduce((sum, later) => sum + entered(later), 0)
    const colors = cards[card]
    const own = inks[card]

    if (behind > 2.8 || !colors || !own) {
      continue
    }

    const spreading = card === last && opened > 0

    const left = spreading
      ? FRONT * (1 - opened)
      : (entered(card) < 1 ? WIDTH - (WIDTH - FRONT) * entered(card) : FRONT) - STACK * behind

    const right = spreading ? left + CARD + (WIDTH - CARD) * opened : left + CARD
    const x0 = Math.round(left)
    const dim = Math.min(0.75, behind * 0.3)

    for (let x = Math.max(0, x0); x < Math.min(WIDTH, Math.round(right)); x++) {
      for (let row = 0; row < HEIGHT; row++) {
        let cell = x - x0 < CARD ? cardCell(colors, own, x - x0, row) : { ch: ' ', bg: colors.background }

        if (spreading && emptied > 0) {
          cell = fade(cell, colors.background, emptied)
        }

        if (dim > 0) {
          cell = fade(cell, ground, dim)
        }

        const line = grid[row]

        if (line) {
          line[x] = cell
        }
      }
    }
  }

  const wearing = wearingOf(t, shown, inks)

  markOn(
    grid,
    wearing,
    wearing.every((ink) => ink === undefined),
  )

  const typed = spread + SPREAD + TYPED

  for (const [n, text] of labelOf(final).entries()) {
    const color = n === 0 ? final.foreground : mixOk(final.background, final.foreground, 0.62)

    for (const [i, ch] of characters(text).entries()) {
      const at = typed + i * TYPE
      const line = grid[3 + n]

      if (t >= at && line) {
        line[LABEL + i] = {
          ch,
          fg: mixOk(final.background, color, smooth(clamp((t - at) / FADE))),
          bg: final.background,
          ...(n === 0 ? { bold: true } : {}),
        }
      }
    }
  }

  return grid
}

function styleOf(cell: Cell | undefined): string {
  return [
    RESET,
    cell?.bold ? open('bold') : '',
    cell?.dim ? open('dim') : '',
    cell?.fg ? ansiFg(cell.fg) : '',
    cell?.bg ? ansiBg(cell.bg) : '',
  ].join('')
}

export function deckLines(grid: Grid): string[] {
  return grid.map((row) => {
    let end = row.length

    while (end > 0 && row[end - 1] === undefined) end--

    let line = GUTTER
    let style = ''

    for (const cell of row.slice(0, end)) {
      const next = styleOf(cell)

      if (next !== style) {
        line += next
        style = next
      }

      line += cell?.ch ?? ' '
    }

    return `${line}${RESET}`
  })
}

function roomy(out: NodeJS.WriteStream): boolean {
  return (out.columns ?? 0) >= WIDTH + 4 && (out.rows ?? 0) >= HEIGHT + 4
}

export function deckFits(out: NodeJS.WriteStream = process.stdout, env: NodeJS.ProcessEnv = process.env): boolean {
  return (
    out.isTTY === true &&
    process.stdin.isTTY === true &&
    !colorless(env) &&
    !env.TMUX &&
    !env.STY &&
    env.NO_MOTION !== '1' &&
    env.REDUCE_MOTION !== '1' &&
    roomy(out)
  )
}

function keyboard(): ReadStream | undefined {
  try {
    const keys = new ReadStream(openSync('/dev/tty', 'r'))
    keys.setRawMode(true)

    return keys
  } catch {
    return undefined
  }
}

export async function playDeck(cards: readonly Card[], out: NodeJS.WriteStream = process.stdout): Promise<void> {
  const length = deckLength(cards)

  const inline = new Inline(
    (text) => out.write(text),
    () => out.columns ?? WIDTH + 4,
  )

  const keys = keyboard()
  let skipped = false
  let restored = false

  const restore = (): void => {
    if (restored) {
      return
    }

    restored = true
    out.write(HIDE_CURSOR.off)

    try {
      keys?.setRawMode(false)
    } finally {
      keys?.destroy()
    }
  }

  const interrupted = (): void => {
    skipped = true
  }

  const start = performance.now()

  keys?.on('data', (chunk: Buffer) => {
    if (performance.now() - start >= SETTLE && keysOf(chunk.toString()).some((key) => !key.startsWith('focus-'))) {
      skipped = true
    }
  })

  out.write(HIDE_CURSOR.on)
  process.once('exit', restore)
  process.once('SIGINT', interrupted)

  try {
    await new Promise<void>((done) => {
      let drawn = false

      const leave = (): void => {
        if (drawn) {
          out.write('\n')
        }

        done()
      }

      const tick = (): void => {
        try {
          if (!roomy(out)) {
            leave()

            return
          }

          const t = skipped ? length : (performance.now() - start) / 1000
          const lines = deckLines(deckFrame(Math.min(t, length), cards))

          if (t >= length) {
            inline.end(lines)
            done()

            return
          }

          inline.draw(lines)
          drawn = true
        } catch {
          leave()

          return
        }

        if (out.writableNeedDrain) {
          out.once('drain', () => setTimeout(tick, FRAME))
        } else {
          setTimeout(tick, FRAME)
        }
      }

      tick()
    })
  } finally {
    process.off('exit', restore)
    process.off('SIGINT', interrupted)
    restore()
  }
}
