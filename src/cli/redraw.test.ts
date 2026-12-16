import { spyOn } from 'bun:test'
import assert from 'node:assert/strict'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { writeBundled } from '../../tests/bundled.ts'
import { inMode, type Manifest, type PaletteEntry } from '../core/manifest.ts'
import { encodeRgba, type Rgba } from '../core/png.ts'
import { STICKERING } from '../core/sticker.ts'
import {
  dropImage,
  installBackdrop,
  owedOf,
  rackOf,
  staleBy,
  standingOf,
  triedAs,
  type Work,
  workFor,
} from '../pictures/backdrop.ts'
import { backgroundsDir, colorsOf, edgeBlocks, edgeOf, paintFor, type Picture, readStore } from '../pictures/store.ts'
import { readAvailable } from '../store/available.ts'
import { readInstalled, writeInstalled } from '../store/installed.ts'
import { type Homes, homesOf } from '../store/paths.ts'
import { shelfFor } from './craft.ts'
import { moveColors } from './init/init.ts'
import { bringPictures, owedPictures } from './pictures.ts'
import { redrawColoring, redrawPictures } from './redraw.ts'

const ORLA: PaletteEntry = {
  name: 'ttheme-project@ttheme/orla',
  subject: 'tidewater/orla',
  background: '#11191c',
  foreground: '#e3e2e7',
  cursor: '#7cc1d6',
  selection: '#383b5b',
  ansi: Array.from({ length: 16 }, (_, i) => `#${(0x30 + i * 8).toString(16).repeat(3)}`),
  gate: [13.8, 6.8, 0.02, 10.4, 4.0],
  backdrop: { slot: 'cursor', color: '#7cc1d6', opacity: 0.2 },
}

const MANIFEST: Manifest = { version: '0.1.0', gate: [], palettes: [ORLA], works: [] }

function figure(): Rgba {
  const data = new Uint8Array(16 * 16 * 4)

  for (let y = 2; y < 14; y++) {
    for (let x = 4; x < 12; x++) {
      data.set([40 + y * 12, 40 + y * 12, 40 + y * 12, 255], (y * 16 + x) * 4)
    }
  }

  return { width: 16, height: 16, data }
}

function home(mode: 'dark' | 'light'): Homes {
  const at = homesOf({}, mkdtempSync(join(tmpdir(), 'ttheme-redraw-')))
  mkdirSync(join(at.configHome, 'ttheme'), { recursive: true })
  writeFileSync(join(at.configHome, 'ttheme', 'config.zsh'), `: \${TTHEME_MODE:=${mode}}\n`)
  writeBundled(at, { builtin: MANIFEST, commons: { works: [] } })
  writeInstalled(at, { terminals: [], palettes: ['ttheme-project@ttheme/orla'] })

  return at
}

function install(at: Homes, id = 7, original?: Uint8Array, site = 'safebooru'): Picture {
  const worn = readAvailable(at).palettes.find((entry) => entry.name === 'ttheme-project@ttheme/orla') as PaletteEntry
  const image = figure()

  installBackdrop(
    at.dataHome,
    colorsOf(worn),
    worn.backdrop,
    image,
    { site, id, ext: 'png', bytes: original ?? encodeRgba(image) },
    { width: 40, height: 20 },
    0,
    'tone',
    true,
  )

  return rackOf(at.dataHome, 'ttheme-project@ttheme/orla')[0] as Picture
}

test('a mode switch lays the other ink drawn with the picture, with no original to read, and it is the one a fresh install gives', async () => {
  const at = home('dark')
  const before = install(at)
  const lines: string[] = []
  assert.equal(await redrawPictures(at, (line) => lines.push(line), at.configHome, { emit: false }), 0)
  assert.equal(lines.length, 0)
  const dark = readAvailable(at).palettes.find((entry) => entry.name === 'ttheme-project@ttheme/orla') as PaletteEntry
  const light = paintFor(inMode(dark, 'light'))
  assert.ok(
    existsSync(join(backgroundsDir(at.dataHome), 'inks', `ttheme-project--ttheme--orla-${before.key}.light.png`)),
  )

  writeFileSync(join(at.configHome, 'ttheme', 'config.zsh'), ': ${TTHEME_MODE:=light}\n')
  const original = join(backgroundsDir(at.dataHome), before.original as string)
  chmodSync(original, 0o000)

  try {
    lines.length = 0
    assert.equal(await redrawPictures(at, (line) => lines.push(line), at.configHome, { emit: false }), 1)
    assert.equal(lines.length, 0)
  } finally {
    chmodSync(original, 0o644)
  }

  const swapped = rackOf(at.dataHome, 'ttheme-project@ttheme/orla')[0] as Picture
  assert.deepEqual([swapped.light, swapped.tone], [true, light.hue.color])
  assert.notEqual(swapped.stem, before.stem)

  const fresh = install(home('light'))
  assert.equal(fresh.stem, swapped.stem)

  assert.equal(await redrawPictures(at, (line) => lines.push(line), at.configHome, { emit: false }), 0)
  assert.equal(lines.length, 0)
})

