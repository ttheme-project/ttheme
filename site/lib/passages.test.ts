import { expect, test } from 'bun:test'
import { indexOf, matchesFor, type Passage } from '@/lib/passages'

function passage(url: string, title: string, words: string, names = ''): Passage {
  return { url, title, section: null, names: `${title}\n${names}`, text: words, words }
}

const INDEX = indexOf([
  passage('/pins', 'Pin a Folder', 'A pin gives a folder its own palette, and a picture if you pick one.'),
  passage('/pictures', 'Pictures', 'Set a picture behind your text.'),
  passage('/use', 'use', 'Put a palette on this tab.'),
  passage('/add', 'add', 'Install palettes from a marketplace.'),
  passage('/terminals', 'Terminal Support', 'It works in Novaterm2 and foot.'),
  passage('/presets', 'Presets', 'A preset keeps your pins, your default palette and your settings.'),
  passage('/works/lantern-days', 'Lantern Days', 'terminal palettes', 'ランタンの日々'),
  passage('/palettes/aoba-rin', 'aoba-rin', 'terminal palette Lantern Days ランタンの日々', '青葉リン'),
  passage('/palettes/cafe-noel', 'café-noël', 'terminal palette'),
])

const found = (query: string) => matchesFor(INDEX, query).map(({ passage: { url } }) => url)

test('a passage named for what was asked comes before one that only mentions it', () => {
  expect(found('How do I pin a folder?')[0]).toBe('/pins')
  expect(found('lantern days')).toEqual(['/works/lantern-days', '/palettes/aoba-rin'])
})

test('a word is found in its other forms and by what others call it', () => {
  expect(found('pinning folders')[0]).toBe('/pins')
  expect(found('wallpaper')[0]).toBe('/pictures')
  expect(found('cafe noel')).toEqual(['/palettes/cafe-noel'])
})

test('a verb is found in any form, however short', () => {
  for (const said of ['use', 'using', 'used']) expect(found(`${said} a palette`)[0]).toBe('/use')

  for (const said of ['add', 'adding', 'added', 'adds']) expect(found(said)).toEqual(['/add'])
})

test('a name that ends in a number is found without it, and with a space before it', () => {
  for (const said of ['novaterm2', 'novaterm', 'novaterm 2', 'Does it work in Novaterm?'])
    expect(found(said)[0]).toBe('/terminals')
})

test('a name written without spaces is found by any part of it, down to one character', () => {
  expect(found('ランタン')).toEqual(['/works/lantern-days', '/palettes/aoba-rin'])
  expect(found('青葉')).toEqual(['/palettes/aoba-rin'])
  expect(found('葉')).toEqual(['/palettes/aoba-rin'])
})

test('a question about something else finds nothing, though it shares a common word', () => {
  expect(found('kubernetes ingress palette')).toEqual([])
  expect(found('how do I')).toEqual([])
})
