import { keyArtOf, type Keys, type Live, livePictures, picksOf } from '@kecan0406/aninames/pictures'
import { answerOf } from '@/lib/answer'
import { castWorks, LIVE } from '@/lib/art-source'
import { commons, themes } from '@/lib/builtin'
import { personOf } from '@/lib/cast'
import { placesFrom, placesOf } from '@/lib/categories'
import {
  anilistIdsOf,
  castFrom,
  castLeads,
  type FoundCast,
  type FoundMember,
  type FoundPage,
  foundSlugs,
  type FoundWork,
  heldNamed,
  holdersOf,
  membersFound,
  membersOf,
  MOST_CAST,
  slugLike,
  standingFor,
  titleOf,
} from '@/lib/found'
import { type Above, aboveOf, type Branch, branchesOf, listedOf, trailOf, type Upper, upperOf } from '@/lib/lineage'
import { listedWorks, marketplaces } from '@/lib/marketplaces'
import type { NamesAnswer } from '@/lib/names'
import { insideOf, nearOf } from '@/lib/near'
import { mergeWorks, workOfListed } from '../../src/core/commons.ts'
import { namedWorks, slugOfTag } from '../../src/core/names.ts'
import { liveSource, nameIndex } from '../../src/store/names.ts'

const KEEP_MS = 6 * 60 * 60 * 1000

const MOST_KEPT = 500

const FOUND_MS = 6000

const KEYS: Keys = {
  ...(process.env.TMDB_TOKEN ? { tmdb: process.env.TMDB_TOKEN } : {}),
  ...(process.env.TWITCH_CLIENT_ID && process.env.TWITCH_CLIENT_SECRET
    ? { twitch: { id: process.env.TWITCH_CLIENT_ID, secret: process.env.TWITCH_CLIENT_SECRET } }
    : {}),
  ...(process.env.BANGUMI_TOKEN ? { bangumi: process.env.BANGUMI_TOKEN } : {}),
}

const index = nameIndex(liveSource())

const works = mergeWorks(commons.works, listedWorks.map(workOfListed))

const taken = new Set(works.flatMap((work) => [work.id, slugOfTag(work.danbooru ?? '') ?? work.id]))

const listed = listedOf(works)

const castable = new Map(castWorks(works).map((work) => [work.id, work]))

const every = [...themes, ...marketplaces.flatMap((marketplace) => marketplace.palettes)]

const shelved = new Set(
  every.flatMap((theme) => [theme.work, ...theme.also].flatMap((work) => (work ? [work.id] : []))),
)

interface Kept<T> {
  at: number
  value: Promise<T>
}

interface Resolved {
  work: FoundWork
  branches: Branch[]
  above: string[]
  inside: string[]
  settled: boolean
}

const resolved = new Map<string, Kept<Resolved | null>>()

const casts = new Map<string, Kept<Live<FoundCast[]>>>()

const uppers = new Map<string, Kept<Above>>()

function kept<K, T>(store: Map<K, Kept<T>>, key: K, make: () => Promise<T>, settled: (value: T) => boolean) {
  const now = Date.now()
  const known = store.get(key)

  if (known && now - known.at < KEEP_MS) return known.value
  const value = make()
  store.set(key, { at: now, value })

  for (const old of store.keys()) {
    if (store.size <= MOST_KEPT) break
    store.delete(old)
  }

  const forget = () => {
    if (store.get(key)?.value === value) store.delete(key)
  }

  value.then((done) => (settled(done) ? undefined : forget()), forget)

  return value
}

function resolve(slug: string): Promise<Resolved | null> {
  return kept(
    resolved,
    slug,
    async () => {
      const members = membersOf(slug, await index.tagged(slug, AbortSignal.timeout(FOUND_MS)))

      if (members.length === 0) return null
      const art = await keyArtOf([picksOf(members)], KEYS, LIVE)

      return {
        work: {
          id: slug,
          ...titleOf(slug, holdersOf(slug, members), members),
          art: art.value,
          places: placesOf(slug, placesFrom(standingFor(slug, members))),
        },
        branches: branchesOf(slug, members, listed),
        above: aboveOf(slug, members),
        inside: insideOf(members, listed),
        settled: art.settled,
      }
    },
    (done) => done === null || done.settled,
  )
}

