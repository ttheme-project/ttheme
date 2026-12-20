import { asksFor, detectTerminal, traitsIn } from '../core/terminals.ts'
import { askTerminalName } from './osc.ts'

type Env = Record<string, string | undefined>

export interface Bar {
  busy: string
  share(fraction: number): string
  done: string
}

function muxed(env: Env): boolean {
  return Boolean(env.TMUX || env.STY)
}

function asksForBar(env: Env = process.env): boolean {
  return !muxed(env) && asksFor(detectTerminal(env), 'progress')
}

export async function barFor(env: Env = process.env): Promise<Bar | undefined> {
  return progressBar(env, asksForBar(env) ? await askTerminalName() : undefined)
}

export function progressBar(env: Env = process.env, reply?: string): Bar | undefined {
  const progress = traitsIn(detectTerminal(env), env, reply).progress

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
