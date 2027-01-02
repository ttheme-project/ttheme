import { expect, test } from 'bun:test'
import { collected, differs, longSilent, type Sources } from './collect'
import { type Collected, dataOf, parseData } from './data'

const before: Collected = {
  marketplaces: [],
  works: [{ id: 'moonlit-harbor', name: 'Moonlit Harbor', characters: [] }],
  repo: { stars: 7, pushedAt: '2026-12-01' },
  contributors: [{ login: 'nell', id: 1 }],
  skill: { name: 'ttheme-palette', description: 'old', digest: 'sha256:0', archive: '' },
  art: { 'moonlit-harbor': { art: null, cast: { nell: 'nell.jpg' } } },
  casts: {},
  people: { 'moonlit-harbor/nell': 'Nell' },
  places: {},
  lineages: {},
}

const answering: Sources = {
  marketplaces: async () => before.marketplaces,
  works: async () => before.works,
  repo: async () => ({ stars: 8, pushedAt: '2027-01-02' }),
  contributors: async () => before.contributors,
  skill: async () => before.skill,
  art: async () => ({ art: before.art, unsettled: [] }),
  casts: async () => before.casts,
  people: async () => before.people,
  places: async () => before.places,
  lineages: async () => before.lineages,
}

const silent = async () => {
  throw new Error('no answer')
}

const quiet = () => undefined

test('a source that does not answer leaves its part as it was and the rest new, and its silence keeps its first day', async () => {
  const last = dataOf(before, { people: '2026-12-30' })
  const said: string[] = []

  const data = await collected(
    {
      ...answering,
      people: silent,
      skill: silent,
      art: async () => ({ art: before.art, unsettled: ['moonlit-harbor'] }),
    },
    [],
    last,
    '2027-01-03',
    (message) => said.push(message),
  )

  expect(data.repo.stars).toBe(8)
  expect(data.people).toEqual(before.people)
  expect(data.skill).toEqual(before.skill)
  expect(data.silent).toEqual({ people: '2026-12-30', skill: '2027-01-03', art: '2027-01-03' })
  expect(said.find((line) => line.startsWith('art'))).toContain('moonlit-harbor')
  expect(longSilent(data, Date.parse('2027-01-06'))).toEqual(['people since 2026-12-30'])

  expect((await collected(answering, [], data, '2027-01-04', quiet)).silent).toEqual({})
})

test('with nothing collected before, a part that does not answer fails the collection', async () => {
  await expect(collected({ ...answering, people: silent }, [], undefined, '2027-01-03', quiet)).rejects.toThrow(
    'people',
  )
})

test('only what the site shows makes the data differ, and data of another format reads as none', () => {
  const last = dataOf(before, {})

  const starred = dataOf({ ...before, repo: { stars: 9, pushedAt: '2027-01-03' } }, {})

  expect([
    differs(dataOf(before, { art: '2027-01-03' }), last),
    differs(starred, last),
    differs(last, undefined),
  ]).toEqual([false, true, true])
  expect(parseData(JSON.stringify(last))).toEqual(last)
  expect(parseData(JSON.stringify({ ...last, format: 0 }))).toBeUndefined()
})
