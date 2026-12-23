import { expect, test } from 'bun:test'
import { aboveOf, branchesOf, factsOf, listedOf, trailOf, upperOf, worksIn } from '@/lib/lineage'
import type { TaggedWork } from '../../src/core/names.ts'

function work(name: string, tags: string[], more: Partial<TaggedWork> = {}): TaggedWork {
  return {
    id: `w/${name}`,
    label: name,
    names: [{ text: name, lang: 'en', official: true }],
    tags,
    refs: [],
    origin: [],
    year: null,
    medium: null,
    genres: [],
    nature: null,
    family: null,
    lineage: [],
    ...more,
  }
}

const NONE = listedOf([])

const harbor = [
  work('Moonlit Harbor', ['harbor_(series)'], { nature: 'franchise' }),
  work('Harbor Song', [], { lineage: ['harbor_(series)'], medium: 'anime' }),
  work('Pier', ['pier'], { lineage: ['harbor_(series)'], year: 2004, medium: 'game' }),
  work('Pier Again', ['pier_2'], { lineage: ['pier', 'harbor_(series)'], year: 2011, medium: 'anime' }),
  work('Pier: The Novel', [], { lineage: ['pier', 'harbor_(series)'], medium: 'novel' }),
  work('Quay', ['quay'], { lineage: ['harbor_(series)'], year: 1999, medium: 'manga' }),
  work('Lighthouse', [], { lineage: ['harbor_(series)'], year: 2002, medium: 'manga' }),
]

test('the works of a series are grouped by the series right inside it, the oldest first and the undated last', () => {
  const branches = branchesOf('harbor', harbor, NONE)

  expect(branches.map((branch) => [branch.name, branch.id, factsOf(branch)])).toEqual([
    ['Quay', 'quay', 'Manga, 1999'],
    ['Lighthouse', null, 'Manga, 2002'],
    ['Pier', 'pier', '3 works, 2004–2011'],
    ['Harbor Song', null, 'Anime'],
  ])
  expect(worksIn({ above: [], branches })).toBe(6)
  expect(
    branchesOf('pier', harbor.slice(2, 5), NONE).map((branch) => [branch.name, branch.id, factsOf(branch)]),
  ).toEqual([
    ['Pier', null, 'Game, 2004'],
    ['Pier Again', 'pier-2', 'Anime, 2011'],
    ['Pier: The Novel', null, 'Novel'],
  ])
})

test('a series inside or above that has a page of its own goes by its name and its address there', () => {
  const listed = listedOf([{ id: 'the-quay', name: 'The Quay', danbooru: 'quay' }])

  expect(branchesOf('harbor', harbor, listed)[0]).toMatchObject({ id: 'the-quay', name: 'The Quay' })
  expect(upperOf('quay', [], listed)).toMatchObject({ id: 'the-quay', name: 'The Quay' })
})

test('the way up to a work is one path from the widest, through the narrowest series it is in', () => {
  const upper = (slug: string, above: string[]) => ({ slug, id: slug, name: slug, above })
  const up = aboveOf('pier-2', [harbor[3] ?? work('Pier Again', [])])

  expect(up).toEqual(['pier', 'harbor'])
  expect(trailOf([upper('harbor', []), upper('pier', ['harbor'])]).map(({ id }) => id)).toEqual(['harbor', 'pier'])
  expect(trailOf([upper('lantern', []), upper('pier', ['harbor']), upper('harbor', [])]).map(({ id }) => id)).toEqual([
    'harbor',
    'pier',
  ])
  expect(trailOf([upper('lantern', []), upper('tide', [])]).map(({ id }) => id)).toEqual(['lantern'])
  expect(trailOf([])).toEqual([])
})
