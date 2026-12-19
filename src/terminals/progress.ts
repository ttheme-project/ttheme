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

export function asksForBar(env: Env = process.env): boolean {
  return !muxed(env) && asksFor(detectTerminal(env), 'progress')
}

export async function askedBar(env: Env = process.env): Promise<{ answered: boolean; bar: Bar | undefined }> {
  const reply = await askTerminalName()

  return { answered: reply !== undefined, bar: progressBar(env, reply) }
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
