import type { FoundWork } from '@/lib/found'
import type { NamesAnswer } from '@/lib/names'
import type { Work } from '../../src/core/commons.ts'
import { namedWorks, type NameHit, paletteNameOf, requestUrl } from '../../src/core/names.ts'

export function answerOf(
  query: string,
  hits: readonly NameHit[],
  works: readonly Work[],
  shelved: ReadonlySet<string>,
  found: FoundWork[],
  inside: readonly string[] = [],
): NamesAnswer {
  const named = namedWorks(hits, works)
  const beside = [...new Set([...named.above, ...inside])].filter((id) => shelved.has(id))

  return {
    works: [...new Set([...named.works.filter((id) => shelved.has(id)), ...beside])],
    beside,
    found,
    label: query,
    request: requestUrl(query),
    name: paletteNameOf(query) ?? null,
  }
}
