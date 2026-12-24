import assert from 'node:assert/strict'
import { test } from 'node:test'

import { oklch } from './color.ts'
import { CHROMA_LIFT, CREAM, mirror, olive, OLIVE_EXIT } from './mirror.ts'

const mami = {
  name: 'mami',
  background: '#1b170c',
  foreground: '#e3e2e2',
  cursor: '#e5c55c',
  selectionBackground: '#453e1f',
  ansi: [
    '#272318',
    '#f16e41',
    '#b8cb29',
    '#deb832',
    '#00a6ab',
    '#ff8caa',
    '#70bc79',
    '#dcd4c2',
    '#7d7767',
    '#f3a287',
    '#d3e846',
    '#ffd96c',
    '#00bec3',
    '#ffc0ce',
    '#8ad992',
    '#f9edd0',
  ],
}

const ROUNDING = 0.002

const light = mirror(mami)

test('the light mirror carries an accent as its share of the sRGB edge, never past 1.3 times its own chroma', () => {
  const made = oklch(mami.ansi[5] as string)
  const worn = oklch(light.ansi[5] as string)

  assert.ok(worn.c > made.c * 1.2)
  assert.ok(worn.c <= made.c * CHROMA_LIFT + ROUNDING)
  assert.ok(Math.abs(worn.h - made.h) < 1)

  for (const i of [1, 2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 14]) {
    const own = oklch(mami.ansi[i] as string).c

    assert.ok(oklch(light.ansi[i] as string).c <= own * CHROMA_LIFT + ROUNDING, `ansi${i}`)
  }
})

test('the light mirror turns a yellow or a green its tones leave olive to gold or green', () => {
  const exits = new Map([
    [2, OLIVE_EXIT.green],
    [10, OLIVE_EXIT.green],
    [3, OLIVE_EXIT.yellow],
    [11, OLIVE_EXIT.yellow],
  ])

  for (const [i, exit] of exits) {
    assert.equal(olive(light.ansi[i] as string), false, `ansi${i}`)
    assert.ok(Math.abs(oklch(light.ansi[i] as string).h - exit) < 1, `ansi${i}`)
  }
})

test('the light surfaces of a lemon yellow are cream, not the green a pale lemon reads as', () => {
  const lemon = mirror({ ...mami, cursor: '#ded81f' })

  for (const surface of [lemon.background, lemon.ansi[0] as string]) {
    assert.ok(Math.abs(oklch(surface).h - CREAM.min) < 5, surface)
  }
})
