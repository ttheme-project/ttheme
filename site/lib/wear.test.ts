import { expect, test } from 'bun:test'
import { HANDOFF_KEY, HANDOFF_SCRIPT } from '@/lib/handoff'
import type { Shade, Theme } from '@/lib/themes'
import { leadScript, WEAR_KEY } from '@/lib/wear'

const PAGE = 'https://site.example/there'

function shade(background: string, foreground: string): Shade {
  return {
    background,
    foreground,
    cursor: foreground,
    selectionBackground: background,
    ansi: Array.from({ length: 16 }, () => '#808080'),
    gate: [1, 2, 3],
  }
}

function theme(name: string): Theme {
  return {
    ...shade('#101010', '#f0f0f0'),
    id: `ttheme-project@ttheme/${name}`,
    marketplace: 'ttheme-project@ttheme',
    name,
    subject: null,
    work: null,
    also: [],
    character: null,
    from: null,
    mode: 'dark',
    other: shade('#f0f0f0', '#101010'),
  }
}

function landing(stored: string | null) {
  const attributes = new Map([
    ['data-mode', 'dark'],
    ['data-picked', ''],
  ])

  const style = new Map([['--palette-name', JSON.stringify(stored)]])

  const html = {
    style: { setProperty: (name: string, value: string) => style.set(name, value), colorScheme: '' },
    getAttribute: (name: string) => attributes.get(name) ?? null,
    hasAttribute: (name: string) => attributes.has(name),
    removeAttribute: (name: string) => attributes.delete(name),
  }

  const document = { documentElement: html, querySelector: () => null }

  const localStorage = {
    getItem: (key: string) => (key === WEAR_KEY && stored ? JSON.stringify({ t: { name: stored } }) : null),
  }

  new Function('document', 'localStorage', leadScript([theme('lead-one'), theme('lead-two')]))(document, localStorage)

  return { picked: attributes.has('data-picked'), name: style.get('--palette-name') }
}

test('the landing opens on its lead over a stored pick from outside the cast', () => {
  expect(landing('elsewhere')).toEqual({ picked: false, name: JSON.stringify('lead-one') })
})

test('the landing keeps a stored pick from its cast', () => {
  expect(landing('lead-two')).toEqual({ picked: true, name: JSON.stringify('lead-two') })
})

function styled(slots: Record<string, string>) {
  const held = new Map(Object.entries(slots))

  return {
    held,
    style: {
      colorScheme: 'dark only',
      getPropertyValue: (name: string) => held.get(name) ?? '',
      setProperty: (name: string, value: string) => held.set(name, value),
    },
  }
}

function arriving(html: Record<string, string>, body: Record<string, string>, left: Record<string, string>) {
  const [root, page] = [styled(html), styled(body)]
  const dataset: Record<string, string> = {}

  const kept = new Map([
    [
      HANDOFF_KEY,
      JSON.stringify({ to: PAGE, at: Date.now(), t: 'traverse', v: Object.entries(left), l: false, p: null }),
    ],
  ])

  let reveal = (_: { viewTransition: { types: Set<string> } }) => {}

  new Function(
    'window',
    'document',
    'location',
    'sessionStorage',
    'matchMedia',
    'addEventListener',
    'setTimeout',
    HANDOFF_SCRIPT,
  )(
    { onpagereveal: null },
    { documentElement: { style: root.style, dataset }, body: { style: page.style }, querySelector: () => null },
    { href: PAGE },
    { getItem: (key: string) => kept.get(key) ?? null, removeItem: (key: string) => kept.delete(key) },
    () => ({ matches: false }),
    (_: string, listener: typeof reveal) => {
      reveal = listener
    },
    () => 0,
  )

  reveal({ viewTransition: { types: new Set() } })

  return {
    own: Object.fromEntries((JSON.parse(dataset.handoff ?? '{"v":[]}') as { v: [string, string][] }).v),
    shown: page.held.get('--bg') ?? root.held.get('--bg'),
  }
}

test('a page that comes back goes on in the palette it was left in, from the one just worn', () => {
  expect(arriving({ '--bg': '#101010' }, { '--bg': '#202020' }, { '--bg': '#303030' })).toEqual({
    own: { '--bg': '#202020' },
    shown: '#303030',
  })
})

test('a new page takes its own palette from the html element, which has it before the first paint', () => {
  expect(arriving({ '--bg': '#101010' }, {}, { '--bg': '#303030' })).toEqual({
    own: { '--bg': '#101010' },
    shown: '#303030',
  })
})
