const ACK = '\x1b]7172;'
const BELL = '\x07'

interface Painter {
  pending: () => boolean
  busy: () => boolean
}

const painters = new Set<Painter>()
let write: ((text: string) => void) | undefined
let owed = 0
let leaving = false
let soon: NodeJS.Immediate | undefined

export function ackOpen(out: (text: string) => void): void {
  if (!process.env.TTHEME_KEYACK) {
    return
  }

  write = out
  owed = 0
  leaving = false
  out(`${ACK}on${BELL}`)
}

export function ackClose(): void {
  if (!write) {
    return
  }

  clearImmediate(soon)
  soon = undefined
  write(`${ACK}leave;${owed}${BELL}`)
  write = undefined
  owed = 0
}

export function owe(keys: number): void {
  if (!write || keys === 0) {
    return
  }

  owed += keys
  soon ??= setImmediate(painted)
}

export function leave(): void {
  leaving = true
}

export function painted(): void {
  soon = undefined

  if (!write || owed === 0 || leaving || [...painters].some((one) => one.pending() || one.busy())) {
    return
  }

  write(`${ACK}stay;${owed}${BELL}`)
  owed = 0
}

export function painter(one: Painter): () => void {
  painters.add(one)

  return () => {
    painters.delete(one)
  }
}