test('an update moves every tone picture to its own colors once, and leaves an install that sets tone alone', async () => {
  const at = home('dark')
  const before = install(at)
  assert.equal(before.coloring, 'tone')

  await moveColors(at, () => {}, at.configHome)

  const moved = rackOf(at.dataHome, 'ttheme-project@ttheme/orla')[0] as Picture
  assert.equal(moved.coloring, 'original')
  assert.notEqual(moved.stem, before.stem)
  assert.equal(readInstalled(at).colorsMoved, true)

  await redrawColoring(at, 'ttheme-project@ttheme/orla', 'tone', moved.key, at.configHome)
  assert.equal((rackOf(at.dataHome, 'ttheme-project@ttheme/orla')[0] as Picture).coloring, 'tone')

  await moveColors(at, () => {}, at.configHome)
  assert.equal((rackOf(at.dataHome, 'ttheme-project@ttheme/orla')[0] as Picture).coloring, 'tone')

  const tone = home('dark')
  writeFileSync(join(tone.configHome, 'ttheme', 'config.zsh'), ': ${TTHEME_MODE:=dark}\n: ${TTHEME_BG_COLORS:=tone}\n')
  install(tone)

  await moveColors(tone, () => {}, tone.configHome)

  assert.equal((rackOf(tone.dataHome, 'ttheme-project@ttheme/orla')[0] as Picture).coloring, 'tone')
  assert.equal(readInstalled(tone).colorsMoved, true)
})

test('a picture whose original cannot be read stays in its tone without keeping the move from being made once', async () => {
  const at = home('dark')
  install(at)
  install(at, 8, new Uint8Array([8]))

  const coloring = (key: string) =>
    rackOf(at.dataHome, 'ttheme-project@ttheme/orla').find((picture) => picture.key === key)?.coloring

  await moveColors(at, () => {}, at.configHome)
  assert.equal(coloring('safebooru_7'), 'original')
  assert.equal(coloring('safebooru_8'), 'tone')
  assert.equal(readInstalled(at).colorsMoved, true)

  await redrawColoring(at, 'ttheme-project@ttheme/orla', 'tone', 'safebooru_7', at.configHome)
  await moveColors(at, () => {}, at.configHome)
  assert.equal(coloring('safebooru_7'), 'tone')
})

test('turning the sticker off draws each picture again once, and a picture with no original is left alone', async () => {
  const at = home('dark')
  const before = install(at)
  const lines: string[] = []
  const again = () => redrawPictures(at, (line) => lines.push(line), at.configHome, { emit: false })
  assert.equal(before.sticker, STICKERING)
  assert.equal(await again(), 0)

  writeFileSync(join(at.configHome, 'ttheme', 'config.zsh'), ': ${TTHEME_MODE:=dark}\n: ${TTHEME_BG_STICKER:=off}\n')
  assert.equal(await again(), 1)

  const off = rackOf(at.dataHome, 'ttheme-project@ttheme/orla')[0]
  assert.equal(off?.sticker, undefined)
  assert.equal(await again(), 0)

  const dir = backgroundsDir(at.dataHome)
  const stored = readStore(dir)
  const held = stored.palettes['ttheme-project@ttheme/orla']?.pictures[0]
  assert.ok(held)
  delete held.original
  writeFileSync(join(dir, 'images.json'), JSON.stringify(stored))
  writeFileSync(join(at.configHome, 'ttheme', 'config.zsh'), ': ${TTHEME_MODE:=dark}\n')
  lines.length = 0
  assert.equal(await again(), 0)
  assert.deepEqual(lines, [])
})

test('a picture the sticker cannot be drawn on says so once, and is not tried again on every sync', async () => {
  const at = home('dark')
  const worn = readAvailable(at).palettes.find((entry) => entry.name === 'ttheme-project@ttheme/orla') as PaletteEntry

  installBackdrop(
    at.dataHome,
    colorsOf(worn),
    worn.backdrop,
    figure(),
    { site: 'safebooru', id: 9, ext: 'png', bytes: new Uint8Array([9]) },
    { width: 40, height: 20 },
    0,
  )

  const lines: string[] = []
  const again = () => redrawPictures(at, (line) => lines.push(line), at.configHome, { emit: false })
  await again()
  assert.equal(lines.filter((line) => line.includes('left as it was')).length, 1)
  assert.equal(rackOf(at.dataHome, 'ttheme-project@ttheme/orla')[0]?.sticker, undefined)
  assert.equal(rackOf(at.dataHome, 'ttheme-project@ttheme/orla')[0]?.tried?.sticker, STICKERING)

  lines.length = 0
  assert.equal(await again(), 0)
  assert.deepEqual(lines, [])
})

