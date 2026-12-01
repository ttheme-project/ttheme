import { existsSync, statSync } from 'node:fs'
import {
  type Credit,
  credit,
  fileOf,
  LENDER,
  mates,
  type Post,
  postKey,
  type Site,
  uncredited,
} from '../../core/booru.ts'
import { shelfOf } from '../../core/commons.ts'
import type { Manifest, PaletteEntry } from '../../core/manifest.ts'
import { origins } from '../../pictures/backdrop.ts'
import type { Pick } from '../../pictures/fit.ts'
import { writeAtomic } from '../../store/edits.ts'
import type { Homes } from '../../store/paths.ts'
import { Pace } from './pace.ts'
import type { Net } from './session.ts'

const LULL = 5_000

interface Known {
  urls: string[]
}

interface Coming {
  job: Promise<number>
  stop: AbortController
  posts: Set<number>
  held: boolean
}

interface Shelf {
  homes: Homes
  manifest: Manifest
  entry: PaletteEntry
  signal: AbortSignal
  net: Net
  credited: () => void
  quieted: (site: string) => void
  arrived: (site: string) => void
}

function shelfIn<K, V>(all: Map<string, Map<K, V>>, site: Site): Map<K, V> {
  let known = all.get(site.key)

  if (!known) {
    known = new Map<K, V>()
    all.set(site.key, known)
  }

  return known
}

export class Kept {
  private readonly probed = new Map<string, Map<number, boolean>>()
  private readonly postOwners = new Map<string, Map<number, string>>()
  private readonly profiled = new Map<string, Map<string, Known>>()
  private readonly creditsOf = new Map<string, Map<number, Credit>>()
  private readonly owners = new Map<string, Map<string, string[]>>()
  private readonly crediting = new Map<number, Promise<void>>()
  private readonly inflight = new Map<string, Coming>()
  private readonly asking = new Map<string, Promise<void>>()
  readonly pace: Pace

  private readonly homes: Homes
  private readonly manifest: Manifest
  private readonly entry: PaletteEntry
  private readonly signal: AbortSignal
  private readonly net: Net
  private readonly credited: () => void
  private readonly arrived: (site: string) => void

  constructor(shelf: Shelf) {
    this.homes = shelf.homes
    this.manifest = shelf.manifest
    this.entry = shelf.entry
    this.signal = shelf.signal
    this.net = shelf.net
    this.credited = shelf.credited
    this.arrived = shelf.arrived
    this.pace = new Pace(LULL, shelf.signal, shelf.quieted)
  }

  matesOf(site: Site, owner: string): string[] {
    return this.owners.get(site.key)?.get(owner) ?? []
  }

  async transparent(site: Site, post: Post): Promise<boolean> {
    return (await this.alpha(site, post)) === true
  }

  // Whether the post's file carries an alpha channel, or undefined where its head could not be fetched.
  async alpha(site: Site, post: Post): Promise<boolean | undefined> {
    const known = shelfIn(this.probed, site)
    const cached = known.get(post.id)

    if (cached !== undefined) {
      return cached
    }

    try {
      const found = await this.net.locate(site, post, this.signal)
      const from = fileOf(site, post)

      const alpha =
        (found === undefined ? await this.net.headOf(from.site, from.url, this.signal) : found)?.alpha === true

      known.set(post.id, alpha)

      return alpha
    } catch {
      return undefined
    }
  }

  owned(site: Site, id: number, owner: string): void {
    shelfIn(this.postOwners, site).set(id, owner)
  }

  credit(pick: Pick, signal: AbortSignal): Promise<void> {
    const { site, post } = pick

    if (!uncredited(site, post)) {
      return Promise.resolve()
    }

    const key = postKey(site, post.id)
    let job = this.crediting.get(key)

    if (!job) {
      job = this.credits(pick, signal).finally(() => this.crediting.delete(key))
      this.crediting.set(key, job)
    }

    return job
  }

  links(names: readonly string[]): Record<string, string[]> {
    const known = shelfIn(this.profiled, LENDER)

    return Object.fromEntries(
      names.flatMap((name): [string, string[]][] => {
        const urls = known.get(name)?.urls ?? []

        return urls.length > 0 ? [[name, urls]] : []
      }),
    )
  }

