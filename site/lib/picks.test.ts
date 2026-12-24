import { expect, test } from 'bun:test'
import { mix, rgb } from '../../src/core/color.ts'
import { heldBy, picksFrom, picksView, span, withMain, withSpot } from './picks'

const HAIR = '#f08fb0'
const COAT = '#26304f'
const EYES = '#4f7fe0'
const RIBBON = '#f2b632'
const PIN = '#e5483f'
const SKIN = '#fbe1d2'

function painted(width: number, height: number, colorAt: (x: number, y: number) => string | null) {
  const data = Array.from({ length: width * height }, (_, at) => {
    const color = colorAt(at % width, Math.floor(at / width))

    return color === null ? [0, 0, 0, 0] : [...rgb(color), 255]
  })

  return { data: Uint8ClampedArray.from(data.flat()), width }
}

function started() {
  const picks = picksFrom([SKIN, HAIR, COAT, '#2d1f3a', EYES, RIBBON])

  if (!picks) throw new Error('no picks')

  return picks
}

test('an offered color is one the picture holds, not the blend between two', () => {
  const picture = painted(20, 20, (_, y) => (y < 3 ? RIBBON : y < 5 ? PIN : HAIR))

  expect(heldBy(picture, ['#ee7e00', '#ee92b5'], true)).toEqual([HAIR, RIBBON])
})

test('a color no pixel stands for is never offered, so a picture with nothing to see offers none', () => {
  expect(
    heldBy(
      painted(8, 8, () => HAIR),
      [HAIR, '#5d50cf'],
      true,
    ),
  ).toEqual([HAIR])
  expect(
    heldBy(
      painted(8, 8, () => null),
      ['#000000'],
      false,
    ),
  ).toEqual([])
  expect(
    heldBy(
      painted(8, 8, () => '#ffffff'),
      ['#ffffff'],
      true,
    ),
  ).toEqual([])
})

test('the line two areas blend along is no color of the picture, but a press on it takes it', () => {
  const line = mix(HAIR, COAT, 0.5)
  const picture = painted(24, 8, (x) => (x < 14 ? HAIR : x > 14 ? COAT : line))

  expect(heldBy(picture, [HAIR, COAT, line], true)).toEqual([HAIR, COAT])
  expect(heldBy(picture, [HAIR, COAT, line], false)).toEqual([HAIR, COAT, line])
})

test('a press near an edge reads as far around itself as one in the middle, short of the edge', () => {
  expect(span(400, 12, 800)).toEqual({ from: 388, size: 24 })
  expect(span(4, 12, 800)).toEqual({ from: 0, size: 16 })
  expect(span(796, 12, 800)).toEqual({ from: 784, size: 16 })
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

test('a press takes the offer nearest to it, not the first one close enough', () => {
  const picks = picksFrom(['#2b8f63', '#eec2d7', COAT, RIBBON, '#d1acde'])

  if (!picks) throw new Error('no picks')

  expect(picks.others).toEqual(['#eec2d7', COAT, RIBBON])
  expect(withSpot(picks, ['#cdb1dc']).others).toEqual([...picks.others, '#d1acde'])
  expect(withSpot(picks, [])).toBe(picks)
})

test('a color with no slot left for it is marked', () => {
  const view = picksView(withSpot(started(), ['#1a3a2c']))

  expect(view.left).toEqual(['#1a3a2c'])
  expect(view.offers.filter((offer) => offer.left).map(({ hex }) => hex)).toEqual(['#1a3a2c'])
})
