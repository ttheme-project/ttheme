import type { Art } from '@/lib/art'
import type { Place } from '@/lib/categories'
import type { Repo } from '@/lib/facts'
import type { Casts, People } from '@/lib/found'
import type { Lineage } from '@/lib/lineage'
import type { Skill } from '@/lib/skill'
import { isRecord } from '../src/core/record.ts'
import { INDEX_URL, type Shown } from '../src/store/marketplace-index.ts'

export const DATA_URL = new URL('site.json', INDEX_URL).href

const FORMAT = 1

export interface Collected {
  marketplaces: Shown[]
  works: unknown[]
  repo: Pick<Repo, 'stars' | 'pushedAt'>
  contributors: { login: string; id: number }[]
  skill: Skill
  art: Art
  casts: Casts
  people: People
  places: Record<string, readonly Place[]>
  lineages: Record<string, Lineage>
}

export type Part = keyof Collected

export interface SiteData extends Collected {
  format: typeof FORMAT
  silent: Partial<Record<Part, string>>
}

export function dataOf(parts: Collected, silent: SiteData['silent']): SiteData {
  return { format: FORMAT, ...parts, silent }
}

function isData(value: unknown): value is SiteData {
  return isRecord(value) && value.format === FORMAT
}

export function parseData(text: string): SiteData | undefined {
  const data: unknown = JSON.parse(text)

  return isData(data) ? data : undefined
}