  profile(pick: Pick, signal: AbortSignal): Promise<void> {
    return this.credit(pick, signal).then(() => this.profiles(pick.post.named.artist, signal))
  }

  async mateOwners(site: Site): Promise<Map<string, string[]>> {
    const cached = this.owners.get(site.key)

    if (cached) {
      return cached
    }

    const found = origins(this.homes.dataHome)
    const known = shelfIn(this.postOwners, site)

    const works = this.manifest.works
    const shelf = shelfOf(this.entry, works)

    const siblings = this.manifest.palettes.flatMap((sibling) => {
      const origin = found.get(sibling.name)

      return shelfOf(sibling, works) === shelf && sibling.name !== this.entry.name && origin?.site === site.key
        ? [{ name: sibling.name, id: origin.id }]
        : []
    })

    const asked = await Promise.all(
      siblings.map(async (sibling) => {
        const owner = known.get(sibling.id)

        if (owner !== undefined) {
          return { ...sibling, owner }
        }

        try {
          return { ...sibling, owner: (await this.net.fetchPost(site, sibling.id, this.signal))?.owner ?? '' }
        } catch {
          return undefined
        }
      }),
    )

    const byPalette = new Map<string, string>()

    for (const sibling of asked) {
      if (sibling) {
        known.set(sibling.id, sibling.owner)
        byPalette.set(sibling.name, sibling.owner)
      }
    }

    const owners = mates(byPalette)
    this.owners.set(site.key, owners)

    return owners
  }

  cached(
    site: Site,
    path: string,
    url: string,
    progress?: (got: number, size: number) => void,
    post?: number,
  ): Promise<number> {
    if (existsSync(path)) {
      return Promise.resolve(statSync(path).size)
    }

    let coming = this.inflight.get(path)

    if (!coming || coming.stop.signal.aborted) {
      coming = this.fetch(site, path, url, progress)
    }

    if (post === undefined) {
      coming.held = true
    } else {
      coming.posts.add(post)
    }

    return coming.job
  }

  letGo(but: ReadonlySet<number>): void {
    for (const coming of this.inflight.values()) {
      if (!coming.held && ![...coming.posts].some((post) => but.has(post))) {
        coming.stop.abort()
      }
    }
  }

  private fetch(site: Site, path: string, url: string, progress?: (got: number, size: number) => void): Coming {
    const stop = new AbortController()
    const ended = () => stop.abort(this.signal.reason)

    if (this.signal.aborted) {
      ended()
    } else {
      this.signal.addEventListener('abort', ended, { once: true })
    }

    const job = (async () => {
      try {
        const bytes = await this.net.fetchBytes(site, url, stop.signal, progress)
        writeAtomic(path, bytes)
        this.pace.came(site.key)
        this.arrived(site.key)

        return bytes.length
      } finally {
        this.signal.removeEventListener('abort', ended)

        if (this.inflight.get(path)?.stop === stop) {
          this.inflight.delete(path)
        }
      }
    })()

    const coming: Coming = { job, stop, posts: new Set(), held: false }
    this.inflight.set(path, coming)

    return coming
  }

  private async profiles(names: readonly string[], signal: AbortSignal): Promise<void> {
    const known = shelfIn(this.profiled, LENDER)
    const due = names.filter((name) => !this.asking.has(name) && !known.has(name))

    if (due.length > 0) {
      const job = this.net
        .fetchProfiles(due, signal, true)
        .then(
          (found) => {
            for (const name of due) {
              known.set(name, { urls: found.get(name) ?? [] })
            }

            this.credited()
          },
          () => {},
        )
        .finally(() => {
          for (const name of due) {
            this.asking.delete(name)
          }
        })

      for (const name of due) {
        this.asking.set(name, job)
      }
    }

    await Promise.all(names.flatMap((name) => this.asking.get(name) ?? []))
  }

  private async credits({ site, post }: Pick, signal: AbortSignal): Promise<void> {
    const known = shelfIn(this.creditsOf, site)
    let found = known.get(post.id)

    if (!found) {
      try {
        found = await this.net.fetchCredits(site, post.id, signal)
      } catch {
        return
      }

      if (!found?.owner) {
        return
      }

      known.set(post.id, found)
    }

    credit(post, found)
    this.credited()
  }
}
