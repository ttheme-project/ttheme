import { spyOn } from 'bun:test'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SITES } from '../core/booru-sites.ts'
import type { Site } from '../core/booru-terms.ts'
import { fetchLent, fetchPosts } from './booru-net.ts'

const { preconnect } = fetch

const dan = SITES.find((s) => s.key === 'danbooru') as Site

test('a site behind a Cloudflare challenge is spared what find borrows from it, and still asked for its own posts', async () => {
  const clock = spyOn(Date, 'now').mockReturnValue(Date.now() - 120_000)
  const asked: string[] = []

  const fetched = spyOn(globalThis, 'fetch').mockImplementation(
    Object.assign(
      async (url: Parameters<typeof fetch>[0]) => {
        asked.push(url instanceof Request ? url.url : String(url))

        return new Response(null, { status: 403, headers: { server: 'cloudflare', 'cf-mitigated': 'challenge' } })
      },
      { preconnect },
    ),
  )

  const { signal } = new AbortController()

  try {
    await assert.rejects(fetchPosts(dan, 'x', 0, signal), /danbooru wants your user id/)
    await assert.rejects(fetchLent(['0'.repeat(32)], signal, true), /danbooru wants your user id/)
    await assert.rejects(fetchPosts(dan, 'x', 0, signal), /danbooru wants your user id/)
    assert.equal(asked.length, 2)
    assert.ok(asked.every((url) => !url.includes('md5')))
  } finally {
    fetched.mockRestore()
    clock.mockRestore()
  }
})
