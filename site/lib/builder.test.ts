import { expect, test } from 'bun:test'
import { grow, SEEDS } from '../../src/core/seeds.ts'
import { listOf } from '../../src/core/slots.ts'
import {
  blankEdit,
  cancelable,
  dirty,
  draftsOn,
  dropped,
  type Edit,
  kept,
  reread,
  restored,
  type Shelf,
  startBlank,
  startPicture,
} from './builder'
import { MOST_DRAFTS } from './drafts'
import { picksFrom } from './picks'

const had = blankEdit(listOf(grow(SEEDS)), 'had', 0, 'orla')

function aged(id: string, at: number): Edit {
  return { ...had, id, at }
}

test('a blank started over another blank still cancels back to the palette open before both', () => {
  const first = startBlank(had, null, 'first', 1)
  const second = startBlank(first.edit, first.seeding, 'second', 2)

  expect(first.seeding.before?.edit.id).toBe('had')
  expect(second.edit.id).toBe('second')
  expect(second.seeding.before?.edit.id).toBe('had')
})

function picked() {
  const picks = picksFrom(['#f08fb0', '#26304f'])

  if (!picks) throw new Error('no picks')

  return picks
}

test('a picture cancels back to the seeds it began over, and another one keeps its draft, name and subject', () => {
  const about = { name: 'luna', meta: { subject: 'orla/luna' } }
  const blank = startBlank(null, null, 'blank', 1)
  const seeds = { ...blank, edit: { ...blank.edit, ...about } }
  const first = startPicture(seeds.edit, seeds.seeding, picked(), 'first', 2)
  const second = startPicture(first.edit, first.seeding, picked(), 'second', 3)

  expect(first.edit).toMatchObject({ id: 'first', ...about })
  expect(dirty(first.edit)).toBe(true)
  expect(first.seeding.before).toEqual(seeds)
  expect(second.edit).toMatchObject({ id: 'first', ...about })
  expect(second.seeding.before).toEqual(seeds)
  expect(startPicture(first.edit, null, picked(), 'third', 4).edit.meta).toEqual({})
})

test('a start still open to Cancel pushes no draft out, and the oldest goes once it is kept', () => {
  const full = { drafts: Array.from({ length: MOST_DRAFTS }, (_, i) => aged(`draft-${i}`, 100 - i)) }
  const { edit, seeding } = startPicture(had, null, picked(), 'tried', 200)
  const tried = kept(full, edit, cancelable(seeding))

  expect(dropped(tried, edit.id)).toEqual(full)
  expect(kept(tried, edit).drafts).toEqual([edit, ...full.drafts.slice(0, -1)])
  expect(kept(full, edit, cancelable(startBlank(null, null, 'first', 1).seeding)).drafts).toHaveLength(MOST_DRAFTS)
})

test('a deleted draft comes back by its age, wherever the list moved under it', () => {
  const gone = aged('gone', 20)
  const stored = { drafts: [aged('newest', 40), aged('newer', 30), aged('older', 10)] }

  expect(restored(stored, gone).drafts.map((draft) => draft.id)).toEqual(['newest', 'newer', 'gone', 'older'])
  expect(restored({ drafts: [gone] }, gone).drafts.map((draft) => draft.id)).toEqual(['gone'])
})

test('a write the browser refused keeps the drafts it still holds', () => {
  const stored = { drafts: [aged('wren', 5)] }
  const refused: Shelf = { state: 'refused', stored }

  expect(draftsOn(refused)).toEqual(stored.drafts)
  expect(reread(refused, stored)).toEqual(refused)
  expect(reread(refused, null)).toEqual({ state: 'none' })
  expect(draftsOn({ state: 'none' })).toEqual([])
})