test('a picture that cannot be drawn again says so once, then once more only when another drawing is asked of it', async () => {
  const at = home('dark')
  install(at)
  const dir = backgroundsDir(at.dataHome)
  const stored = readStore(dir)
  const held = stored.palettes['ttheme-project@ttheme/orla']?.pictures[0]
  assert.ok(held)
  const { tone: _tone, original: _original, ...bare } = held
  stored.palettes['ttheme-project@ttheme/orla'] = { active: bare.key, pictures: [bare] }
  writeFileSync(join(dir, 'images.json'), JSON.stringify(stored))
  const lines: string[] = []
  const again = () => redrawPictures(at, (line) => lines.push(line), at.configHome, { emit: false })
  const said = () => lines.splice(0)
  const left = () => said().filter((line) => line.includes('left as it was'))
  assert.equal(await again(), 0)
  assert.deepEqual(left(), [`  ▢ ttheme-project@ttheme/orla ${bare.key}, no original to draw it from, left as it was`])
  assert.equal(rackOf(at.dataHome, 'ttheme-project@ttheme/orla')[0]?.stem, bare.stem)
  assert.equal(await again(), 0)
  assert.equal(await again(), 0)
  assert.deepEqual(said(), [])

  writeFileSync(join(at.configHome, 'ttheme', 'config.zsh'), ': ${TTHEME_MODE:=dark}\n: ${TTHEME_BG_BLUR:=4}\n')
  assert.equal(await again(), 0)
  assert.equal(left().length, 1)
  assert.equal(await again(), 0)
  assert.deepEqual(said(), [])
})

test('a mode switch that finds neither the other ink nor an original says so once, not on every sync', async () => {
  const at = home('dark')
  const before = install(at)
  const dir = backgroundsDir(at.dataHome)
  rmSync(join(dir, 'inks'), { recursive: true })
  rmSync(join(dir, before.original as string))
  writeFileSync(join(at.configHome, 'ttheme', 'config.zsh'), ': ${TTHEME_MODE:=light}\n')
  const lines: string[] = []
  const again = () => redrawPictures(at, (line) => lines.push(line), at.configHome, { emit: false })
  assert.equal(await again(), 0)
  assert.equal(lines.filter((line) => line.includes('left as it was')).length, 1)
  lines.length = 0
  assert.equal(await again(), 0)
  assert.deepEqual(lines, [])
  assert.equal(rackOf(at.dataHome, 'ttheme-project@ttheme/orla')[0]?.stem, before.stem)
})

test('what a picture needs is one answer: drawn again for its drawing, swapped for its mode, nothing once that was tried', () => {
  const at = home('dark')
  const picture = install(at)
  const worn = readAvailable(at).palettes.find((entry) => entry.name === 'ttheme-project@ttheme/orla') as PaletteEntry
  const paint = paintFor(worn)
  const wanted = { paint, blur: 0, sticker: true }
  assert.deepEqual(standingOf(picture), { drawn: 'tinted', tone: paint.hue.color, light: false })
  assert.deepEqual(staleBy(picture, wanted), [])
  assert.equal(workFor(picture, wanted), undefined)
  assert.deepEqual(staleBy(picture, { ...wanted, blur: 3, sticker: false }), ['blur', 'sticker'])
  assert.equal(workFor(picture, { ...wanted, blur: 3 })?.by, 'draw')
  const light = { ...wanted, paint: paintFor(inMode(worn, 'light')) }
  assert.deepEqual(staleBy(picture, light), ['mode', 'tone'])
  const swap = workFor(picture, light)
  assert.equal(swap?.by, 'swap')
  assert.equal(workFor(picture, { ...light, blur: 3 })?.by, 'draw')
  assert.equal(workFor(triedAs(picture, (swap as Work).attempt), light), undefined)
  assert.equal(workFor(triedAs(picture, (swap as Work).attempt), wanted), undefined)
  assert.equal(workFor(triedAs(picture, (swap as Work).attempt), { ...light, blur: 3 })?.by, 'draw')
  assert.equal(workFor(picture, wanted, true)?.attempt.coloring, 'original')
  const { tone: _tone, ...old } = picture
  assert.deepEqual(standingOf(old), { drawn: 'never', source: true })
  assert.deepEqual(staleBy(old, wanted), ['undrawn'])
  assert.deepEqual(standingOf({ ...old, coloring: 'original' }), { drawn: 'original' })
})

