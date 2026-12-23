import { homedir } from 'node:os'
import { Cancelled } from '../core/cancelled.ts'
import { isWired, terminalName, WIRED } from '../core/terminals.ts'
import {
  wireAlready,
  wireBackup,
  wireCancelled,
  wireConfirm,
  wireDone,
  wireNeedsTerminal,
  wireNextTitle,
  wireTitle,
  wireUnavailable,
  wireUnknown,
} from '../messages/wire.ts'
import { readMarketplaces } from '../store/available.ts'
import { systemHost } from '../store/host.ts'
import { readInstalled } from '../store/installed.ts'
import { homesOf } from '../store/paths.ts'
import { WIRINGS } from '../terminals/index.ts'
import { interactive } from '../tui/terminal.ts'
import { InputError } from './answer.ts'
import * as p from './ask.ts'
import { outdatedTerminals } from './outdated.ts'
import { launch } from './release.ts'
import { commit, wiringNext, wiringNotes, wiringPlan } from './sync.ts'

export async function runWire(name: string): Promise<number> {
  if (!isWired(name)) {
    throw new InputError(wireUnknown(name, WIRED))
  }

  const id = name
  const wiring = WIRINGS[id]
  const shown = terminalName(id)
  const homes = homesOf()
  const home = homedir()
  const host = systemHost()
  const state = readInstalled(homes)

  if (state.terminals.includes(id)) {
    console.log(wireAlready(shown))

    return 0
  }

  const setup = { ...homes, home }

  if (!wiring.offered(setup, host)) {
    throw new Error(wireUnavailable(shown))
  }

  if (!interactive()) {
    throw new Error(wireNeedsTerminal())
  }

  const old = (await outdatedTerminals(host)).get(id)

  if (old) {
    throw new Error(old)
  }

  const alone = { ...state, ...wiring.installs?.(setup), terminals: [id] }
  p.note(
    [
      ...wiringPlan(homes, alone, home),
      ...wiringNotes(homes, alone, home),
      wireBackup(launch(state.runner ?? 'npx', 'uninstall')),
    ].join('\n'),
    wireTitle(shown),
  )
  const ok = await p.confirm({ message: wireConfirm(shown), initialValue: false })

  if (p.isCancel(ok) || !ok) {
    p.cancel(wireCancelled())
    throw new Cancelled()
  }

  const wired = { ...alone, terminals: [...state.terminals, id] }
  const pointed = commit(homes, readMarketplaces(homes), state, wired, [id], host, home)
  const next = wiringNext(homes, { ...readInstalled(homes), terminals: [id] }, pointed, home)

  if (next.length > 0) {
    p.note(next.join('\n'), wireNextTitle())
  }

  p.outro(wireDone(shown))

  return 0
}
