import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fit } from './ansi.ts'
import { keysOf } from './keys.ts'
import { HIDE_CURSOR } from './terminal.ts'

export type Copied = 'copied' | 'tmux' | 'sent'

type Feed = (command: string, args: readonly string[], text: string) => Promise<boolean>

interface Out {
  write(text: string): void
  columns?: number
}

const WAIT = 2000
const SHOWN = { copied: 2000, tmux: 5000, sent: 5000 } as const
const SETTLE = 150

function feed(command: string, args: readonly string[], text: string): Promise<boolean> {
  return new Promise((done) => {
    try {
      const child = spawn(command, args, { stdio: ['pipe', 'ignore', 'ignore'], timeout: WAIT })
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

function natives(env: NodeJS.ProcessEnv, platform: NodeJS.Platform): [string, string[]][] {
  if (platform === 'darwin') {
    return [['pbcopy', []]]
  }

  if (platform !== 'linux') {
    return []
  }

  if (wsl()) {
    return [['clip.exe', []]]
  }

  return [
    ...(env.WAYLAND_DISPLAY ? [['wl-copy', []] as [string, string[]]] : []),
    ...(env.DISPLAY
      ? [
          ['xclip', ['-selection', 'clipboard']] as [string, string[]],
          ['xsel', ['--clipboard', '--input']] as [string, string[]],
        ]
      : []),
  ]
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
    for (const [command, args] of natives(env, platform)) {
      if (await run(command, args, text)) {
        return 'copied'
      }
    }
  }

  out.write(osc52(text, env))

  return env.TMUX && (await run('tmux', ['load-buffer', '-w', '-'], text)) ? 'tmux' : 'sent'
}

interface Offer {
  text: string
  keys: string
  done: (how: Copied) => string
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
  draw(offer.keys)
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
          draw(offer.done(how))
          timer = setTimeout(draw, SHOWN[how], offer.keys)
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
