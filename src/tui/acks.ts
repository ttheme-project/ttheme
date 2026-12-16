const ACK = '\x1b]7172;'
const BELL = '\x07'

interface Painter {
  pending: () => boolean
  busy: () => boolean
}

const painters = new Set<Painter>()
let write: ((text: string) => void) | undefined
let owed = 0
let opening = false
let leaving = false
let soon: NodeJS.Immediate | undefined

export function ackOpen(out: (text: string) => void): void {
  if (!process.env.TTHEME_KEYACK) {
    return
  }

  write = out
  owed = Number(process.env.TTHEME_KEYACK_OWED ?? '0') || 0
  opening = true
  leaving = false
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
  soon ??= setImmediate(flush)
}

export function leave(): void {
  leaving = true
}

export function painted(): void {
  if (write && opening) {
    opening = false
    write(`${ACK}on${BELL}`)
  }

  flush()
}

function flush(): void {
  soon = undefined

  if (!write || opening || owed === 0 || leaving || [...painters].some((one) => one.pending() || one.busy())) {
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
