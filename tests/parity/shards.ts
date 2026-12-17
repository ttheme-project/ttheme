import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import type { Term } from './terms.ts'

export interface Walk {
  term: Term
  journey: string
  ms: number
}

export interface Part {
  walks: Walk[]
  lanes: Map<Term, number>
}

export const nameOf = (walk: Pick<Walk, 'term' | 'journey'>) => `${walk.term} ${walk.journey}`

export function readTimes(file: string | undefined): Map<string, number> {
  const seen = new Map<string, number[]>()

  if (!file || !existsSync(file)) {
    return new Map()
  }

  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const [term, journey, ms] = line.split('\t')

    if (term && journey && ms && /^\d{1,7}$/.test(ms)) {
      seen.set(`${term} ${journey}`, [...(seen.get(`${term} ${journey}`) ?? []), Number(ms)])
    }
  }

  return new Map([...seen].map(([name, all]) => [name, all.reduce((sum, ms) => sum + ms, 0) / all.length]))
}

const median = (all: number[]) => [...all].sort((a, b) => a - b)[Math.floor((all.length - 1) / 2)]

export function weigh(pairs: readonly Pick<Walk, 'term' | 'journey'>[], times: Map<string, number>): Walk[] {
  const known = pairs.flatMap((pair) => {
    const ms = times.get(nameOf(pair))

    return ms === undefined ? [] : [{ ...pair, ms }]
  })

  const overall = median(known.map((walk) => walk.ms)) ?? 1

  return pairs.map((pair) => ({
    ...pair,
    ms:
      times.get(nameOf(pair)) ?? median(known.flatMap((walk) => (walk.term === pair.term ? [walk.ms] : []))) ?? overall,
  }))
}

export function partition(walks: readonly Walk[], shards: number, lanes: number): Part[] {
  const total = walks.reduce((sum, walk) => sum + walk.ms, 0)
  const parts: Part[] = Array.from({ length: shards }, () => ({ walks: [], lanes: new Map() }))
  let before = 0

  for (const walk of walks) {
    const at = total > 0 ? Math.min(shards - 1, Math.floor(((before + walk.ms / 2) / total) * shards)) : 0
    parts[at]?.walks.push(walk)
    before += walk.ms
  }

  for (const part of parts) {
    part.walks.sort((a, b) => b.ms - a.ms)
    const work = Map.groupBy(part.walks, (walk) => walk.term)

    for (const term of work.keys()) {
      part.lanes.set(term, 1)
    }

    const load = (term: Term) =>
      (work.get(term) ?? []).reduce((sum, walk) => sum + walk.ms, 0) / (part.lanes.get(term) ?? 1)

    for (let left = lanes - part.lanes.size; left > 0; left--) {
      const open = [...work.keys()].filter((term) => (part.lanes.get(term) ?? 0) < (work.get(term)?.length ?? 0))
      const busiest = open.sort((a, b) => load(b) - load(a))[0]

      if (busiest === undefined) {
        break
      }

      part.lanes.set(busiest, (part.lanes.get(busiest) ?? 0) + 1)
    }
  }

  return parts
}

export function unsplit(walks: readonly Walk[], parts: readonly Part[]): string[] {
  const count = new Map<string, number>()

  for (const walk of parts.flatMap((part) => part.walks)) {
    count.set(nameOf(walk), (count.get(nameOf(walk)) ?? 0) + 1)
  }

  const all = new Set(walks.map(nameOf))

  return [
    ...walks.flatMap((walk) =>
      count.get(nameOf(walk)) === 1 ? [] : [`${nameOf(walk)} is in ${count.get(nameOf(walk)) ?? 0} shards`],
    ),
    ...[...count.keys()].flatMap((name) => (all.has(name) ? [] : [`${name} is no walk`])),
  ]
}

export function fingerprint(parts: readonly Part[]): string {
  return createHash('sha256')
    .update(parts.map((part) => part.walks.map(nameOf).sort().join(',')).join('|'))
    .digest('hex')
    .slice(0, 12)
}
