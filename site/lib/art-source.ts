import { cachedSource } from '@kecan0406/aninames'
import {
  anilistCharacter,
  bangumiCharacter,
  characterPicture,
  keyArtOf,
  type Keys,
  liveCharacterFile,
  liveCover,
  type Picks,
  picksOf,
  picturesOf,
  type Reach,
} from '@kecan0406/aninames/pictures'
import type { Art, WorkArt } from '@/lib/art'
import { type Place, placesFrom, placesOf } from '@/lib/categories'
import {
  anilistIdsOf,
  castFrom,
  castLeads,
  type Casts,
  type CastWork,
  membersOf,
  MOST_CAST,
  type People,
  standingFor,
  untaken,
} from '@/lib/found'
import { aboveOf, branchesOf, type Lineage, listedOf, trailOf, upperOf, worksIn } from '@/lib/lineage'
import { langOf } from '@/lib/theme-entry'
import { AGENT } from '../../src/core/booru-terms.ts'
import type { Character, Work } from '../../src/core/commons.ts'
import { type CastMember, slugOfTag, type TaggedWork } from '../../src/core/names.ts'
import type { Shown } from '../../src/store/marketplace-index.ts'
import { liveSource, nameIndex } from '../../src/store/names.ts'

export const LIVE: Reach = { tries: 1, timeout: 3000, agent: AGENT }

const COLLECTING: Reach = { tries: 3, timeout: 5000, agent: AGENT }

const ONCE: Reach = { ...COLLECTING, tries: 1 }

const MOST_UNANSWERED = 24

const KEPT_MS = 30 * 24 * 60 * 60 * 1000

const INDEX_MS = 15_000

const AT_ONCE = 6

interface KeptPicture {
  file: string
  at: number
}

export interface RecordedCharacter extends Character {
  anilist?: number
  bangumi?: number
  picture?: string
  person?: string
}

export interface Recorded extends Omit<Work, 'characters'> {
  art?: Picks
  characters: RecordedCharacter[]
}

function table(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}
}

function shown(value: unknown): string | undefined {
  return typeof value === 'string' && value !== '' ? value : undefined
}

function counted(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : undefined
}

function address(value: unknown): string | undefined {
  return typeof value === 'string' && value.startsWith('https://') ? value : undefined
}

function picksIn(value: unknown): Picks {
  const art = table(value)
  const picture = address(art.picture)
  const tmdb = shown(art.tmdb)
  const anilist = counted(art.anilist)
  const steam = shown(art.steam)
  const igdb = shown(art.igdb)
  const bangumi = counted(art.bangumi)

  return {
    ...(picture ? { picture } : {}),
    ...(tmdb ? { tmdb } : {}),
    ...(anilist ? { anilist } : {}),
    ...(steam ? { steam } : {}),
    ...(igdb ? { igdb } : {}),
    ...(bangumi ? { bangumi } : {}),
  }
}

function recordedCharacter(value: unknown): RecordedCharacter[] {
  const raw = table(value)
  const id = shown(raw.id)

  if (!id) return []
  const danbooru = shown(raw.danbooru)
  const anilist = counted(raw.anilist)
  const bangumi = counted(raw.bangumi)
  const picture = address(raw.picture)
  const person = shown(raw.person)
  const native = Array.isArray(raw.native) ? raw.native.flatMap((name) => shown(name) ?? []) : []
  const also = Array.isArray(raw.also) ? raw.also.flatMap((work) => shown(work) ?? []) : []

  return [
    {
      id,
      ...(native.length > 0 ? { native } : {}),
      ...(danbooru ? { danbooru } : {}),
      ...(also.length > 0 ? { also } : {}),
      ...(raw.sites ? { sites: raw.sites as Record<string, string[]> } : {}),
      ...(anilist ? { anilist } : {}),
      ...(bangumi ? { bangumi } : {}),
      ...(picture ? { picture } : {}),
      ...(person ? { person } : {}),
    },
  ]
}

export function recordedWorks(doc: unknown): Recorded[] {
  const works = table(doc).works

  return (Array.isArray(works) ? works : []).flatMap((value) => {
    const raw = table(value)
    const id = shown(raw.id)
    const name = shown(raw.name)

    if (!id || !name) return []
    const native = shown(raw.native)
    const danbooru = shown(raw.danbooru)

    return [
      {
        id,
        name,
        ...(native ? { native } : {}),
        ...(danbooru ? { danbooru } : {}),
        art: picksIn(raw.art),
        characters: (Array.isArray(raw.characters) ? raw.characters : []).flatMap(recordedCharacter),
      },
    ]
  })
}

export function withPalettes(works: readonly unknown[], palettes: ReadonlySet<string>): unknown[] {
  return works.map((value) => {
    const work = table(value)
    const cast = Array.isArray(work.characters) ? work.characters : []

    const held = cast.filter((character) => {
      const subject = `${String(work.id)}/${String(table(character).id)}`

      return palettes.has(subject) || work.lead === subject
    })

    return { ...work, characters: held }
  })
}

