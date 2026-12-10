import { expect, test } from 'bun:test'
import { marketplacePath, palettePath } from '@/lib/gallery'
import { nameAt } from '@/lib/workspace'

test("a palette's address reads back as its name, and a marketplace's as none", () => {
  const theme = { marketplace: 'kumquat09@dust', name: 'wren hollow' }

  expect(nameAt(palettePath(theme))).toBe('wren hollow')
  expect(nameAt(marketplacePath(theme.marketplace))).toBeNull()
  expect(nameAt(`${palettePath(theme)}/card.png`)).toBeNull()
})
