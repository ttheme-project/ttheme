import assert from 'node:assert/strict'
import { test } from 'node:test'
import { rebased } from './installed.ts'

test('palettes picked from a list read earlier keep what changed on disk since and change only what was picked or dropped', () => {
  assert.deepEqual([...rebased(['a'], new Set(['a', 'b']), ['a', 'c'])].sort(), ['a', 'b', 'c'])
  assert.deepEqual([...rebased(['a', 'x'], new Set(['a']), ['a', 'x', 'c'])].sort(), ['a', 'c'])
  assert.deepEqual([...rebased(['a', 'y'], new Set(['a', 'y']), ['a'])].sort(), ['a'])
})
