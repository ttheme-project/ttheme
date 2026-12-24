import assert from 'node:assert/strict'
import { test } from 'node:test'

import { place } from './place.ts'

const MAIN = '#e8b04a'

test('a dark color goes to the selection and a pale grey to the text', () => {
  const { measured, left } = place(MAIN, ['#3b2a4c', '#e6e2dc'])

  assert.deepEqual(
    [...measured],
    [
      ['cursor', MAIN],
      ['selection', '#3b2a4c'],
      ['foreground', '#e6e2dc'],
    ],
  )
  assert.deepEqual(left, [])
})

test('two colors of one role take its normal and its bright, a pale one its bright first', () => {
  assert.deepEqual([...place(MAIN, ['#7f9be0', '#6a8ad6']).measured.keys()], ['cursor', 'ansi4', 'ansi12'])
  assert.deepEqual([...place(MAIN, ['#b9cdfb', '#7f9be0']).measured.keys()], ['cursor', 'ansi12', 'ansi4'])
})

test('a color with no slot left for it is handed back', () => {
  const { measured, left } = place(MAIN, ['#3b2a4c', '#22304a', '#8c8a88'])

  assert.deepEqual([...measured.keys()], ['cursor', 'selection'])
  assert.deepEqual(left, ['#22304a', '#8c8a88'])
})