export function worksShown(
  recorded: readonly unknown[],
  marketplaces: readonly Pick<Shown, 'palettes' | 'works'>[],
  subjects: readonly string[],
): Recorded[] {
  const shown = new Set([...subjects, ...marketplaces.flatMap((one) => one.palettes.flatMap((p) => p.subject ?? []))])
  const works = recordedWorks({ works: withPalettes(recorded, shown) })
  const known = new Set(works.map((work) => work.id))
  const proposed = marketplaces.flatMap((one) => one.works).filter((work) => !known.has(work.id))

  return [...works, ...proposed.map((work) => ({ ...work, characters: work.characters ?? [] }))]
}

type Index = ReturnType<typeof nameIndex>

type Asked = Pick<Index, 'tagged' | 'title' | 'person'>

let shared: Index | undefined

export function keepIndexIn(dir: string): void {
  shared = nameIndex(cachedSource(liveSource(), dir, { maxAge: 0 }))
}

function theIndex(): Index {
  shared ??= nameIndex(liveSource())

  return shared
}

async function eachOf<T>(items: readonly T[], run: (item: T) => Promise<void>): Promise<void> {
  const waiting = [...items]

  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (let item = waiting.shift(); item; item = waiting.shift()) {
        await run(item)
      }
    }),
  )
}

async function membersIn(index: Asked, work: Recorded): Promise<TaggedWork[]> {
  const slug = work.danbooru ? slugOfTag(work.danbooru) : undefined

  if (slug) return membersOf(slug, await index.tagged(slug, AbortSignal.timeout(INDEX_MS)))
  const title = await index.title(work.native ?? work.name, AbortSignal.timeout(INDEX_MS))

  return title ? [title] : []
}

async function coverOfTag(index: Asked, tag: string): Promise<string | null> {
  const slug = slugOfTag(tag)
  const tagged = slug ? membersOf(slug, await index.tagged(slug, AbortSignal.timeout(INDEX_MS))) : []
  const title = await index.title(tag.replace(/_/g, ' '), AbortSignal.timeout(INDEX_MS))
  const subject = picksOf([...tagged, ...(title ? [title] : [])]).bangumi

  return subject ? (await liveCover(subject, COLLECTING, 'common')).value : null
}

export class BangumiPictures {
  readonly #kept: Map<number, KeptPicture>
  readonly #ask: (id: number) => Promise<{ value: string | null; settled: boolean }>
  #unanswered = 0

  constructor(kept: Record<string, KeptPicture> = {}, ask = (id: number) => liveCharacterFile(id, ONCE)) {
    this.#kept = new Map(Object.entries(kept).map(([id, picture]) => [Number(id), picture]))
    this.#ask = ask
  }

  async of(id: number, now = Date.now()): Promise<string | null> {
    const kept = this.#kept.get(id)

    if (kept && now - kept.at < KEPT_MS) return kept.file

    if (this.#unanswered < MOST_UNANSWERED) {
      const { value, settled } = await this.#ask(id)

      if (value) this.#kept.set(id, { file: value, at: now })
      else if (settled) this.#kept.delete(id)
      else this.#unanswered += 1

      if (settled) return value
    }

    return kept?.file ?? characterPicture(id)
  }

