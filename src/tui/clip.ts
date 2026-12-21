import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import type { Copied } from '../messages/clip.ts'
import * as say from '../messages/clip.ts'
import { colorless } from '../terminals/osc.ts'
import { fit, linked } from './ansi.ts'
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

export interface Post {
  label: string
  service: string
  hint?: string
  url: string
}

export interface Offer {
  text: string
  what: string
  named: string
  otherwise: string
  title?: string
  posts?: readonly Post[]
  open?: (url: string) => boolean
}

type Input = NodeJS.ReadStream & { setRawMode?: (on: boolean) => void }

export async function offerCopy(
  offer: Offer,
  input: Input = process.stdin,
  out: Out = process.stdout,
  copy: (text: string, out: Out) => Promise<Copied> = copyText,
): Promise<void> {
  const plain = colorless()

  const role = (name: 'dim' | 'ok' | 'bold' | 'accent', text: string): string =>
    plain ? text : `${open(name)}${text}${close(name)}`

  const posts = offer.posts ?? []
  const listed = posts.length > 0
  let focus = 0
  let status: string | undefined
  let drawn = 0
  let timer: NodeJS.Timeout | undefined

  const keysLine = (): string =>
    listed
      ? [
          ['c', say.copyKey(offer.what)],
          ['↑↓', say.pickKey()],
          ['enter', say.openKey()],
          ['esc', say.closeKey()],
        ]
          .map(([key = '', label = '']) => `${role('bold', key)} ${role('dim', label)}`)
          .join('   ')
      : role('dim', say.copyKeys(offer.what))

  const frame = (): string[] => {
    if (!listed) {
      return [status ?? keysLine()]
    }

    const bar = role('accent', '│')

    return [
      `${role('accent', '◆')}  ${offer.title ?? ''}`,
      ...posts.map((post, i) =>
        i === focus
          ? `${bar}  ${role('ok', MARKS.on)} ${post.label}${post.hint ? ` ${role('dim', `(${post.hint})`)}` : ''}`
          : `${bar}  ${role('dim', `${MARKS.off} ${post.label}`)}`,
      ),
      `${role('accent', '└')}  ${keysLine()}`,
      ...(status ? [status] : []),
    ]
  }

  const erase = (): string => `${drawn > 1 ? `\x1b[${drawn - 1}A` : ''}\r\x1b[J`

  const draw = (): void => {
    const width = (out.columns || 80) - 1
    const lines = frame().map((line) => fit(line, width, false))

    out.write(`${erase()}${lines.join('\r\n')}`)
    drawn = lines.length
  }

  const flash = (line: string, ms: number): void => {
    clearTimeout(timer)
    status = line
    draw()
    timer = setTimeout(() => {
      status = undefined
      draw()
    }, ms)
  }

  const done = (how: Copied): string =>
    how === 'copied'
      ? role(
          'ok',
          `${MARKS.ok} ${listed ? say.copiedToPaste(offer.named) : say.copiedTo(offer.named, how, offer.otherwise)}`,
        )
      : role('dim', say.copiedTo(offer.named, how, offer.otherwise))

  let copying = false
  let pressed: ((chunk: Buffer) => void) | undefined
  let left = false

  const shown = (): void => {
    out.write(HIDE_CURSOR.off)
  }

  const start = performance.now()

  out.write(HIDE_CURSOR.on)
  process.once('exit', shown)
  draw()
  input.setRawMode?.(true)
  input.resume()

  try {
    await new Promise<void>((leave) => {
      pressed = (chunk: Buffer) => {
        const keys = keysOf(chunk.toString()).filter((key) => !key.startsWith('focus-'))

        if (keys.length === 0 || performance.now() - start < SETTLE) {
          return
        }

        const copyKeyed = keys.every((key) => key === 'c' || key === 'C')

        if (listed && !copyKeyed) {
          if (keys.includes('esc') || keys.includes('ctrl-c')) {
            leave()

            return
          }

          const step = keys.reduce(
            (sum, key) => sum + (key === 'down' || key === 'tab' ? 1 : key === 'up' || key === 'shift-tab' ? -1 : 0),
            0,
          )

          if (step !== 0) {
            focus = (((focus + step) % posts.length) + posts.length) % posts.length
            draw()

            return
          }

          const post = posts[focus]

          if (post && keys.every((key) => key === 'enter')) {
            if (!offer.open?.(post.url)) {
              out.write(`${erase()}${say.openToPost(post.service)}\r\n${linked(post.url, post.url)}\r\n`)
              drawn = 0
              draw()
            }
          }

          return
        }

        if (!copyKeyed) {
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

          flash(done(how), SHOWN[how])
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
    out.write(`${erase()}${HIDE_CURSOR.off}`)
  }
}
