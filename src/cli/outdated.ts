import {
  asksVersion,
  detectTerminal,
  isKnown,
  type Known,
  leastOf,
  outdated,
  type Terminal,
  versionOf,
  WIRED,
} from '../core/terminals.ts'
import { tooOld } from '../messages/terminals.ts'
import type { Host } from '../store/host.ts'
import { WIRINGS } from '../terminals/index.ts'
import { askTerminalName } from '../terminals/osc.ts'
import { interactive } from '../tui/terminal.ts'

async function versionHere(terminal: Terminal, env: Host['env']): Promise<string | undefined> {
  const asks = asksVersion(terminal) && !env.TMUX && !env.STY && interactive()

  return env.CMUX_SURFACE_ID ? undefined : versionOf(terminal, env, asks ? await askTerminalName() : undefined)
}

export async function outdatedTerminals(host: Host): Promise<ReadonlyMap<Terminal, string>> {
  const here = detectTerminal(host.env)
  const versions = new Map<Known, string | undefined>(WIRED.map((id) => [id, WIRINGS[id].version?.(host)]))

  if (isKnown(here)) {
    versions.set(here, (await versionHere(here, host.env)) ?? versions.get(here))
  }

  return new Map(
    [...versions].flatMap(([id, version]): [Terminal, string][] =>
      outdated(id, version) ? [[id, tooOld(id, version, leastOf(id))]] : [],
    ),
  )
}
