import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import type { Copied } from '../messages/clip.ts'
import * as say from '../messages/clip.ts'
import { colorless } from '../terminals/osc.ts'
import { fit } from './ansi.ts'
import { keysOf } from './keys.ts'
import { close, MARKS, open } from './style.ts'
import { HIDE_CURSOR } from './terminal.ts'

type Feed = (command: string, args: readonly string[], text: string, env?: NodeJS.ProcessEnv) => Promise<boolean>

type Native = [command: string, args: string[], env?: NodeJS.ProcessEnv]

interface Out {
  write(text: string): void
  columns?: number
}

const WAIT = 2000
const SHOWN = { copied: 2000, tmux: 5000, sent: 5000 } as const
const SETTLE = 150

function feed(command: string, args: readonly string[], text: string, env?: NodeJS.ProcessEnv): Promise<boolean> {
  return new Promise((done) => {
    try {
      const child = spawn(command, args, {
        stdio: ['pipe', 'ignore', 'ignore'],
        timeout: WAIT,
        ...(env ? { env } : {}),
      })

      child.once('error', () => done(false))
      child.once('close', (code) => done(code === 0))
      child.stdin.once('error', () => undefined)
      child.stdin.end(text)
    } catch {
      done(false)
    }
  })
}

function wsl(): boolean {
  try {
    return /microsoft/i.test(readFileSync('/proc/version', 'utf8'))
  } catch {
    return false
  }
}

function natives(text: string, env: NodeJS.ProcessEnv, platform: NodeJS.Platform): Native[] {
  if (platform === 'darwin') {
    return [['pbcopy', [], { ...env, LC_CTYPE: 'UTF-8' }]]
  }

  if (platform !== 'linux') {
    return []
  }

  if (wsl()) {
    const encoded = Buffer.from(text).toString('base64')

    return [
      [
        'powershell.exe',
        [
          '-NoProfile',
          '-Command',
          `Set-Clipboard -Value ([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${encoded}')))`,
        ],
      ],
    ]
  }

  const wayland: Native[] = env.WAYLAND_DISPLAY ? [['wl-copy', []]] : []

  const x: Native[] = env.DISPLAY
    ? [
        ['xclip', ['-selection', 'clipboard']],
        ['xsel', ['--clipboard', '--input']],
      ]
    : []

  return [...wayland, ...x]
}

function osc52(text: string, env: NodeJS.ProcessEnv = process.env): string {
  const sequence = `\x1b]52;c;${Buffer.from(text).toString('base64')}\x07`

  return env.TMUX ? `\x1bPtmux;${sequence.replaceAll('\x1b', '\x1b\x1b')}\x1b\\` : sequence
}

export async function copyText(
  text: string,
  out: Out,
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
  run: Feed = feed,
): Promise<Copied> {
  if (!env.SSH_CONNECTION && !env.SSH_TTY) {
    for (const [command, args, using] of natives(text, env, platform)) {
      if (await run(command, args, text, using)) {
        return 'copied'
      }
    }
  }

  out.write(osc52(text, env))

  return env.TMUX && (await run('tmux', ['load-buffer', '-w', '-'], text)) ? 'tmux' : 'sent'
}

export interface Offer {
  text: string
  what: string
  named: string
  otherwise: string
}

type Input = NodeJS.ReadStream & { setRawMode?: (on: boolean) => void }

export async function offerCopy(
  offer: Offer,
  input: Input = process.stdin,
  out: Out = process.stdout,
  copy: (text: string, out: Out) => Promise<Copied> = copyText,
): Promise<void> {
  const draw = (line: string): void => {
    out.write(`\r\x1b[2K${fit(line, (out.columns || 80) - 1, false)}`)
  }

  const [dim, undim] = colorless() ? ['', ''] : [open('dim'), close('dim')]
  const [ok, unok] = colorless() ? ['', ''] : [open('ok'), close('ok')]
  const hint = `${dim}${say.copyKeys(offer.what)}${undim}`

  const done = (how: Copied): string =>
    how === 'copied'
      ? `${ok}${MARKS.ok} ${say.copiedTo(offer.named, how, offer.otherwise)}${unok}`
      : `${dim}${say.copiedTo(offer.named, how, offer.otherwise)}${undim}`

  let timer: NodeJS.Timeout | undefined
  let copying = false
  let pressed: ((chunk: Buffer) => void) | undefined
  let left = false

  const shown = (): void => {
    out.write(HIDE_CURSOR.off)
  }

  const start = performance.now()

  out.write(HIDE_CURSOR.on)
  process.once('exit', shown)
  draw(hint)
  input.setRawMode?.(true)
  input.resume()

  try {
    await new Promise<void>((leave) => {
      pressed = (chunk: Buffer) => {
        const keys = keysOf(chunk.toString()).filter((key) => !key.startsWith('focus-'))

        if (keys.length === 0 || performance.now() - start < SETTLE) {
          return
        }

        if (!keys.every((key) => key === 'c' || key === 'C')) {
          leave()

          return
        }

        if (copying) {
          return
        }

        copying = true

        void copy(offer.text, out).then((how) => {
          copying = false

          if (left) {
            return
          }

          clearTimeout(timer)
          draw(done(how))
          timer = setTimeout(() => draw(hint), SHOWN[how])
        })
      }

      input.on('data', pressed)
    })
  } finally {
    left = true
    clearTimeout(timer)
    process.off('exit', shown)

    if (pressed) {
      input.off('data', pressed)
    }

    input.setRawMode?.(false)
    input.pause()
    out.write(`\r\x1b[2K${HIDE_CURSOR.off}`)
  }
}
