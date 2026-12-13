import { detectTerminal, traitsOf } from '../core/terminals.ts'

type Env = Record<string, string | undefined>

export interface Bar {
  busy: string
  share(fraction: number): string
  done: string
}

function numbers(version: string): number[] {
  const parts: number[] = []

  for (const part of version.split(/[.-]/)) {
    if (!/^\d+$/.test(part)) {
      break
    }

    parts.push(Number(part))
  }

  return parts
}

export function atLeast(version: string, since: string): boolean {
  const have = numbers(version)
  const want = numbers(since)

  if (have.length === 0) {
    return false
  }

  for (const [at, need] of want.entries()) {
    const got = have[at] ?? 0

    if (got !== need) {
      return got > need
    }
  }

  return true
}

export function progressBar(env: Env = process.env): Bar | undefined {
  const progress = traitsOf(detectTerminal(env)).progress

  if (!progress || env.TMUX || env.STY) {
    return undefined
  }

  if (progress.since && !atLeast(env[progress.since[0]] ?? '', progress.since[1])) {
    return undefined
  }

  const busy = progress.percent ? '' : '\x1b]9;4;3\x1b\\'

  return {
    busy,
    share: (fraction) =>
      Number.isFinite(fraction) ? `\x1b]9;4;1;${Math.round(Math.min(1, Math.max(0, fraction)) * 100)}\x1b\\` : busy,
    done: '\x1b]9;4;0\x1b\\',
  }
}
