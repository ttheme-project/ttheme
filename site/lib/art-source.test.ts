import { afterEach, expect, mock, spyOn, test } from 'bun:test'
import { BangumiPictures, fetchCasts, fetchPeople, recordedWorks, withPalettes } from '@/lib/art-source'

const { preconnect } = fetch

afterEach(() => {
  mock.restore()
})

function refused() {
  spyOn(globalThis, 'fetch').mockImplementation(
    Object.assign(async () => new Response('', { status: 404 }), { preconnect }),
  )
}

test('a cast the name index cannot give fails the build, which leaves the last deploy up', async () => {
  refused()

  const works = [{ id: 'moonlit-harbor', tag: 'moonlit_harbor', lang: null, held: [] }]

  await expect(fetchCasts(works, () => undefined)).rejects.toThrow()
})

test('a name the name index cannot give fails the build too', async () => {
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
