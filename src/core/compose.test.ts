import assert from 'node:assert/strict'
import { test } from 'node:test'

import { compose, lookalikes } from './compose.ts'
import { check, hueGap, ROLE_HUES } from './contrast.ts'
import { inGamut } from './fix.ts'
import { mirror, slotOf } from './mirror.ts'
import { lookOf, toneOf } from './tone.ts'

test('a picked color that reads stays as it was picked', () => {
  const picks = new Map([
    ['cursor', '#e8b04a'],
    ['selection', '#3b2a4c'],
    ['foreground', '#ffffff'],
    ['ansi1', '#e14d6c'],
    ['ansi4', '#7f9be0'],
    ['ansi6', '#55b7b0'],
    ['ansi9', '#e0696d'],
  ])

  const { shade } = compose('wren', picks)

  for (const [slot, hex] of picks) assert.equal(slotOf(shade, slot), hex, slot)
})

test('a mood calms or strengthens the picked colors too, each at its own hue and lightness', () => {
  const picks = new Map([
    ['cursor', '#e8b04a'],
    ['selection', '#3b2a4c'],
    ['ansi4', '#7f9be0'],
  ])

  const [soft, vivid] = (['soft', 'vivid'] as const).map((mood) => compose('wren', picks, mood).shade)

  assert.ok(soft && vivid)

  for (const [slot, hex] of picks) {
    const own = lookOf(hex)
    const calm = lookOf(slotOf(soft, slot))
    const strong = lookOf(slotOf(vivid, slot))

    assert.ok(calm.chroma < own.chroma * 0.8 && strong.chroma > own.chroma * 1.05, slot)

    for (const { hue, tone } of [calm, strong]) {
      assert.ok(hueGap(hue, own.hue) < 2 && Math.abs(tone - own.tone) < 0.5, slot)
    }
  }
})

test('a picked color too dark to read rises at its own hue, and the bright color beside it stays the lighter', () => {
  const dark = '#22397a'

  for (const slot of ['ansi4', 'ansi12']) {
    const { shade } = compose(
      'wren',
      new Map([
        ['cursor', '#e8b04a'],
        [slot, dark],
      ]),
    )

    const risen = lookOf(slotOf(shade, slot))

    assert.ok(Math.abs(risen.tone - (slot === 'ansi4' ? 58 : 64)) < 0.5, `${slot} at ${risen.tone}`)
    assert.ok(hueGap(risen.hue, lookOf(dark).hue) < 2, `${slot} at ${risen.hue}°`)
    assert.ok(toneOf(slotOf(shade, 'ansi12')) - toneOf(slotOf(shade, 'ansi4')) > 5.5, slot)
  }
})

test('the ANSI color beside a pale pick takes its hue, not its paleness', () => {
  const pale = '#f3c9c4'

  const { shade } = compose(
    'wren',
    new Map([
      ['cursor', '#e8b04a'],
      ['ansi9', pale],
    ]),
  )

  const beside = lookOf(slotOf(shade, 'ansi1'))

  assert.ok(hueGap(beside.hue, lookOf(pale).hue) < 2, `at ${beside.hue}°`)
  assert.ok(beside.chroma > 0.13, `at ${beside.chroma}`)
})

test('an ANSI color nobody picked stays nearer its own role than any other, whatever the main color', () => {
  for (let hue = 0; hue < 360; hue += 15) {
    const { shade } = compose('wren', new Map([['cursor', inGamut(0.7, 0.15, hue)]]))

    for (const [role, { center }] of ROLE_HUES) {
      const at = lookOf(slotOf(shade, `ansi${role}`)).hue
      const nearest = Math.min(...[...ROLE_HUES.values()].map((band) => hueGap(band.center, at)))

      assert.equal(hueGap(center, at), nearest, `ansi${role} at ${at}° beside ${hue}°`)
    }
  }
})

test('two picked colors that read as one come out apart, the main one as it was and the rest around the other', () => {
  const picks = new Map([
    ['cursor', '#e8b04a'],
    ['ansi11', '#e6b04f'],
  ])

  const { shade } = compose('wren', picks)

  assert.equal(shade.cursor, '#e8b04a')
  assert.deepEqual(lookalikes([...picks.keys()], shade), [])
  assert.ok(toneOf(slotOf(shade, 'ansi11')) - toneOf(slotOf(shade, 'ansi3')) > 5.5)
})

test('pale picks that read as one at their own lightness take the lightness of their roles', () => {
  const picks = new Map([
    ['cursor', '#e8b04a'],
    ['ansi1', '#f7dcd8'],
    ['ansi3', '#f5e6cf'],
  ])

  assert.deepEqual(check({ name: 'wren', ...compose('wren', picks).shade }), [])
})

test('whatever the picks and the mood, a palette and its mirror pass every contrast check', () => {
  for (let hue = 0; hue < 360; hue += 15) {
    for (const [l, c] of [
      [0.3, 0.12],
      [0.62, 0.2],
      [0.93, 0.08],
    ] as const) {
      const picks = ['cursor', 'ansi1', 'ansi2'].map((slot, i) => [slot, inGamut(l, c, hue + i * 47)] as const)

      for (const mood of ['faithful', 'soft', 'vivid'] as const) {
        for (const count of [1, picks.length]) {
          const theme = { name: 'wren', ...compose('wren', new Map(picks.slice(0, count)), mood).shade }
          const named = `${count} from hue ${hue} at ${l}, ${mood}`

          assert.deepEqual(check(theme), [], named)
          assert.deepEqual(check({ name: 'wren', ...mirror(theme) }), [], `${named}, mirrored`)
        }
      }
    }
  }
})
