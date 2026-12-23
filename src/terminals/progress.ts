import { traitsAt } from '../core/terminals.ts'

type Env = Record<string, string | undefined>

export interface Bar {
  busy: string
  share(fraction: number): string
  done: string
}

function muxed(env: Env): boolean {
  return Boolean(env.TMUX || env.STY)
}

export function progressBar(env: Env = process.env): Bar | undefined {
  const progress = traitsAt(env).progress

  if (!progress || muxed(env)) {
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
