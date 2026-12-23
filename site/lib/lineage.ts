import { familyOf, type FamilyWork, holdersOf, titleOf } from '@/lib/found'
import { capitalize, plural } from '@/lib/utils'
import type { Work } from '../../src/core/commons.ts'
import { slugOfTag, type TaggedWork } from '../../src/core/names.ts'

export interface Upper {
  id: string
  name: string
}

export interface Branch {
  id: string | null
  name: string
  medium: string | null
  from: number | null
  to: number | null
  works: number
}

export interface Lineage {
  above: Upper[]
  branches: Branch[]
}

export interface Above extends Upper {
  slug: string
  above: string[]
}

export type Listed = ReadonlyMap<string, Upper>

export const NO_LINEAGE: Lineage = { above: [], branches: [] }

export function listedOf(works: readonly Pick<Work, 'id' | 'name' | 'danbooru'>[]): Listed {
  return new Map(
    works.flatMap(({ id, name, danbooru }) => {
      const slug = danbooru === undefined ? undefined : slugOfTag(danbooru)

      return slug === undefined ? [] : [[slug, { id, name }] as const]
    }),
  )
}

export function worksIn({ branches }: Lineage): number {
  return branches.reduce((sum, branch) => sum + branch.works, 0)
}

export function yearsOf({ from, to }: Branch): string | null {
  return from === null ? null : from === to || to === null ? String(from) : `${from}–${to}`
}

export function factsOf(branch: Branch): string {
  const kind = branch.works > 1 ? plural(branch.works, 'work') : branch.medium

  return capitalize([kind, yearsOf(branch)].filter((fact) => fact !== null).join(', '))
}

export function aboveOf(slug: string, members: readonly TaggedWork[]): string[] {
  const [holder] = holdersOf(slug, members)
  const ups = (holder?.lineage ?? []).flatMap((tag) => slugOfTag(tag) ?? [])

  return [...new Set(ups)].filter((up) => up !== slug)
}

export function upperOf(slug: string, members: readonly TaggedWork[], listed: Listed): Above {
  const known = listed.get(slug)

  return {
    slug,
    id: known?.id ?? slug,
    name: known?.name ?? titleOf(slug, holdersOf(slug, members)).name,
    above: aboveOf(slug, members),
  }
}

export function trailOf(uppers: readonly Above[]): Upper[] {
  const trail: Upper[] = []

  for (let left = [...uppers]; left.length > 0;) {
    const under = (one: Above) => left.filter((other) => one.above.includes(other.slug))
    const [next] = left.toSorted((a, b) => under(b).length - under(a).length)

    if (!next) break
    trail.unshift({ id: next.id, name: next.name })
    left = under(next).filter((other) => other !== next)
  }

  return trail
}

function branchOf(id: string | null, name: string, works: readonly FamilyWork[]): Branch {
  const years = works.flatMap((work) => work.year ?? [])
  const media = new Set(works.map((work) => work.medium))

  return {
    id,
    name,
    medium: media.size === 1 ? ([...media][0] ?? null) : null,
    from: years.length > 0 ? Math.min(...years) : null,
    to: years.length > 0 ? Math.max(...years) : null,
    works: works.length,
  }
}

export function branchesOf(slug: string, members: readonly TaggedWork[], listed: Listed): Branch[] {
  const lines = new Map<string, readonly string[]>()

  for (const { tags, lineage } of members) {
    for (const tag of tags) if (!lines.has(tag)) lines.set(tag, lineage)
  }

  const here = (tag: string) => slugOfTag(tag) === slug
  const inside = (tag: string) => !here(tag) && (lines.get(tag) ?? []).some(here)
  const next = (tag: string) => inside(tag) && !(lines.get(tag) ?? []).some(inside)
  const series = new Map<string, TaggedWork[]>()
  const single: TaggedWork[] = []

  for (const member of members) {
    const tag = [...member.tags, ...member.lineage].find(next)
    const at = tag === undefined ? undefined : slugOfTag(tag)

    if (at === undefined) single.push(member)
    else series.set(at, [...(series.get(at) ?? []), member])
  }

  return [
    ...[...series].map(([at, group]) => {
      const { id, name } = upperOf(at, group, listed)

      return branchOf(id, name, familyOf(group))
    }),
    ...familyOf(single).map((work) => branchOf(null, work.name, [work])),
  ]
    .filter((branch) => branch.works > 0)
    .toSorted((a, b) => (a.from ?? Infinity) - (b.from ?? Infinity))
}