test('an edge picked for one picture holds when the Sticker setting changes, and the others follow it', () => {
  const at = home('dark')
  const picture = install(at)
  const worn = readAvailable(at).palettes.find((entry) => entry.name === 'ttheme-project@ttheme/orla') as PaletteEntry
  const wanted = { paint: paintFor(worn), blur: 0, sticker: true }
  const { sticker: _sticker, ...bare } = picture
  assert.deepEqual(staleBy(bare, wanted), ['sticker'])
  assert.deepEqual(staleBy({ ...bare, edge: 'cut' }, wanted), [])
  assert.deepEqual(staleBy({ ...bare, edge: 'whole' }, wanted), [])
  assert.equal(workFor({ ...bare, edge: 'cut' }, wanted), undefined)
  assert.deepEqual(staleBy({ ...picture, edge: 'sticker' }, { ...wanted, sticker: false }), [])
  assert.deepEqual(staleBy({ ...picture, edge: 'cut' }, wanted), ['sticker'])
})

test('an edge that would change nothing or cannot be drawn is blocked, with why', () => {
  const at = home('dark')
  const dir = backgroundsDir(at.dataHome)
  const { cut: _cut, sticker: _sticker, outline: _outline, fills: _fills, ...uncut } = install(at)
  assert.deepEqual(edgeBlocks(dir, { ...uncut, outline: 'cut' }, true), { whole: 'bare' })
  assert.deepEqual(edgeBlocks(dir, { ...uncut, outline: 'whole' }, false), { cut: 'uncut', sticker: 'uncut' })
  assert.deepEqual(edgeBlocks(dir, { ...uncut, outline: 'whole' }, true), {})
  assert.deepEqual(edgeBlocks(dir, { ...uncut, cut: 'c.png', outline: 'cut', fills: true }, true), { sticker: 'fills' })
  assert.deepEqual(edgeBlocks(dir, { ...uncut, cut: 'c.png', outline: 'cut' }, false), {})
  assert.equal(edgeOf(dir, { ...uncut, cut: 'c.png', sticker: 1 }), 'sticker')
  assert.equal(edgeOf(dir, { ...uncut, edge: 'sticker', outline: 'cut' }), 'cut')
})

test('a listed picture whose fetch failed is owed until it arrives, and one the user dropped is not', async () => {
  const at = home('dark')

  const listed = {
    ...ORLA,
    pictures: [
      { site: 'konachan', id: 7 },
      { site: 'konachan', id: 8 },
    ],
  }

  install(at, 8, undefined, 'konachan')
  const fetched = spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'))
  const said: string[] = []
  const log = spyOn(console, 'log').mockImplementation((line) => void said.push(String(line)))

  try {
    await bringPictures(at, [listed], [])
  } finally {
    fetched.mockRestore()
    log.mockRestore()
  }

  const dir = backgroundsDir(at.dataHome)
  assert.equal(said.length, 1)
  assert.match(said[0] ?? '', /^ {2}▢ ttheme-project@ttheme\/orla {2}konachan 7, /)
  assert.deepEqual(owedOf(readStore(dir), 'ttheme-project@ttheme/orla'), ['konachan_7'])
  assert.deepEqual(owedPictures(at.dataHome, listed).pictures, [{ site: 'konachan', id: 7 }])
  dropImage(at.dataHome, 'ttheme-project@ttheme/orla', 'konachan_8')
  assert.deepEqual(owedPictures(at.dataHome, listed).pictures, [{ site: 'konachan', id: 7 }])
  install(at, 7, undefined, 'konachan')
  assert.deepEqual(owedOf(readStore(dir), 'ttheme-project@ttheme/orla'), [])
  assert.equal('owed' in readStore(dir), false)
  dropImage(at.dataHome, 'ttheme-project@ttheme/orla', 'konachan_7')
  assert.deepEqual(owedPictures(at.dataHome, listed).pictures, [])
})

test('pictures added in an editor that is then cancelled go, and the picture that was up is up again', () => {
  const at = home('dark')
  install(at, 7)
  install(at, 8)
  const shelf = shelfFor(at, 'ttheme-project@ttheme/orla')
  install(at, 9)
  assert.equal(shelf.added(), 1)
  shelf.discard()
  assert.deepEqual(
    rackOf(at.dataHome, 'ttheme-project@ttheme/orla').map((picture) => picture.key),
    ['safebooru_8', 'safebooru_7'],
  )
})
