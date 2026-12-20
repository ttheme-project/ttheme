import { homedir } from 'node:os'
import { messageOf } from '../core/caught.ts'
import { type Sort, worldOrder } from '../core/commons.ts'
import { CODE, codeOf, SHARE_URL } from '../core/draft.ts'
import type { Manifest, PaletteEntry } from '../core/manifest.ts'
import { terminalName, type Wired } from '../core/terminals.ts'
import { nameProblem, publisherOf } from '../core/theme.ts'
import * as msg from '../messages/installs.ts'
import {
  available,
  find,
  readKept,
  readMarketplaces,
  untuned,
  updatesOf,
  viewOf,
  writeKept,
} from '../store/available.ts'
import { type Host, systemHost } from '../store/host.ts'
import { type Installed, readInstalled, standingOf } from '../store/installed.ts'
import { readIndex } from '../store/marketplace-index.ts'
import { type Homes, homesOf } from '../store/paths.ts'
import { wirings } from '../terminals/index.ts'
import { liveOf } from '../terminals/live.ts'
import { colorless } from '../terminals/osc.ts'
import { sendColors } from '../terminals/terminal.ts'
import type { Pointed } from '../terminals/types.ts'
import { PalettePrompt } from '../tui/palette-prompt.ts'
import { type PickerScope, promptFx } from '../tui/palette-rows.ts'
import { pending, say } from '../tui/pending.ts'
import { EXIT, InputError } from './answer.ts'
import { adopt, isPaletteFile, type Refused, takeFile } from './craft.ts'
import { tellQuestions } from './init/ask.ts'
import { bringPictures, followPictures, owedPictures } from './pictures.ts'
import { redrawPictures } from './redraw.ts'
import { fetchMarketplace } from './refresh.ts'
import { initCommand, newerRelease, upgradeTo } from './release.ts'
import { commit, pointDefaults, settle, sync } from './sync.ts'
import { behindOf, conflictLine, takes, takeUpstream } from './upstreams.ts'

async function listedEntry(name: string): Promise<PaletteEntry> {
  const listed = (await readIndex()).marketplaces.find((m) => m.id === publisherOf(name))
  const found = listed ? (await fetchMarketplace(listed.source)).entries.find((e) => e.name === name) : undefined

  if (!found) {
    throw new InputError(msg.notListed(name))
  }

  return found
}

export function reload(count: number): void {
  say(msg.installedNote(count))
}