  kept(): Record<string, KeptPicture> {
    return Object.fromEntries(this.#kept)
  }
}

async function slotOf(
  index: Asked,
  character: RecordedCharacter,
  pictures: ReadonlyMap<number, string>,
  bangumiPictures: BangumiPictures,
) {
  if (character.picture) return character.picture
  const held = character.anilist ? pictures.get(character.anilist) : undefined

  if (held) return held

  if (character.bangumi) {
    const file = await bangumiPictures.of(character.bangumi)

    if (file) return file
  }

  if (!character.danbooru) return null
  const member = await index.person(character.danbooru, AbortSignal.timeout(INDEX_MS))

  if (!member) return coverOfTag(index, character.danbooru)
  const bangumi = bangumiCharacter(member)
  const file = bangumi ? await bangumiPictures.of(bangumi) : null

  if (file) return file
  const anilist = anilistCharacter(member)

  return anilist ? ((await picturesOf([anilist], COLLECTING)).get(anilist) ?? null) : null
}

async function artOf(
  index: Asked,
  work: Recorded,
  keys: Keys,
  pictures: ReadonlyMap<number, string>,
  bangumiPictures: BangumiPictures,
): Promise<{ art: WorkArt; settled: boolean }> {
  const members = await membersIn(index, work)
  const key = await keyArtOf([work.art ?? {}, picksOf(members)], keys, COLLECTING)
  const cast: WorkArt['cast'] = {}

  await eachOf(work.characters, async (character) => {
    const picture = await slotOf(index, character, pictures, bangumiPictures)

    if (picture) cast[character.id] = picture
  })

  return { art: { art: key.value, cast }, settled: key.settled }
}

export interface FoundArt {
  art: Art
  unsettled: string[]
}

export async function fetchArt(
  works: readonly Recorded[],
  keys: Keys,
  last: Art,
  bangumiPictures = new BangumiPictures(),
  index: Asked = theIndex(),
): Promise<FoundArt> {
  const ids = works.flatMap((work) => work.characters.flatMap((character) => character.anilist ?? []))
  const pictures = await picturesOf(ids, COLLECTING).catch(() => undefined)
  const found = new Map<string, WorkArt>()
  const unsettled = new Set<string>()

  await eachOf(works, async (work) => {
    const before = Object.hasOwn(last, work.id) ? last[work.id] : undefined
    const unnamed = !pictures && work.characters.some(({ anilist, picture }) => anilist && !picture)

    const now = unnamed
      ? undefined
      : await artOf(index, work, keys, pictures ?? new Map(), bangumiPictures).catch(() => undefined)

    if (now?.settled) {
      found.set(work.id, now.art)

      return
    }

    unsettled.add(work.id)
    found.set(work.id, { art: before?.art ?? now?.art.art ?? null, cast: now?.art.cast ?? before?.cast ?? {} })
  })

  return {
    art: Object.fromEntries(works.flatMap(({ id }) => (found.has(id) ? [[id, found.get(id) as WorkArt]] : []))),
    unsettled: works.flatMap(({ id }) => (unsettled.has(id) ? [id] : [])),
  }
}

export async function fetchCasts(works: readonly CastWork[]): Promise<Casts> {
  const index = theIndex()
  const found = new Map<string, CastMember[]>()

  for (const work of works) {
    const slug = slugOfTag(work.tag)

    if (!slug) continue

    const members = await index.cast(slug, AbortSignal.timeout(INDEX_MS), MOST_CAST)

    found.set(work.id, untaken(castLeads(members), work.held))
  }

  const pictures = await picturesOf(anilistIdsOf([...found.values()].flat()), COLLECTING)
  const casts: Casts = {}

  for (const work of works) {
    const members = found.get(work.id) ?? []

    if (members.length > 0) casts[work.id] = castFrom(members, pictures, work.lang)
  }

  return casts
}

export async function fetchPlaces(
  works: readonly Pick<Work, 'id' | 'danbooru'>[],
): Promise<Record<string, readonly Place[]>> {
  const index = theIndex()
  const found: Record<string, readonly Place[]> = {}

  for (const work of works) {
    const slug = work.danbooru ? slugOfTag(work.danbooru) : undefined

    if (!slug || placesOf(work.id, []).length > 0) continue
    const members = membersOf(slug, await index.tagged(slug, AbortSignal.timeout(INDEX_MS)))
    const places = placesFrom(standingFor(slug, members))

    if (places.length > 0) found[work.id] = places
  }

  return found
}

export async function fetchLineages(
  works: readonly Pick<Work, 'id' | 'name' | 'danbooru'>[],
): Promise<Record<string, Lineage>> {
  const index = theIndex()
  const listed = listedOf(works)
  const found: Record<string, Lineage> = {}

  const membersAt = async (slug: string) => membersOf(slug, await index.tagged(slug, AbortSignal.timeout(INDEX_MS)))

  for (const [slug, { id }] of listed) {
    const members = await membersAt(slug)
    const above = aboveOf(slug, members).map(async (up) => upperOf(up, await membersAt(up), listed))
    const lineage = { above: trailOf(await Promise.all(above)), branches: branchesOf(slug, members, listed) }

    if (lineage.above.length > 0 || worksIn(lineage) > 1) found[id] = lineage
  }

  return found
}

export async function fetchPeople(works: readonly Recorded[]): Promise<People> {
  const index = theIndex()
  const people: People = {}

  for (const work of works) {
    const lang = work.native ? langOf(work.native, true) : null

    for (const character of work.characters) {
      const subject = `${work.id}/${character.id}`

      if (character.person) {
        people[subject] = character.person
      } else if (character.danbooru) {
        const member = await index.person(character.danbooru, AbortSignal.timeout(INDEX_MS))
        const name = member ? castFrom([member], new Map(), lang)[0]?.name : undefined

        if (name) people[subject] = name
      }
    }
  }

  return people
}

export function castWorks(works: readonly Work[]): CastWork[] {
  return works.flatMap((work) =>
    work.danbooru
      ? [
          {
            id: work.id,
            tag: work.danbooru,
            lang: work.native ? langOf(work.native, true) : null,
            held: work.characters.map((character) => ({
              id: character.id,
              keys: [
                ...(character.danbooru ? [character.danbooru] : []),
                ...Object.values(character.sites ?? {}).flat(),
                ...(character.native ?? []),
              ],
            })),
          },
        ]
      : [],
  )
}
