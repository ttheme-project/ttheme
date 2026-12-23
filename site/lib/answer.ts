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
): NamesAnswer {
  const named = namedWorks(hits, works)

  return {
    works: [...named.works, ...named.above].filter((id) => shelved.has(id)),
    above: named.above.filter((id) => shelved.has(id)),
    found,
    label: query,
    request: requestUrl(query),
    name: paletteNameOf(query) ?? null,
  }
}
