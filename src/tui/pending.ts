import type { SIGNALS } from '../core/cancelled.ts'
import { colorless } from '../terminals/osc.ts'
import { askedBar, asksForBar, progressBar } from '../terminals/progress.ts'
import { fit } from './ansi.ts'
import { BEAT } from './screen.ts'
import { close, open, SPINNER } from './style.ts'

const DELAY = 300
const SIGNAL_NAMES = ['SIGHUP', 'SIGINT', 'SIGQUIT', 'SIGTERM'] as const satisfies readonly (keyof typeof SIGNALS)[]

interface Pending {
  set(text: string, share?: number): void
  say(line: string): void
  done(): void
}

export function megabytes(n: number): string {
  return n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`
}

export function progress(got: number, size: number): string {
  if (!size) {
    return megabytes(got)
  }

  return size >= 1e6
    ? `${(got / 1e6).toFixed(1)}/${(size / 1e6).toFixed(1)} MB`
    : `${Math.round(got / 1e3)}/${Math.round(size / 1e3)} KB`
}

interface Sink {
  say(line: string): void
  set(text: string): void
}

let sink: Sink | undefined

export async function into<T>(to: Sink, work: () => Promise<T>): Promise<T> {
  sink = to

  try {
    return await work()
  } finally {
    sink = undefined
  }
}

export function say(line: string): void {
  if (sink) {
    sink.say(line)
  } else {
    console.log(line)
  }
}

export function pending(text = ''): Pending {
  if (sink) {
    const to = sink
    to.set(text)

    return { set: (next) => to.set(next), say: (line) => to.say(line), done: () => to.set('') }
  }

  const out = process.stdout

  if (!out.isTTY || process.env.TERM === 'dumb') {
    return { set() {}, say: (line) => console.log(line), done() {} }
  }

  const [dim, undim] = colorless() ? ['', ''] : [open('dim'), close('dim')]
  let bar = progressBar()
  let beat = 0
  let shown = false
  let ticker: NodeJS.Timeout | undefined
  let share: number | undefined
  let barred = ''
  let finished = false

  const unbar = (): void => {
    if (barred && bar) {
      barred = ''
      out.write(bar.done)
    }
  }

  const hook = (): void => {
    process.once('exit', unbar)

    for (const signal of SIGNAL_NAMES) {
      process.once(signal, signalled)
    }
  }

  const unhook = (): void => {
    process.off('exit', unbar)

    for (const signal of SIGNAL_NAMES) {
      process.off(signal, signalled)
    }
  }

  function signalled(signal: NodeJS.Signals): void {
    unhook()
    unbar()

    if (process.listenerCount(signal) === 0) {
      process.kill(process.pid, signal)
    }
  }

  const showBar = (): void => {
    const next = bar && (share === undefined ? bar.busy : bar.share(share))

    if (next && next !== barred) {
      barred = next
      out.write(next)
    }
  }

  const draw = (): void => {
    out.write(
      `\r\x1b[2K${dim}${fit(`${SPINNER[beat % SPINNER.length]} ${text}`, (out.columns || 80) - 1, false)}${undim}`,
    )
  }

  if (asksForBar()) {
    void askedBar().then(({ answered, bar: found }) => {
      if (!answered || finished || found === bar) {
        return
      }

      const was = bar
      bar = found

      if (!shown) {
        return
      }

      if (!found && was && barred) {
        barred = ''
        out.write(was.done)
      } else if (found && !was) {
        hook()
        showBar()
      }
    })
  }

  const start = setTimeout(() => {
    shown = true

    if (bar) {
      hook()
    }

    showBar()
    draw()
    ticker = setInterval(() => {
      beat++
      draw()
    }, BEAT)
    ticker.unref()
  }, DELAY)

  start.unref()

  return {
    set(next, fraction) {
      text = next
      share = fraction

      if (shown) {
        showBar()
        draw()
      }
    },
    say(line) {
      if (shown) {
        out.write('\r\x1b[2K')
      }

      console.log(line)

      if (shown) {
        draw()
      }
    },
    done() {
      finished = true
      clearTimeout(start)
      clearInterval(ticker)
      unhook()
      unbar()

      if (shown) {
        out.write('\r\x1b[2K')
        shown = false
      }
    },
  }
}
