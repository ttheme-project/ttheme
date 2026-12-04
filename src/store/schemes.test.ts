import { spyOn } from 'bun:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { tarballOf } from '../../tests/tarball.ts'
import { cacheHome } from './paths.ts'
import { corpusOf, fetchCorpus, readCorpus, schemesPath } from './schemes.ts'

function answering(archive: Uint8Array) {
  return spyOn(globalThis, 'fetch').mockImplementation(
    Object.assign(async () => new Response(archive), { preconnect: () => {} }),
  )
}

test('a scheme keeps only a plain name whatever name the archive gives it', async () => {
  const home = mkdtempSync(join(tmpdir(), 'ttheme-schemes-'))
  const cache = cacheHome({ XDG_CACHE_HOME: home }, home)

  const fetched = answering(
    tarballOf(
      {
        '.hidden': 'x',
        'odd\x1b[2J': 'x',
        'nested/Deep Water': 'x',
        'Dusk Harbor': 'background = #000000\n',
      },
      'ghostty',
    ),
  )

  try {
    const corpus = await fetchCorpus(cache)

    assert.deepEqual(corpus, [['Dusk Harbor', 'background = #000000\n']])
    assert.deepEqual(readdirSync(home), ['ttheme'])
    assert.deepEqual(readdirSync(join(home, 'ttheme')), ['schemes.json'])
  } finally {
    fetched.mockRestore()
  }
})

test('a kept corpus is held to the same names', () => {
  const home = mkdtempSync(join(tmpdir(), 'ttheme-schemes-'))
  const cache = cacheHome({ XDG_CACHE_HOME: home }, home)
  mkdirSync(join(home, 'ttheme'), { recursive: true })
  writeFileSync(
    schemesPath(cache),
    JSON.stringify({ schemes: { '../../escaped': 'x', 'odd\x1b[2J': 'x', 'Dusk Harbor': 'background = #000000\n' } }),
  )

  assert.deepEqual(
    corpusOf(readCorpus(cache))?.map(([name]) => name),
    ['Dusk Harbor'],
  )
})
