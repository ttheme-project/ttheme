import { expect, test } from 'bun:test'
import { avatarOf } from '@/lib/art'

test("a character's picture gives the small one its source keeps, and any other picture stays as it is", () => {
  expect(avatarOf('https://lain.bgm.tv/r/400/pic/crt/l/ab/cd/12_crt_x.jpg?r=1')).toBe(
    'https://lain.bgm.tv/pic/crt/g/ab/cd/12_crt_x.jpg?r=1',
  )
  expect(avatarOf('https://lain.bgm.tv/r/400/pic/cover/l/ab/cd/12_x.jpg')).toBe(
    'https://lain.bgm.tv/r/100/pic/cover/l/ab/cd/12_x.jpg',
  )
  expect(avatarOf('https://api.bgm.tv/v0/characters/12/image?type=medium')).toBe(
    'https://api.bgm.tv/v0/characters/12/image?type=grid',
  )
  expect(avatarOf('https://s4.anilist.co/file/anilistcdn/character/large/b12-x.png')).toBe(
    'https://s4.anilist.co/file/anilistcdn/character/medium/b12-x.png',
  )
  expect(avatarOf('https://example.com/large/x.png')).toBe('https://example.com/large/x.png')
})
