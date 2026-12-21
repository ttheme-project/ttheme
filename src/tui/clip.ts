import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Copied } from '../messages/clip.ts'
import * as say from '../messages/clip.ts'
import { colorless } from '../terminals/osc.ts'
import { fit, linked } from './ansi.ts'
import { keysOf } from './keys.ts'
import { close, MARKS, open } from './style.ts'
import { HIDE_CURSOR } from './terminal.ts'

type Feed = (
  command: string,
  args: readonly string[],
  text: string | Uint8Array,
  env?: NodeJS.ProcessEnv,
) => Promise<boolean>

type Native = [command: string, args: string[], env?: NodeJS.ProcessEnv]

interface Out {
  write(text: string): void
  columns?: number
}

const WAIT = 2000
const WINDOWS_WAIT = 10_000
const SHOWN = { copied: 2000, tmux: 5000, sent: 5000 } as const
const SETTLE = 150
const KEPT_NAMES = 99

function feed(
  command: string,
  args: readonly string[],
  text: string | Uint8Array,
  env?: NodeJS.ProcessEnv,
): Promise<boolean> {
  return new Promise((done) => {
    try {
      const child = spawn(command, args, {
        stdio: ['pipe', 'ignore', 'ignore'],
        timeout: command === 'powershell.exe' ? WINDOWS_WAIT : WAIT,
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

export interface Shot {
  png: Promise<Uint8Array | undefined>
  name: string
}

export type Pasted = { kind: 'copied' } | { kind: 'saved'; path: string } | { kind: 'none' }

function windowsPath(file: string): string {
  try {
    return execFileSync('wslpath', ['-w', file], { encoding: 'utf8', timeout: WAIT }).trim().replaceAll("'", "''")
  } catch {
    return file
  }
}

function imageNatives(file: string, env: NodeJS.ProcessEnv, platform: NodeJS.Platform): Native[] {
  if (platform === 'darwin') {
    return [['osascript', ['-e', `set the clipboard to (read (POSIX file "${file}") as «class PNGf»)`]]]
  }

  if (platform !== 'linux') {
    return []
  }

  if (wsl()) {
    return [
      [
        'powershell.exe',
        [
          '-NoProfile',
          '-STA',
          '-Command',
          `Add-Type -AssemblyName System.Windows.Forms,System.Drawing; [System.Windows.Forms.Clipboard]::SetImage([System.Drawing.Image]::FromFile('${windowsPath(file)}'))`,
        ],
      ],
    ]
  }

  return [
    ...(env.WAYLAND_DISPLAY ? ([['wl-copy', ['--type', 'image/png']]] satisfies Native[]) : []),
    ...(env.DISPLAY ? ([['xclip', ['-selection', 'clipboard', '-t', 'image/png', '-i']]] satisfies Native[]) : []),
  ]
}

function downloads(env: NodeJS.ProcessEnv): string {
  const home = env.HOME ?? homedir()
  const named = env.XDG_DOWNLOAD_DIR?.replace(/^\$HOME/, home)
  const folder = named && existsSync(named) ? named : join(home, 'Downloads')

  return existsSync(folder) ? folder : home
}

export async function pasteImage(
  png: Uint8Array,
  name: string,
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
  run: Feed = feed,
): Promise<Pasted> {
  if (!env.SSH_CONNECTION && !env.SSH_TTY) {
    const dir = mkdtempSync(join(tmpdir(), 'ttheme-shot-'))
    const file = join(dir, `${name}.png`)

    try {
      writeFileSync(file, png)

      for (const [command, args, using] of imageNatives(file, env, platform)) {
        if (await run(command, args, png, using)) {
          return { kind: 'copied' }
        }
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }

  const folder = downloads(env)

  for (let n = 1; n <= KEPT_NAMES; n++) {
    const path = join(folder, `${name}${n === 1 ? '' : `-${n}`}.png`)

    try {
      writeFileSync(path, png, { flag: 'wx' })

      return { kind: 'saved', path }
    } catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 'EEXIST')) {
        return { kind: 'none' }
      }
    }
  }

  return { kind: 'none' }
}

export interface Post {
  label: string
  hint?: string
  to?: { service: string; url: string }
}

export interface Offer {
  text: string
  what: string
  named: string
  otherwise: string
  title?: string
  posts?: readonly Post[]
  open?: (url: string) => boolean
  shot?: Shot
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
          ['enter', posts[focus]?.to ? say.openKey() : say.copyShotKey()],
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

  let posting = false

  const postTo = async ({ to }: Post): Promise<void> => {
    if (offer.shot) {
      clearTimeout(timer)
      status = role('dim', say.shotDrawing())
      draw()
    }

    const png = offer.shot ? await offer.shot.png : undefined
    const pasted = offer.shot && png ? await pasteImage(png, offer.shot.name) : undefined

    if (left) {
      return
    }

    if (to && !offer.open?.(to.url)) {
      out.write(`${erase()}${say.openToPost(to.service)}\r\n${linked(to.url, to.url)}\r\n`)
      drawn = 0
    }

    if (pasted?.kind === 'copied') {
      const mac = process.platform === 'darwin'
      flash(role('ok', `${MARKS.ok} ${to ? say.shotCopied(mac) : say.shotOnly()}`), SHOWN.sent)
    } else if (pasted?.kind === 'saved') {
      flash(role('ok', `${MARKS.ok} ${say.shotSaved(pasted.path, to !== undefined)}`), SHOWN.sent)
    } else if (!to) {
      flash(role('dim', say.shotFailed()), SHOWN.sent)
    } else {
      status = undefined
      draw()
    }
  }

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

          if (post && keys.every((key) => key === 'enter') && !posting) {
            posting = true
            void postTo(post).finally(() => {
              posting = false
            })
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
