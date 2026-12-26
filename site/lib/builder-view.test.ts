import { expect, test } from 'bun:test'
import { grow, SEEDS } from '../../src/core/seeds.ts'
import { listOf } from '../../src/core/slots.ts'
import { blankEdit, type Edit, listIn, madeMode } from './builder'
import { fileOf, linkOf, setMembersOf, shared, sharingOf, statusOf, tomlViewOf } from './builder-view'
import { phrase, plain } from './phrase'

const base = blankEdit(listOf(grow(SEEDS)), 'open', 0)

function edit(id: string, name: string, subject?: string): Edit {
  return { ...base, id, name, meta: subject ? { subject } : {} }
}

test('export takes the open palette with the drafts of its work, the open one winning its name and a broken draft left out', () => {
  const open = edit('open', 'orla', 'starfall/orla')

  const drafts = [
    edit('open', 'orla', 'tidewater/orla'),
    edit('a', 'wren', 'starfall/wren'),
    edit('b', 'orla', 'starfall'),
    edit('c', 'Pip', 'starfall/pip'),
    edit('d', 'juno', 'tidewater/juno'),
    edit('e', 'quill'),
  ]

  const { members, left } = setMembersOf(open, drafts)
  expect(members.map((m) => m.id)).toEqual(['open', 'a'])
  expect(left).toEqual(['Pip'])
  expect(fileOf(open, drafts)).toMatchObject({ file: 'starfall.toml', others: ['wren'], left: ['Pip'] })
  expect(tomlViewOf(open, drafts).text).toBe(fileOf(open, drafts).text)
  expect(setMembersOf(edit('x', 'tamsin'), drafts).members.map((m) => m.name)).toEqual(['quill', 'tamsin'])
})

test('a color line of the shown file edits the slot that holds its color, in its own mode', () => {
  const both: Edit = { ...edit('open', 'orla'), other: { base: null, tuned: { 4: '#123456' } } }
  const marks = tomlViewOf(both).lines.flatMap((line) => (line.mark ? [line.mark] : []))

  expect(new Set(marks.map((mark) => `${mark.mode} ${mark.slot}`)).size).toBe(both.made.length * 2)

  for (const mark of marks)
    expect(mark.hex).toBe(listIn(both, mark.mode === madeMode(both) ? 'made' : 'other')[mark.slot] as string)
})

test('a draft the browser refused to write is named as not kept, apart from a browser that keeps none', () => {
  const open = edit('open', 'orla')
  const stored = { drafts: [edit('a', 'wren')] }

  expect(statusOf(open, { state: 'refused', stored })).toEqual({
    ok: false,
    text: phrase`${'orla'} was not kept in this browser — export before you leave`,
  })
  expect(statusOf(open, { state: 'none' }).text).toEqual(
    plain('This browser keeps no drafts — export before you leave'),
  )
  expect(statusOf(open, { state: 'kept', stored }).ok).toBe(true)
})

test('a share link answered for an older palette leaves the newer one alone', () => {
  const asking = sharingOf({ state: 'idle' }, 'newer')

  expect(shared(asking, 'older', { problem: 'offline' })).toBe(asking)
  const made = shared(asking, 'newer', { code: 'tt8:orla' })

  expect(made).toEqual({ state: 'made', key: 'newer', code: 'tt8:orla' })
  expect(shared(made, 'older', { problem: 'offline' })).toBe(made)
  expect(sharingOf(made, 'newer')).toBe(made)
  expect(linkOf(made, undefined)).toMatchObject({ code: 'tt8:orla', failed: null })
  expect(linkOf(asking, undefined)).toEqual({ link: null, code: null, failed: null })
})
