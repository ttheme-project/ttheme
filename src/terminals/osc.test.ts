import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { PaletteEntry } from '../core/manifest.ts'
import { answered, colorQuery, paletteOsc, parseOscColors, restoreOsc, specColors } from './osc.ts'

const orla: PaletteEntry = {
  name: 'orla',
  background: '#0e2124',
  foreground: '#e0f4f2',
  cursor: '#39c5bb',
  selection: '#1b3b3e',
  ansi: Array.from({ length: 16 }, (_, i) => `#0000${i.toString(16).padStart(2, '0')}`),
  gate: [11.92, 8.03, 0, 11.92, 1.88],
  backdrop: { slot: 'cursor', color: '#7cc1d6', opacity: 0.2 },
}

test('paletteOsc emits the same sequences as the zsh osc adapter', () => {
  const osc = paletteOsc(orla)
  assert.ok(osc.startsWith('\x1b]11;#0e2124\x1b\\\x1b]10;#e0f4f2\x1b\\\x1b]12;#39c5bb\x1b\\\x1b]17;#1b3b3e\x1b\\'))
  assert.ok(osc.endsWith(orla.ansi.map((c, i) => `\x1b]4;${i};${c}\x1b\\`).join('')))
})

test('a tab on another palette takes its selected text and cursor text as its config would, and gives them back', () => {
  const kitty = { selects: true, cursorText: true } as const
  assert.ok(paletteOsc(orla, undefined, kitty).endsWith('\x1b]19;#e0f4f2\x1b\\\x1b]21;cursor_text=#0e2124\x1b\\'))
  assert.equal(paletteOsc(orla, [3], kitty), '\x1b]17;#1b3b3e\x1b\\')
  assert.ok(!paletteOsc(orla).includes('\x1b]19;'))

  const saved = new Map([
    ['11', 'rgb:1e1e/2222/2828'],
    ['10', 'rgb:dddd/eeee/ffff'],
  ])

  assert.equal(
    restoreOsc(saved, ['11', '10'], false, kitty),
    '\x1b]11;rgb:1e1e/2222/2828\x1b\\\x1b]10;rgb:dddd/eeee/ffff\x1b\\\x1b]19;rgb:dddd/eeee/ffff\x1b\\\x1b]21;cursor_text=#1e2228\x1b\\',
  )
  assert.equal(
    restoreOsc(new Map(), ['11', '10'], false, kitty),
    '\x1b]111\x1b\\\x1b]110\x1b\\\x1b]119\x1b\\\x1b]21;cursor_text\x1b\\',
  )
})

test('parseOscColors reads terminal replies with ST and BEL terminators', () => {
  const replies =
    '\x1b]11;rgb:1e1e/2222/2828\x1b\\\x1b]4;0;rgb:0000/0000/0000\x07noise\x1b]12;rgba:ffff/0000/0000/aaaa\x1b\\'

  const colors = parseOscColors(replies)
  assert.equal(colors.get('11'), 'rgb:1e1e/2222/2828')
  assert.equal(colors.get('4;0'), 'rgb:0000/0000/0000')
  assert.equal(colors.get('12'), 'rgba:ffff/0000/0000/aaaa')
})

test('restoreOsc replays captured colors as set sequences', () => {
  const saved = new Map([
    ['11', 'rgb:1e1e/2222/2828'],
    ['4;3', 'rgb:aaaa/bbbb/cccc'],
  ])

  assert.equal(restoreOsc(saved), '\x1b]11;rgb:1e1e/2222/2828\x1b\\\x1b]4;3;rgb:aaaa/bbbb/cccc\x1b\\')
})

test('the color query ends at a DSR, so a terminal that leaves OSC 17 unanswered does not hold it to its deadline', () => {
  const query = colorQuery()
  assert.ok(query.endsWith('\x1b[5n'))
  const codes = query.split('\x1b').flatMap((part) => part.match(/^\](\d+(?:;\d+)?);\?/)?.[1] ?? [])
  assert.equal(codes.length, 20)

  const ghostty = codes
    .filter((code) => code !== '17')
    .map((code) => `\x1b]${code};rgb:1717/1717/1f1f\x1b\\`)
    .join('')

  assert.equal(answered(ghostty), false)
  assert.equal(answered(`${ghostty}\x1b[0n`), true)
  assert.equal(parseOscColors(`${ghostty}\x1b[0n`).size, 19)
})

test('the look the hub hands Browse restores as its colors, and an empty one as resets', () => {
  const spec = ['-', orla.foreground, orla.cursor, orla.selection, ...orla.ansi].join(' ')
  const codes = ['11', '10', '4;3']

  assert.equal(
    restoreOsc(specColors(spec), codes),
    '\x1b]111\x1b\\\x1b]10;rgb:e0/f4/f2\x1b\\\x1b]4;3;rgb:00/00/03\x1b\\',
  )
  assert.equal(restoreOsc(specColors(''), codes), '\x1b]111\x1b\\\x1b]110\x1b\\\x1b]104;3\x1b\\')
})

test('a restore round-trips through the parser', () => {
  const saved = parseOscColors('\x1b]10;rgb:ffff/ffff/ffff\x1b\\')
  assert.deepEqual(parseOscColors(restoreOsc(saved)), saved)
})
