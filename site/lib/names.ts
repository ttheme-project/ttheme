import type { FoundMember, FoundWork } from '@/lib/found'
import { workPath } from '@/lib/works'
import { NEW_KEY } from '../../src/core/names.ts'

export const NAMES_PATH = '/names.json'

export const CAST_FILE = 'cast.json'

export const MOST_ASKED = 100

export const NAME_PAUSE = 300

export interface NamesAnswer {
  works: string[]
  beside: string[]
  found: FoundWork[]
  label: string
  request: string
  name: string | null
}

export interface CastAnswer {
  cast: FoundMember[]
}

export function foundBeside({ beside, found }: NamesAnswer, shown: readonly string[]): FoundWork[] {
  return shown.every((id) => beside.includes(id)) ? found : []
}

function asked(query: string): URLSearchParams {
  return new URLSearchParams({ q: query.normalize('NFKC').replace(/\s+/g, ' ').trim() })
}

export function namesPath(query: string): string {
  return `${NAMES_PATH}?${asked(query)}`
}

export function castPath(work: string, query: string): string {
  return `${workPath(work)}/${CAST_FILE}?${asked(query)}`
}

export function makePath(name: string | null): string {
  return `/builder?${new URLSearchParams({ [NEW_KEY]: name ?? '' })}`
}
