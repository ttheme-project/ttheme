import { expect, test } from 'bun:test'
import { rgb } from '../../src/core/color.ts'
import { heldBy, picksFrom, picksView, withMain, withSpot } from './picks'

const HAIR = '#f08fb0'
const COAT = '#26304f'
const EYES = '#4f7fe0'
const RIBBON = '#f2b632'
const PIN = '#e5483f'
const SKIN = '#fbe1d2'

function pixels(runs: [string, number][]): Uint8ClampedArray {
  return Uint8ClampedArray.from(
    runs.flatMap(([hex, count]) => Array.from({ length: count }, () => [...rgb(hex), 255]).flat()),
  )
}

function started() {
  const picks = picksFrom([SKIN, HAIR, COAT, '#2d1f3a', EYES, RIBBON])

  if (!picks) throw new Error('no picks')

  return picks
}

test('an offered color is one the picture holds, not the blend between two', () => {
  const drawn = pixels([
    [RIBBON, 60],
    [PIN, 40],
    [HAIR, 300],
  ])

  expect(heldBy(drawn, ['#ee7e00', '#ee92b5'], true)).toEqual([HAIR, RIBBON])
})

test('a picture starts from its widest color but the skin, beside the colors a slot takes', () => {
  const { main, others } = started()

  expect(main).toBe(HAIR)
  expect(others).toEqual([COAT, EYES, RIBBON])
  expect(picksFrom([SKIN])?.main).toBe(SKIN)
  expect(picksFrom([])).toBeNull()
})

test('another main color takes the place of the first, which stays among the others', () => {
  const picks = withMain(started(), EYES)

  expect(picks.main).toBe(EYES)
  expect(picks.others).toEqual([COAT, RIBBON, HAIR])
})

test('a press on the picture adds what is there, and an offer nobody used goes with the next press', () => {
  const pressed = withSpot(started(), [PIN, '#7a9a3c'])

  expect(pressed.others).toEqual([COAT, EYES, RIBBON, PIN])
  expect(pressed.spot).toEqual([PIN, '#7a9a3c'])

  const again = withSpot(pressed, ['#5080e2'])

  expect(again.others).toEqual(pressed.others)
  expect(again.spot).toEqual([PIN])
})

test('a color with no slot left for it is marked', () => {
  const view = picksView(withSpot(started(), ['#1a3a2c']))

  expect(view.left).toEqual(['#1a3a2c'])
  expect(view.offers.filter((offer) => offer.left).map(({ hex }) => hex)).toEqual(['#1a3a2c'])
})
