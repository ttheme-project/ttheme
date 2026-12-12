import assert from 'node:assert/strict'
import { test } from 'node:test'
import { aboutOf } from '../core/commons.ts'
import { parseBuiltin, swatch } from '../core/manifest.ts'
import { loadBuiltin, loadCommons, OFFICIAL_FIXTURE } from './build.ts'
import { bundleJson, bundleOf } from './emit-manifest.ts'

const commons = loadCommons()
const bundle = bundleOf(loadBuiltin(OFFICIAL_FIXTURE, commons))
const { palettes: entries } = bundle

test('the built-in palettes the build writes are ones every reader accepts', () => {
  assert.equal(parseBuiltin(bundleJson(bundle)).palettes.length, entries.length)
})

test('every work that holds a built-in palette has its original-language title', () => {
  const held = new Set(entries.flatMap((e) => (e.subject ? [aboutOf(commons.works, e.subject)?.work.id] : [])))

  for (const work of commons.works.filter((w) => held.has(w.id))) {
    assert.ok(work.native, `${work.id}: no native title`)
  }
})

test('the commons carries the danbooru tag find searches', () => {
  const byName = new Map(entries.map((e) => [e.name, e]))
  const tag = (name: string) => aboutOf(commons.works, byName.get(name)?.subject)?.character?.danbooru
  assert.equal(tag('ttheme-project@ttheme/lucky-star/hiiragi-kagami'), 'hiiragi_kagami')
})

test('a swatch shows six different colors: the foreground, cursor and selection, then red, green and blue', () => {
  for (const e of entries) {
    const colors = swatch(e)
    assert.equal(new Set(colors).size, 6, `${e.name}: ${colors.join(' ')}`)
    assert.equal(colors[0], e.foreground)
  }

  const ansi = Array.from({ length: 16 }, (_, i) => `#0000${i.toString(16).padStart(2, '0')}`)

  const twin = swatch({ foreground: '#eeeeee', cursor: '#ff00ff', selection: '#333333', ansi })

  assert.deepEqual(twin, ['#eeeeee', '#ff00ff', '#333333', ansi[1], ansi[2], ansi[4]])
})
