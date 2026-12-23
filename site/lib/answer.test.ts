import { expect, test } from 'bun:test'
import { answerOf } from '@/lib/answer'
import type { FoundWork } from '@/lib/found'
import { foundBeside } from '@/lib/names'
import type { Work } from '../../src/core/commons.ts'
import type { NameHit } from '../../src/core/names.ts'

const works: Work[] = [
  { id: 'moonlit-harbor', name: 'Moonlit Harbor', danbooru: 'moonlit_harbor', characters: [] },
  { id: 'tidewater', name: 'Tidewater', danbooru: 'tidewater', characters: [] },
]

function hit(label: string, tags: string[]): NameHit {
  return { id: `work/${label}`, label, names: [], tags }
}

function asked(request: string): string | null {
  return new URL(request).searchParams.get('character')
}

test('an answer keeps the works that have palettes', () => {
  const hits = [hit('月明かりの港', ['moonlit_harbor']), hit('Tidewater', ['tidewater'])]
  const answer = answerOf('달빛', hits, works, new Set(['moonlit-harbor']), [])

  expect(answer.works).toEqual(['moonlit-harbor'])
})

test('a work inside a series also gives the series, after the works it names itself', () => {
  const inside = { ...hit('Harbor Song', ['harbor_song']), lineage: ['moonlit_harbor'] }
  const all = new Set(['moonlit-harbor', 'tidewater'])

  expect(answerOf('harbor song', [inside], works, all, [])).toMatchObject({
    works: ['moonlit-harbor'],
    beside: ['moonlit-harbor'],
  })
  expect(answerOf('song', [inside, hit('Tidewater', ['tidewater'])], works, all, []).works).toEqual([
    'tidewater',
    'moonlit-harbor',
  ])
})

test('a series with no palettes of its own gives those of the works inside it', () => {
  const answer = answerOf(
    'harbors',
    [hit('Harbors', ['harbors'])],
    works,
    new Set(['tidewater']),
    [],
    ['tidewater', 'moonlit-harbor'],
  )

  expect(answer).toMatchObject({ works: ['tidewater'], beside: ['tidewater'] })
})

test('a page of its own shows beside the series a name is in, never beside a work it names', () => {
  const song: FoundWork = { id: 'harbor-song', name: 'Harbor Song', native: null, lang: null, art: null, places: [] }
  const inside = { ...hit('Harbor Song', ['harbor_song']), lineage: ['moonlit_harbor'] }
  const answer = answerOf('harbor song', [inside], works, new Set(['moonlit-harbor', 'tidewater']), [song])

  expect(foundBeside(answer, ['moonlit-harbor'])).toEqual([song])
  expect(foundBeside(answer, [])).toEqual([song])
  expect(foundBeside(answer, ['moonlit-harbor', 'tidewater'])).toEqual([])
})

test('a name no index knows is asked for and made as it was typed', () => {
  const answer = answerOf('Glass Orchard', [], works, new Set(), [])

  expect(answer.works).toEqual([])
  expect([answer.label, asked(answer.request), answer.name]).toEqual([
    'Glass Orchard',
    'Glass Orchard',
    'glass-orchard',
  ])
})
