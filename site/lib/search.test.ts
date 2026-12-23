import { expect, test } from 'bun:test'
import { marketsFor, said, type SearchPalette, type SearchWork, searchWorks, spotOf } from '@/lib/search'

function palette(slug: string, ...native: string[]): SearchPalette {
  return { name: `ttheme-project@ttheme/${slug}`, slug, native, face: null, look: [] }
}

function work(id: string, name: string, native: string | null, palettes: SearchPalette[]): SearchWork {
  return {
    id,
    name,
    native,
    lang: native ? 'ja' : null,
    path: `/browse/works/${id}`,
    art: null,
    frame: null,
    facets: '',
    search: [id, name, native ?? ''].join('\n').toLowerCase(),
    palettes,
  }
}

const WORKS = [
  work('lantern-days', 'Lantern Days', 'ランタンの日々', [palette('aoba-rin'), palette('kurose-mio', '黒瀬ミオ')]),
  work('moon-harbor', 'Moon Harbor', null, [palette('harbor-keeper')]),
  work('tidal-moonlight', 'Tidal Moonlight', null, [palette('shiomi-sora'), palette('moon')]),
]

const ids = (query: string, named: string[] = []) => searchWorks(WORKS, query, named).map((hit) => hit.work.id)

const slugs = (palettes: SearchPalette[] | undefined) => palettes?.map(({ slug }) => slug)

test('a name that is the query comes first, then a whole word of one, the start of a word and any part of one', () => {
  const works = [
    work('a', 'Afterglow', null, [palette('one')]),
    work('b', 'Glowing Reef', null, [palette('two')]),
    work('c', 'The Glow', null, [palette('three')]),
    work('d', 'Paper Sky', null, [palette('glow')]),
  ]

  expect(searchWorks(works, 'glow').map((hit) => hit.work.id)).toEqual(['d', 'c', 'b', 'a'])
})

test('a title comes before a character that matches as well', () => {
  const works = [work('a', 'Paper Sky', null, [palette('rin-aoba')]), work('b', 'Rin Days', null, [palette('one')])]

  expect(searchWorks(works, 'rin').map((hit) => hit.work.id)).toEqual(['b', 'a'])
})

test('a character is found by a part of its name, without the rest of its work', () => {
  const [hit] = searchWorks(WORKS, 'kurose')

  expect(hit?.work.id).toBe('lantern-days')
  expect(slugs(hit?.palettes)).toEqual(['kurose-mio'])
})

test('a title alone gives every palette of its work', () => {
  const [hit] = searchWorks(WORKS, 'lantern')

  expect(slugs(hit?.palettes)).toEqual(['aoba-rin', 'kurose-mio'])
})

test('a title that matches as well as a character gives the whole work, that character first', () => {
  const works = [work('a', 'Mio Days', null, [palette('aoba-rin'), palette('kurose-mio')])]

  expect(slugs(searchWorks(works, 'mio')[0]?.palettes)).toEqual(['kurose-mio', 'aoba-rin'])
  expect(slugs(searchWorks(works, 'kurose')[0]?.palettes)).toEqual(['kurose-mio'])
})

test('a name matches however its words are joined, in its own script and in full', () => {
  for (const query of [
    'kurose-mio',
    'Kurose Mio',
    'kurosemio',
    '黒瀬',
    'ttheme-project@ttheme/lantern-days/kurose-mio',
  ])
    expect(slugs(searchWorks(WORKS, query)[0]?.palettes)).toEqual(['kurose-mio'])

  expect(ids('ランタン')).toEqual(['lantern-days'])
  expect(ids('らんたん')).toEqual(['lantern-days'])
  expect(ids('osemi')).toEqual([])
  expect(ids(' - ')).toEqual([])
})

test('a work the name lookup found joins after every work the text found', () => {
  expect(ids('harbor', ['lantern-days'])).toEqual(['moon-harbor', 'lantern-days'])
})

test('whatever Browse keeps for a query, the header finds', () => {
  for (const query of ['moon', 'harbor-keeper', 'lantern', 'ランタン', 'on harb', 'n-days', 'nothing']) {
    const kept = WORKS.flatMap((one) =>
      said(
        one.search,
        one.palettes.flatMap((p) => [p.name, p.slug]),
        query,
      )
        ? [one.id]
        : [],
    )

    expect(ids(query)).toEqual(expect.arrayContaining(kept))
  }
})

test('the part of a name that matched starts at a word where it can', () => {
  expect(spotOf('marina-rin', 'rin')).toEqual([7, 10])
  expect(spotOf('marina', 'rin')).toEqual([2, 5])
  expect(spotOf('Moon Harbor!', 'moonhar')).toEqual([0, 8])
  expect(spotOf('kurose-mio', 'aoba')).toBeNull()
  expect(spotOf('kurose-mio', ' - ')).toBeNull()
})

test('a marketplace matches on two letters or more', () => {
  const markets = [{ id: 'kit@pastel', about: 'Pastel palettes', text: 'kit@pastel pastel palettes' }]

  expect(marketsFor(markets, 'p')).toEqual([])
  expect(marketsFor(markets, 'pa').map((market) => market.id)).toEqual(['kit@pastel'])
})
