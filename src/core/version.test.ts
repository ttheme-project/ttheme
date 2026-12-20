import assert from 'node:assert/strict'
import { test } from 'node:test'
import { channelOf, isNewer } from './version.ts'

test('isNewer compares releases part by part and stays quiet about a version that is neither a release nor a canary', () => {
  assert.equal(isNewer('1.0.51', '1.0.50'), true)
  assert.equal(isNewer('1.1.0', '1.0.99'), true)
  assert.equal(isNewer('2.0.0', '1.99.99'), true)
  assert.equal(isNewer('1.0.10', '1.0.9'), true)
  assert.equal(isNewer('1.0.50', '1.0.50'), false)
  assert.equal(isNewer('1.0.49', '1.0.50'), false)
  assert.equal(isNewer('1.0.51-rc.1', '1.0.50'), false)
  assert.equal(isNewer('1.0.51', 'dev'), false)
})

test('a canary comes after the release before it and before the release it leads to', () => {
  assert.equal(isNewer('1.0.51-canary.1', '1.0.50'), true)
  assert.equal(isNewer('1.0.51-canary.10', '1.0.51-canary.9'), true)
  assert.equal(isNewer('1.0.51-canary.2', '1.0.51-canary.2'), false)
  assert.equal(isNewer('1.0.51', '1.0.51-canary.4'), true)
  assert.equal(isNewer('1.0.51-canary.4', '1.0.51'), false)
  assert.equal(isNewer('1.0.52-canary.1', '1.0.51-canary.9'), true)
  assert.equal(channelOf('1.0.51-canary.1'), 'canary')
  assert.equal(channelOf('1.0.51'), 'latest')
})
