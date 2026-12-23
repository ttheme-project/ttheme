import { expect, test } from 'bun:test'
import { listedOf } from '@/lib/lineage'
import { insideOf, nearOf } from '@/lib/near'
import type { Shade, Theme, WorkRef } from '@/lib/themes'
import type { TaggedWork } from '../../src/core/names.ts'

const PIER: WorkRef = { id: 'pier', name: 'Pier', native: null, lang: null, lead: 'pier/quill' }

const SHADE: Shade = {
  background: '#101010',
  foreground: '#f0f0f0',
  cursor: '#f0f0f0',
  selectionBackground: '#101010',
  ansi: [],
  gate: [1, 2, 3],
}

function palette(work: WorkRef, character: string): Theme {
  return {
    ...SHADE,
    id: `ttheme/${character}`,
    name: character,
    marketplace: 'ttheme',
    subject: `${work.id}/${character}`,
    work,
    also: [],
    character: { id: character, native: [] },
    from: null,
    mode: 'dark',
    other: SHADE,
  }
}

const themes = [palette(PIER, 'quill'), palette(PIER, 'orla'), palette({ ...PIER, id: 'quay', name: 'Quay' }, 'pip')]

function tagged(tag: string): TaggedWork {
  return {
    id: `w/${tag}`,
    label: tag,
    names: [],
    tags: [tag],
    refs: [],
    origin: [],
    year: null,
    medium: 'game',
    genres: [],
    nature: null,
    family: null,
    lineage: [],
  }
}

test('a page with no palettes of its own shows those of the works inside or above it, by the work', () => {
  const listed = listedOf([{ id: 'pier', name: 'Pier', danbooru: 'pier_(game)' }])
  const inside = insideOf([tagged('pier_(game)'), tagged('lantern'), tagged('pier_(game)')], listed)

  expect(inside).toEqual(['pier'])
  expect(
    nearOf(themes, inside).map(({ name, path, lead, palettes }) => [name, path, lead.name, palettes.length]),
  ).toEqual([['Pier', '/browse/works/pier', 'quill', 2]])
  expect(nearOf(themes, ['lantern'])).toEqual([])
})
