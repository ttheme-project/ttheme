import { openSync, writeSync } from 'node:fs'
import { ReadStream } from 'node:tty'
import type { PaletteEntry } from '../core/manifest.ts'
import type { Traits } from '../core/terminals.ts'

export const SLOT_CODES: readonly string[] = ['11', '10', '12', '17', ...Array.from({ length: 16 }, (_, i) => `4;${i}`)]

export function colorless(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.NO_COLOR) || env.TERM === 'dumb'
}

function slotOsc(slot: number, color: string): string {
  return `\x1b]${SLOT_CODES[slot]};${color}\x1b\\`
}

export type Texts = { selects?: true; cursorText?: true } & Pick<Traits, 'tabs'>

interface Text {
  texts: Texts
  background: string | undefined
  foreground: string | undefined
  cursor: string | undefined
  slots: (code: string) => boolean
}

function tabOsc(tabs: Texts['tabs'], cursor: string | undefined): string {
  if (tabs === 'setcolors') {
    return `\x1b]1337;SetColors=tab=${cursor === undefined ? 'default' : `p3:${cursor.slice(1)}`}\x07`
  }

  if (tabs === 'frame') {
    return cursor === undefined ? '\x1b]104;264\x1b\\' : `\x1b]4;264;${cursor}\x1b\\`
  }

  return ''
}

function textOsc(text: Text): string {
  const { texts, background, foreground, cursor, slots } = text
  const select = foreground === undefined ? '\x1b]119\x1b\\' : `\x1b]19;${foreground}\x1b\\`
  const under = background === undefined ? '\x1b]21;cursor_text\x1b\\' : `\x1b]21;cursor_text=${background}\x1b\\`

  return [
    texts.selects && slots('10') ? select : '',
    texts.cursorText && slots('11') ? under : '',
    slots('12') ? tabOsc(texts.tabs, cursor) : '',
  ].join('')
}

export function paletteOsc(entry: PaletteEntry, slots?: readonly number[], texts: Texts = {}): string {
  const has = (slot: number) => !slots || slots.includes(slot)

  const colors = [entry.background, entry.foreground, entry.cursor, entry.selection, ...entry.ansi]
    .map((color, slot) => (has(slot) ? slotOsc(slot, color) : ''))
    .join('')

  const text = textOsc({
    texts,
    background: entry.background,
    foreground: entry.foreground,
    cursor: entry.cursor,
    slots: (code) => has(SLOT_CODES.indexOf(code)),
  })

  return `${colors}${text}`
}

function resetOsc(code: string): string {
  return `\x1b]${code.startsWith('4;') ? `104;${code.slice(2)}` : `1${code}`}\x1b\\`
}

export function parseOscColors(text: string): Map<string, string> {
  const colors = new Map<string, string>()

  for (const part of text.split('\x1b')) {
    const match = part.match(/^\](\d+(?:;\d+)?);(rgba?:[0-9a-fA-F/]+)/)
    const [, code, value] = match ?? []

    if (code && value) {
      colors.set(code, value)
    }
  }

  return colors
}

export function specColors(spec: string): Map<string, string> {
  const colors = new Map<string, string>()
  const hexes = spec.split(' ')

  for (const [slot, code] of SLOT_CODES.entries()) {
    const hex = hexes[slot] ?? ''

    if (/^#[0-9a-fA-F]{6}$/.test(hex)) {
      colors.set(code, `rgb:${hex.slice(1, 3)}/${hex.slice(3, 5)}/${hex.slice(5, 7)}`)
    }
  }

  return colors
}

function hexOf(value: string): string {
  const parts = value
    .slice(value.indexOf(':') + 1)
    .split('/')
    .slice(0, 3)

  return `#${parts.map((part) => part.slice(0, 2).padStart(2, '0')).join('')}`
}

export function slotColors(saved: ReadonlyMap<string, string>): (string | undefined)[] {
  return SLOT_CODES.map((code) => {
    const value = saved.get(code)

    return value ? hexOf(value) : undefined
  })
}

export function restoreOsc(
  saved: ReadonlyMap<string, string>,
  codes: readonly string[] = [...saved.keys()],
  hex = false,
  texts: Texts = {},
): string {
  const colors = codes
    .map((code) => {
      const value = saved.get(code)

      return value ? `\x1b]${code};${hex ? hexOf(value) : value}\x1b\\` : resetOsc(code)
    })
    .join('')

  const hexed = (code: string) => {
    const value = saved.get(code)

    return value === undefined ? undefined : hexOf(value)
  }

  const foreground = saved.get('10')

  const text = textOsc({
    texts,
    background: hexed('11'),
    foreground: foreground === undefined || !hex ? foreground : hexOf(foreground),
    cursor: hexed('12'),
    slots: (code) => codes.includes(code),
  })

  return `${colors}${text}`
}

export function schemeOsc(scheme: string, cursor: string): string {
  return `\x1b]50;ColorScheme=${scheme};UseCustomCursorColor=true;customCursorColor=${cursor}\x07`
}

export function colorQuery(codes: readonly string[] = SLOT_CODES, end = '\x1b[5n'): string {
  return `${codes.map((code) => `\x1b]${code};?\x1b\\`).join('')}${end}`
}

export function answered(replies: string): boolean {
  return replies.includes('\x1b[0n')
}

export async function askTerminal(query: string, wait = 120): Promise<string> {
  let fd: number
  let stream: ReadStream

  try {
    fd = openSync('/dev/tty', 'r+')
    stream = new ReadStream(fd)
    stream.setRawMode(true)
  } catch {
    return ''
  }

  const cooked = (): void => {
    stream.setRawMode(false)
  }

  process.once('exit', cooked)

  try {
    writeSync(fd, `${query}\x1b[5n`)
    let buffer = ''
    await new Promise<void>((resolve) => {
      const deadline = setTimeout(resolve, wait)
      stream.on('data', (chunk: Buffer) => {
        buffer += chunk.toString()

        if (answered(buffer)) {
          clearTimeout(deadline)
          resolve()
        }
      })
    })

    return buffer
  } finally {
    process.off('exit', cooked)
    cooked()
    stream.destroy()
  }
}

export async function queryTerminalColors(codes: readonly string[] = SLOT_CODES): Promise<Map<string, string>> {
  return parseOscColors(await askTerminal(colorQuery(codes, '')))
}

let named: Promise<string | undefined> | undefined

export function askTerminalName(): Promise<string | undefined> {
  named ??= askTerminal('\x1b[>0q', 300).then((reply) => {
    const start = reply.indexOf('\x1bP>|')
    const end = start < 0 ? -1 : reply.indexOf('\x1b\\', start)

    if (start < 0) {
      return answered(reply) ? '' : undefined
    }

    return end < 0 ? undefined : reply.slice(start + 4, end)
  })

  return named
}
