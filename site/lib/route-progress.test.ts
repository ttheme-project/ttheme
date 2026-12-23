import { expect, test } from 'bun:test'
import { runInNewContext } from 'node:vm'
import { ROUTE_KEY, ROUTE_SCRIPT } from '@/lib/route-progress'

const CLICKED = 1_000_000

function arrival({
  clock,
  activated = 0,
  wait = 300,
  drawn = true,
  type = 'navigate',
}: {
  clock: number
  activated?: number
  wait?: number
  drawn?: boolean
  type?: string
}) {
  const kept = new Map([[ROUTE_KEY, JSON.stringify({ nav: CLICKED, at: drawn ? CLICKED : null })]])
  const style = new Map<string, string>()
  const dataset: Record<string, string> = {}

  let reveal = () => {}

  runInNewContext(ROUTE_SCRIPT, {
    window: { onpagereveal: null, navigation: {} },
    document: {
      documentElement: { style: { setProperty: (name: string, value: string) => style.set(name, value) }, dataset },
      querySelector: () => null,
    },
    sessionStorage: {
      getItem: (key: string) => kept.get(key) ?? null,
      removeItem: (key: string) => kept.delete(key),
    },
    performance: { now: () => clock, getEntriesByType: () => [{ activationStart: activated, type }] },
    Date: { now: () => CLICKED + wait },
    addEventListener: (_: string, listener: typeof reveal) => {
      reveal = listener
    },
    requestAnimationFrame: () => {},
  })
  reveal()

  return { arriving: 'arriving' in dataset, from: style.get('--route-from'), left: kept.size }
}

test('a page takes the bar over from the one before it, however long ahead of the click it was prerendered', () => {
  expect(arrival({ clock: 300 })).toEqual({ arriving: true, from: '300', left: 0 })
  expect(arrival({ clock: 1200, activated: 900 })).toEqual({ arriving: true, from: '300', left: 0 })
})

test('a page whose bar was never drawn before it starts the bar over', () => {
  expect(arrival({ clock: 1200, activated: 900, drawn: false })).toEqual({ arriving: true, from: '0', left: 0 })
})

test('a page gone back to draws the bar as one opened by a link does', () => {
  expect(arrival({ clock: 300, type: 'back_forward' })).toEqual({ arriving: true, from: '300', left: 0 })
  expect(arrival({ clock: 300, wait: 60_000, type: 'back_forward' })).toEqual({ arriving: true, from: '0', left: 0 })
})

test('a page opened from outside the site leaves the bar alone', () => {
  expect(arrival({ clock: 60_000 })).toEqual({ arriving: false, from: undefined, left: 0 })
  expect(arrival({ clock: 300, wait: 60_000 })).toEqual({ arriving: false, from: undefined, left: 0 })
})