export async function lookUp(query: string, signal: AbortSignal): Promise<{ answer: NamesAnswer; settled: boolean }> {
  const hits = await index.search(query, signal)
  const named = namedWorks(hits, works)
  const slugs = named.works.some((id) => shelved.has(id)) ? [] : foundSlugs(named.unknown, taken)
  const looked = await Promise.all(slugs.map((slug) => resolve(slug).catch(() => undefined)))
  const found = looked.flatMap((each) => (each ? [each.work] : []))

  if (slugs.length > 0 && looked.every((each) => each === undefined)) {
    throw new Error(`the works of ${query} did not load`)
  }

  return {
    answer: answerOf(
      query,
      hits,
      works,
      shelved,
      found,
      looked.flatMap((each) => each?.inside ?? []),
    ),
    settled: looked.every((each) => each !== undefined && (each === null || each.settled)),
  }
}

function castOf(slug: string, lang: string | null): Promise<Live<FoundCast[]>> {
  return kept(
    casts,
    slug,
    async () => {
      const members = castLeads(await index.cast(slug, AbortSignal.timeout(FOUND_MS), MOST_CAST))
      const ids = anilistIdsOf(members)

      const pictures =
        ids.length > 0 ? await livePictures(ids, LIVE) : { value: new Map<number, string>(), settled: true }

      return { value: castFrom(members, pictures.value, lang), settled: pictures.settled }
    },
    (done) => done.settled,
  )
}

async function trailTo(slugs: readonly string[]): Promise<Live<Upper[]>> {
  const found = await Promise.all(
    slugs.map((slug) =>
      kept(
        uppers,
        slug,
        async () => upperOf(slug, membersOf(slug, await index.tagged(slug, AbortSignal.timeout(FOUND_MS))), listed),
        () => true,
      ).catch(() => undefined),
    ),
  )

  return { value: trailOf(found.flatMap((upper) => upper ?? [])), settled: !found.includes(undefined) }
}

export async function foundPage(slug: string): Promise<{ page: FoundPage; settled: boolean } | null> {
  if (!slugLike(slug) || taken.has(slug)) return null
  const found = await resolve(slug)

  if (!found) return null
  const [cast, above] = await Promise.all([castOf(slug, found.work.lang), trailTo(found.above)])

  return {
    page: {
      work: found.work,
      cast: cast.value,
      lineage: { above: above.value, branches: found.branches },
      near: nearOf(every, [...found.inside, ...found.above.flatMap((up) => listed.get(up)?.id ?? [])]),
    },
    settled: found.settled && cast.settled && above.settled,
  }
}

export async function castNamed(id: string, query: string, signal: AbortSignal): Promise<FoundMember[] | null> {
  const listed = castable.get(id)
  const slug = listed ? slugOfTag(listed.tag) : slugLike(id) && !taken.has(id) ? id : undefined

  if (!slug) return null
  const lang = listed ? listed.lang : (await resolve(slug))?.work.lang

  if (lang === undefined) return null

  const held = listed?.held ?? []
  const tags = held.flatMap((holder) => holder.keys)
  const found = membersFound(await index.find(query, slug, tags, MOST_CAST, signal), held, lang)

  const holding = found.flatMap((member) =>
    member.palette === null ? [] : [{ ...member, name: personOf(id, member.palette) ?? member.name }],
  )

  const palettes = new Set(holding.map((member) => member.palette))

  const local = heldNamed(query, held)
    .filter((holder) => !palettes.has(holder.id))
    .map((holder) => ({ name: personOf(id, holder.id) ?? holder.id, native: null, picture: null, palette: holder.id }))

  return [...holding, ...local, ...found.filter((member) => member.palette === null)]
}

export function prime(signal: AbortSignal): Promise<void> {
  return index.open(signal)
}
