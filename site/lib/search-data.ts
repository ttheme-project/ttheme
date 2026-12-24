import { avatarOf, type KeyArt, pictureOf } from '@/lib/art'
import { commons } from '@/lib/builtin'
import { artFor } from '@/lib/key-art'
import { markColors } from '@/lib/marks'
import { lookOf, type SearchPalette } from '@/lib/search'
import type { Theme } from '@/lib/themes'
import { leadOf, type WorkShelf } from '@/lib/works'
import { slugOf } from '../../src/core/theme.ts'

const FRAMES: readonly [picture: string, x: number, y: number, zoom: number][] = [
  ['/sc92t1.jpg', 40, 4, 1.25],
  ['/aVyL6XmD7wQMfTm6QIcpVsLRkfy.jpg', 0, 20, 1.15],
  ['/riRJGnbb18zVBEXpov8GJKnBczj.jpg', 60, 10, 1.2],
  ['/ohgC4YPhYO4mjTW64JRK0abx6lQ.jpg', 100, 4, 1.6],
  ['/5DUMPBSnHOZsbBv81GFXZXvDpo6.jpg', 45, 5, 1.5],
  ['/4asTdWijaj9HRfxg1pVneWTfQMG.jpg', 100, 6, 1.25],
  ['/5hS2OIuZSKGkR8R5l3bY5zh04Ce.jpg', 50, 43, 1.1],
  ['/bknKZO7DWVYKeByuJMnGI46PFZg.jpg', 45, 52, 1.5],
  ['/151285_9DJDo.jpg', 50, 45, 1],
  ['/698780/library_hero.jpg', 100, 20, 1.7],
  ['/644558_ELxhK.jpg', 50, 22, 1],
  ['/awR8ZpAmieF0Pnc1AXxcCbEUjug.jpg', 100, 58, 1.1],
  ['/j5ZQl9Ji3MotR7mjqPN9maCJ98f.jpg', 60, 38, 1.1],
  ['/9830_ttmaH.jpg', 50, 10, 1],
  ['/gmECX1DvFgdUPjtio2zaL8BPYPu.jpg', 100, 56, 1.2],
  ['/pYa81GUfKspR81chpcyVuTDqPCC.jpg', 60, 50, 1.1],
  ['/nSyGCMkmahgCeMdfKFqfz9pJ2LQ.jpg', 87, 8, 1.4],
  ['/dZ5kvYcMgSb7M5lFehnNtKrwwwk.jpg', 100, 66, 1.3],
  ['/uyGH4YtKi7iSyAxKWLFdQWc7oXT.jpg', 49, 55, 1.7],
  ['/2739990/library_hero.jpg', 100, 4, 1.7],
  ['/cHII6sQ91q8H5EMONKCwCQMauCP.jpg', 0, 14, 1.2],
  ['/4JVsZUZjZJgz7KZ70YRVzhdjgpK.jpg', 50, 22, 1],
  ['/7nq4Nu5kaggdGGYxzxGMxdI6aNJ.jpg', 100, 48, 1.2],
  ['/5VL7HC4aeLhepAaGxaQBUBWgIGo.jpg', 43, 54, 1.3],
  ['/seee40bD7bH17DW3QsFRGrZw7gE.jpg', 60, 14, 1.5],
  ['/659287_7KwKV.jpg', 100, 44, 1.5],
  ['/sNCpbcCcRadDBMTh6An1dBMakqr.jpg', 60, 9, 1.2],
  ['/scgct1.jpg', 100, 22, 1.1],
  ['/36Ech63X2KU8JUXIBAo167kIC2k.jpg', 20, 28, 1.15],
  ['/wJi7fRmHw0wRMldUY28sSzXpp4G.jpg', 100, 50, 1.15],
  ['/lQoR4D4TJRx4Rm87Jr0e8eQD8RB.jpg', 50, 24, 1],
  ['/3671710/library_hero.jpg', 56, 22, 1.8],
  ['/tvoe0JHWnaBJbWKvGruprc0RrF2.jpg', 55, 4, 1.2],
  ['/391540/library_hero.jpg', 73, 37, 1.7],
  ['/447530/library_hero.jpg', 58, 12, 1.7],
  ['/1761390/library_hero.jpg', 74, 4, 1.9],
]

export function frameOf(art: KeyArt | null): string | null {
  const [, x, y, zoom] = FRAMES.find(([picture]) => art?.src.endsWith(picture)) ?? []

  return zoom === undefined ? null : `--pan-x:${x};--pan-y:${y};--zoom:${zoom}`
}

const casts = new Map(commons.works.map((work) => [work.id, work.characters.map((character) => character.id)]))

export function avatarFor({ work, character }: Theme): string | null {
  const picture = work && character ? pictureOf(artFor(work.id), character.id) : null

  return picture ? avatarOf(picture) : null
}

export function searchPalette(theme: Theme): SearchPalette {
  return {
    name: theme.id,
    slug: slugOf(theme.id),
    native: theme.character?.native ?? [],
    face: avatarFor(theme),
    look: lookOf(theme),
  }
}

function castOrder(shelf: WorkShelf): Theme[] {
  const cast = casts.get(shelf.work?.id ?? '') ?? []
  const lead = leadOf(shelf)

  const place = (theme: Theme) => {
    const at = cast.indexOf(theme.character?.id ?? '')

    return theme === lead ? -1 : at < 0 ? cast.length : at
  }

  return shelf.themes.toSorted((a, b) => place(a) - place(b))
}

export function searchPalettes(shelf: WorkShelf): SearchPalette[] {
  return castOrder(shelf).map(searchPalette)
}

export function dotsOf(shelf: WorkShelf): string[] {
  return castOrder(shelf).map((theme) => markColors(theme)[1] ?? '')
}
