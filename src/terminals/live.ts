import type { Homes } from '../store/paths.ts'
import { type Live, livePaint } from './terminal.ts'
import { terminalLive } from './terminal-app-live.ts'
import { warpLive } from './warp-live.ts'

export function liveOf(env: Record<string, string | undefined>, tty: boolean, homes: Homes): Live | undefined {
  return terminalLive(env, tty, homes) ?? livePaint(env, tty) ?? warpLive(env, tty, homes)
}