export async function runAdd(asked: string[], into?: string): Promise<void> {
  const link = asked.find((n) => /^https?:\/\//i.test(n.trim()) && !codeOf(n))

  if (link) {
    throw new InputError(msg.notShareLink(link, `${SHARE_URL}${CODE}`))
  }

  const homes = homesOf()
  let manifest = readMarketplaces(homes)
  const shared = new Map<string, PaletteEntry>()
  const refused: Refused[] = []
  const listed: string[] = []

  for (const n of asked) {
    const code = codeOf(n)

    if (isPaletteFile(n)) {
      listed.push(...(await takeFile(homes, n, into)))
      manifest = readMarketplaces(homes)
    } else if (code) {
      const adopted = await adopt(homes, code, manifest, into)
      refused.push(...adopted.refused)

      for (const entry of adopted.entries) {
        shared.set(entry.name, entry)
        listed.push(entry.name)
      }
    } else if (nameProblem(n)) {
      listed.push(find(untuned(homes, manifest, false).palettes, n, readInstalled(homes).palettes).name)
    } else {
      if (!untuned(homes, manifest, false).palettes.some((p) => p.name === n)) {
        writeKept(homes.dataHome, [...readKept(homes.dataHome), await listedEntry(n)])
      }

      listed.push(n)
    }
  }

  const names = [...new Set(listed)]

  if (names.length === 0 && refused.length > 0) {
    throw new Error(refused.map((r) => msg.refusedLine(r.name, r.why)).join('\n'))
  }

  for (const r of refused) {
    console.error(msg.leftOut(r.name, r.why))
  }

  const state = readInstalled(homes)
  const already = names.filter((n) => state.palettes.includes(n))
  const fresh = names.filter((n) => !state.palettes.includes(n))

  if (fresh.length === 0) {
    sync(homes, manifest, state)
    console.log(msg.alreadyInstalled(already))
    await bringPictures(
      homes,
      available(homes, manifest, false)
        .palettes.filter((e) => already.includes(e.name))
        .map((e) => owedPictures(homes.dataHome, e)),
      state.terminals,
    )

    return
  }

  const next = { ...state, palettes: [...state.palettes, ...fresh] }
  commit(homes, manifest, state, next)

  for (const name of fresh) {
    console.log(msg.addedPalette(name))
  }

  await bringPictures(
    homes,
    available(homes, manifest, false)
      .palettes.filter((e) => fresh.includes(e.name))
      .map((e) => {
        const code = shared.get(e.name)

        return code ? { ...e, pictures: code.pictures } : e
      }),
    next.terminals,
  )
  reload(next.palettes.length)
}

export function runDefault(asked: string): void {
  const homes = homesOf()
  const manifest = readMarketplaces(homes)
  const state = readInstalled(homes)

  const name = state.palettes.includes(asked)
    ? asked
    : find(untuned(homes, manifest, false).palettes, asked, state.palettes).name

  if (!state.palettes.includes(name)) {
    throw new Error(msg.notInstalled(name))
  }

  const { off: _, ...rest } = state
  const pointed = commit(homes, manifest, state, { ...rest, startup: name }, true)
  console.log(defaultNote(name, state.terminals, pointed).join('\n'))
}

export async function runSync(): Promise<void> {
  const homes = homesOf()
  const host = systemHost()
  settle(homes, readInstalled(homes), host)
  const wait = await pending(msg.drawing())

  try {
    await redrawPictures(homes, wait.say, undefined, {
      emit: false,
      view: viewOf(homes),
      step: (done, of) => wait.set(msg.drawingStep(done, of), done / of),
    })
  } finally {
    wait.done()
    const view = viewOf(homes)
    sync(homes, view.manifest, readInstalled(homes), undefined, host, view)
  }
}

export function runOn(host: Host = systemHost()): void {
  const homes = homesOf()
  const state = readInstalled(homes)
  const standing = standingOf(state)

  switch (standing.is) {
    case 'empty':
      throw new Error(msg.noneInstalled())
    case 'on':
      pointDefaults(homes, state, false, host)
      console.log(msg.alreadyOn(standing.startup))

      return
    case 'off': {
      const { off: _, ...next } = state
      const pointed = commit(homes, readMarketplaces(homes), state, next, false, host)
      console.log(defaultNote(standing.startup, next.terminals, pointed).join('\n'))
    }
  }
}

export function restarts(state: Installed, pointed: ReadonlyMap<Wired, Pointed>, homes: Homes): string[] {
  const at = { ...homes, home: homedir() }

  return wirings(state.terminals).flatMap((wiring) => {
    const name = terminalName(wiring.id)

    if (pointed.get(wiring.id)?.restart) {
      return [msg.ownProfile(name)]
    }

    if (!wiring.restarts) {
      return []
    }

    return [wiring.givesBack?.(at) ? msg.ownThemes(name) : msg.keepsDefault(name)]
  })
}

export function runOff(host: Host = systemHost()): void {
  const homes = homesOf()
  const state = readInstalled(homes)
  const standing = standingOf(state)

  if (state.off) {
    console.log([msg.alreadyOff(), ...restarts(state, pointDefaults(homes, state, false, host), homes)].join('\n'))

    return
  }

  const pointed = commit(homes, readMarketplaces(homes), state, { ...state, off: true }, false, host)

  console.log(
    [msg.off(standing.is === 'empty' ? undefined : standing.startup), ...restarts(state, pointed, homes)].join('\n'),
  )
}

export function defaultNote(name: string, terminals: Wired[], pointed: ReadonlyMap<Wired, Pointed>): string[] {
  const wearing = wirings(terminals).filter((wiring) => !wiring.defaults && !wiring.restarts)

  const lines =
    wearing.length > 0
      ? [
          msg.defaultReloads(
            name,
            wearing.map((wiring) => terminalName(wiring.id)),
          ),
        ]
      : []

  for (const wiring of wirings(terminals)) {
    const profile = wiring.defaults?.profile(name)

    if (profile) {
      lines.push(msg.defaultProfile(terminalName(wiring.id), profile, pointed.get(wiring.id)?.restart === true))
    } else if (wiring.restarts) {
      lines.push(msg.defaultRestarts(terminalName(wiring.id)))
    }
  }

  return lines.length > 0 ? lines : [msg.defaultNowhere(name, initCommand())]
}

export async function runUpdate(): Promise<number> {
  const release = await newerRelease()

  if (release.latest) {
    try {
      return upgradeTo(release.latest)
    } catch (error) {
      console.log(msg.updateFailed(release.latest, messageOf(error)))

      return EXIT.failed
    }
  }

  console.log(release.note)
  tellQuestions()

  return release.failed ? EXIT.failed : EXIT.done
}

export async function takeUpdates(homes: Homes, names: string[]): Promise<string[]> {
  const manifest = readMarketplaces(homes, false)

  const fresh = new Map(
    updatesOf(homes.dataHome, manifest)
      .filter((e) => names.includes(e.name))
      .map((e) => [e.name, e]),
  )

  const behind = behindOf(homes.configHome, manifest).filter((b) => names.includes(b.entry.name) && takes(b))

  if (fresh.size === 0 && behind.length === 0) {
    return []
  }

  for (const b of behind) {
    takeUpstream(homes.configHome, b)
  }

  const was = readKept(homes.dataHome)

  if (fresh.size > 0) {
    writeKept(
      homes.dataHome,
      was.map((e) => fresh.get(e.name) ?? e),
    )
  }

  const state = readInstalled(homes)
  sync(homes, manifest, state)
  await followPictures(
    homes,
    available(homes, manifest, false).palettes.filter((e) => fresh.has(e.name)),
    new Map(was.map((e) => [e.name, e.pictures])),
    state.terminals,
  )

  return behind.flatMap((b) => conflictLine(b) ?? [])
}

export async function pickPalettes(
  manifest: Manifest,
  installed: string[],
  scope: PickerScope,
  required = false,
  go?: string,
): Promise<string[] | undefined> {
  const sort: Sort = process.env.TTHEME_SORT === 'cast' ? 'cast' : 'abc'
  const entries = worldOrder(manifest.palettes, manifest.works, sort)
  const tty = process.stdout.isTTY === true
  const live = liveOf(process.env, tty, homesOf())
  const saved = live ? await live.saved() : new Map<string, string>()

  const prompt = new PalettePrompt({
    entries,
    works: manifest.works,
    scope,
    installed,
    required,
    ...(go ? { go } : {}),
    color: !colorless(),
    fx: promptFx(process.env.TTHEME_FX),
    onFocus: live ? (entry) => sendColors(live.paint(entry)) : undefined,
  })

  let done: Awaited<ReturnType<PalettePrompt['prompt']>>

  try {
    done = await prompt.prompt()
  } finally {
    if (live) {
      sendColors(live.restore(saved))
    }
  }

  if (done === 'cancel') {
    return undefined
  }

  return manifest.palettes.filter((e) => prompt.picked.has(e.name)).map((e) => e.name)
}
