import { type KeyArt, pictureOf } from '@/lib/art'
import { commons } from '@/lib/builtin'
import { castFor, personOf } from '@/lib/cast'
import { type Place, placesOf } from '@/lib/categories'
import type { FoundCast } from '@/lib/found'
import type { Shelf } from '@/lib/gallery'
import { artFor, lineageOf, placesFoundFor } from '@/lib/key-art'
import type { Lineage } from '@/lib/lineage'
import { listedWorks } from '@/lib/marketplaces'
import { langOf } from '@/lib/theme-entry'
import { BUILTIN, type Theme, type WorkRef } from '@/lib/themes'
import { byWork, type CastPick, type CastSlot, leadOf, swatchStyle } from '@/lib/works'
import { mergeWorks, type Work, workOf, workOfListed } from '../../src/core/commons.ts'

export interface WorkMarket {
  shelf: Shelf
  palettes: Theme[]
  works: number
}

export interface WorkPage {
  work: WorkRef
  lead: Theme
  art: KeyArt | null
  cast: CastSlot[]
  picks: CastPick[]
  more: FoundCast[]
  findable: boolean
  markets: WorkMarket[]
  places: readonly Place[]
  lineage: Lineage
}

function cmp(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

function castOf(work: Work | undefined, ref: WorkRef, themes: readonly Theme[]): CastSlot[] {
  const art = artFor(ref.id)
  const listed = work?.characters ?? []
  const named = new Set(listed.map((character) => character.id))

  const strays = new Map(
    themes.flatMap((theme) =>
      theme.character && !named.has(theme.character.id)
        ? [[theme.character.id, theme.character.native?.[0] ?? null] as const]
        : [],
    ),
  )

  const known = workOf(commons.works, ref.id) !== undefined

  const tones = new Map(
    themes.flatMap((theme) => (theme.character ? [[theme.character.id, swatchStyle(theme)] as const] : [])),
  )

  const slots = [
    ...listed.map((character) => ({ id: character.id, native: character.native?.[0] ?? null })),
    ...[...strays].map(([id, native]) => ({ id, native })),
  ].map(({ id, native }) => {
    const person = personOf(ref.id, id)

    return {
      id,
      native: person ?? native,
      lang: !person && native ? langOf(native, known) : null,
      picture: pictureOf(art, id),
      tones: tones.get(id) ?? null,
      lead: ref.lead === `${ref.id}/${id}`,
    }
  })

  return slots.toSorted((a, b) => Number(b.lead) - Number(a.lead))
}

function orderOf(themes: readonly Theme[], cast: CastSlot[], lead: Theme): Theme[] {
  const at = (theme: Theme) => {
    const index = cast.findIndex((slot) => slot.id === theme.character?.id)

    return index < 0 ? cast.length : index
  }

  return themes.toSorted((a, b) => Number(b === lead) - Number(a === lead) || at(a) - at(b) || cmp(a.name, b.name))
}

function picksOf(cast: readonly CastSlot[], themes: readonly Theme[]): CastPick[] {
  const known = cast.flatMap((slot) =>
    themes.flatMap((theme) => (theme.character?.id === slot.id ? [{ slot, theme }] : [])),
  )

  const loose = themes.flatMap((theme) =>
    theme.character
      ? []
      : [
          {
            slot: { id: theme.name, native: null, lang: null, picture: null, tones: swatchStyle(theme), lead: false },
            theme,
          },
        ],
  )

  return [...known, ...loose]
}

function restOf(cast: readonly CastSlot[], picks: readonly CastPick[]): FoundCast[] {
  return cast.flatMap((slot) =>
    picks.some((pick) => pick.slot === slot) ? [] : [{ name: slot.id, native: slot.native, picture: slot.picture }],
  )
}

export function workPages(themes: readonly Theme[], shelves: readonly Shelf[]): Map<string, WorkPage> {
  const works = mergeWorks(commons.works, listedWorks.map(workOfListed))
  const pages = new Map<string, WorkPage>()

  for (const group of byWork(themes)) {
    const ref = group.work

    if (!ref) continue
    const lead = leadOf(group)
    const cast = castOf(workOf(works, ref.id), ref, group.themes)

    const markets = shelves
      .toSorted((a, b) => Number(b.id === BUILTIN) - Number(a.id === BUILTIN))
      .flatMap((shelf) => {
        const palettes = orderOf(
          group.themes.filter((theme) => theme.marketplace === shelf.id),
          cast,
          lead,
        )

        const held = byWork(shelf.palettes).filter((one) => one.work !== null).length

        return palettes.length > 0 ? [{ shelf, palettes, works: held }] : []
      })

    const picks = picksOf(
      cast,
      markets.flatMap((market) => market.palettes),
    )

    pages.set(ref.id, {
      work: ref,
      lead,
      art: artFor(ref.id)?.art ?? null,
      cast,
      picks,
      more: [...restOf(cast, picks), ...castFor(ref.id)],
      findable: works.some((work) => work.id === ref.id && Boolean(work.danbooru)),
      markets,
      places: placesOf(ref.id, placesFoundFor(ref.id)),
      lineage: lineageOf(ref.id),
    })
  }

  return pages
}
