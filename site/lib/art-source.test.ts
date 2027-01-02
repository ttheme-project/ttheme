import { afterEach, expect, mock, spyOn, test } from 'bun:test'
import {
  BangumiPictures,
  fetchArt,
  fetchCasts,
  fetchPeople,
  recordedWorks,
  withPalettes,
  worksShown,
} from '@/lib/art-source'

const { preconnect } = fetch

afterEach(() => {
  mock.restore()
})

function refused() {
  spyOn(globalThis, 'fetch').mockImplementation(
    Object.assign(async () => new Response('', { status: 404 }), { preconnect }),
  )
}

test('a cast the name index cannot give fails, so the collection keeps the one before', async () => {
  refused()

  const works = [{ id: 'moonlit-harbor', tag: 'moonlit_harbor', lang: null, held: [] }]

  await expect(fetchCasts(works)).rejects.toThrow()
})

test('a name the name index cannot give fails too', async () => {
  refused()

  const works = [
    { id: 'moonlit-harbor', name: 'Moonlit Harbor', characters: [{ id: 'nell', danbooru: 'harbor_nell' }] },
  ]

  await expect(fetchPeople(works)).rejects.toThrow()
})

test('a character named by hand takes that name without asking the name index', async () => {
  refused()

  const works = [
    {
      id: 'moonlit-harbor',
      name: 'Moonlit Harbor',
      characters: [{ id: 'nell', danbooru: 'harbor_nell', person: 'Nell' }],
    },
  ]

  expect(await fetchPeople(works)).toEqual({ 'moonlit-harbor/nell': 'Nell' })
})

test('a recorded work keeps its hand numbers and drops what does not read', () => {
  expect(
    recordedWorks({
      works: [
        {
          id: 'moonlit-harbor',
          name: 'Moonlit Harbor',
          art: { steam: '420', anilist: 7, picture: 'http://example.test/plain.png' },
          characters: [{ id: 'nell', anilist: 12, picture: 'https://example.test/nell.png' }, { anilist: 13 }],
        },
        { id: 'no-name' },
      ],
    }),
  ).toEqual([
    {
      id: 'moonlit-harbor',
      name: 'Moonlit Harbor',
      art: { anilist: 7, steam: '420' },
      characters: [{ id: 'nell', anilist: 12, picture: 'https://example.test/nell.png' }],
    },
  ])
  expect(recordedWorks(null)).toEqual([])
})

test('a work keeps the characters that have a palette, and the one it is led by', () => {
  const works = [
    {
      id: 'moonlit-harbor',
      lead: 'moonlit-harbor/nell',
      characters: [{ id: 'nell' }, { id: 'quill' }, { id: 'mira', danbooru: 'harbor_mira' }],
    },
    { id: 'starfall-academy', characters: [{ id: 'mira' }] },
  ]

  expect(withPalettes(works, new Set(['moonlit-harbor/mira']))).toEqual([
    {
      id: 'moonlit-harbor',
      lead: 'moonlit-harbor/nell',
      characters: [{ id: 'nell' }, { id: 'mira', danbooru: 'harbor_mira' }],
    },
    { id: 'starfall-academy', characters: [] },
  ])
})

test('a picture Bangumi does not answer for is the one kept, else the address that leads to it', async () => {
  const day = 24 * 60 * 60 * 1000
  const asked: number[] = []

  const pictures = new BangumiPictures({ 1: { file: 'one.jpg', at: 0 }, 2: { file: 'two.jpg', at: 0 } }, async (id) => {
    asked.push(id)

    return id === 4 ? { value: null, settled: true } : { value: null, settled: false }
  })

  expect(await pictures.of(1, day)).toBe('one.jpg')
  expect(asked).toEqual([])
  expect(await pictures.of(2, 40 * day)).toBe('two.jpg')
  expect(await pictures.of(3, day)).toContain('/characters/3/image')
  expect(await pictures.of(4, day)).toBeNull()
  expect(asked).toEqual([2, 3, 4])
})

test('a Bangumi that stays silent is asked no more', async () => {
  let asked = 0

  const pictures = new BangumiPictures({}, async () => {
    asked += 1

    return { value: null, settled: false }
  })

  for (let id = 1; id <= 100; id += 1) expect(await pictures.of(id)).not.toBeNull()
  expect(asked).toBeLessThan(30)
})

function answering(answer: (url: string) => Response) {
  spyOn(globalThis, 'fetch').mockImplementation(
    Object.assign(
      async (input: string | URL | Request) => answer(input instanceof Request ? input.url : String(input)),
      {
        preconnect,
      },
    ),
  )
}

const hero = (app: string) => ({
  src: `https://shared.steamstatic.com/store_item_assets/steam/apps/${app}/library_hero.jpg`,
  srcset: null,
  from: 'steam' as const,
  cover: false,
})

test('a work whose picture source is silent keeps the picture it had, and a new one goes without', async () => {
  answering((url) => new Response('', { status: url.includes('/420/') ? 200 : 403 }))

  const works = ['420', '421', '422'].map((steam) => ({
    id: `work-${steam}`,
    name: steam,
    art: { steam },
    characters: [],
  }))

  const last = { 'work-420': { art: null, cast: {} }, 'work-421': { art: hero('421'), cast: { nell: 'nell.jpg' } } }
  const index = { tagged: async () => [], title: async () => undefined, person: async () => undefined }
  const { art, unsettled } = await fetchArt(works, {}, last, new BangumiPictures(), index)

  expect(unsettled).toEqual(['work-421', 'work-422'])
  expect(Object.keys(art)).toEqual(['work-420', 'work-421', 'work-422'])
  expect(art['work-420']?.art?.src).toContain('/420/')
  expect(art['work-421']?.art).toEqual(hero('421'))
  expect(art['work-422']).toEqual({ art: null, cast: {} })
})

test('the works shown are the recorded ones, then those only a marketplace proposes', () => {
  const recorded = [{ id: 'moonlit-harbor', name: 'Moonlit Harbor', characters: [{ id: 'nell' }, { id: 'quill' }] }]

  const marketplaces = [
    {
      palettes: [],
      works: [
        { id: 'moonlit-harbor', name: 'Another name' },
        { id: 'starfall-academy', name: 'Starfall Academy' },
      ],
    },
  ]

  expect(
    worksShown(recorded, marketplaces, ['moonlit-harbor/nell']).map(({ id, name, characters }) => [
      id,
      name,
      characters.map((character) => character.id),
    ]),
  ).toEqual([
    ['moonlit-harbor', 'Moonlit Harbor', ['nell']],
    ['starfall-academy', 'Starfall Academy', []],
  ])
})
