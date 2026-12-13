import assert from 'node:assert/strict'
import { test } from 'node:test'
import { homesOf } from '../../store/paths.ts'
import { LOCAL } from './attach.ts'
import { Installs } from './installs.ts'
import type { Current } from './trial.ts'

const tune = { size: 'fill', at: 3, opacity: 0.18 }

function viewOf(shown: number | undefined, keys = [7]) {
  return {
    tiles: keys.map((key) => ({ key })),
    focus: 0,
    shown: shown === undefined ? undefined : { id: shown },
    tune,
    untuned: tune,
    coloring: 'tone',
    sticker: false,
    stickerDefault: false,
    installed: [] as number[],
    queue: [] as number[],
    closing: undefined as { code: number } | undefined,
    help: undefined,
    mode: { on: 'try' },
  }
}

function currentOf(key: number): Current {
  return {
    site: LOCAL,
    id: key,
    key,
    path: `/pictures/${key}.png`,
    ext: 'png',
    size: 0,
    using: 'plain',
    failed: false,
  } as never
}

interface Tried {
  presenting: boolean
  current: Current | undefined
  bringing: (key: number) => boolean
  leave: () => void
  whole: (current: Current) => Promise<Current>
}

function installsOf(view: ReturnType<typeof viewOf>, trial: Tried, finish: (code: number) => void): Installs {
  return new Installs({
    view: view as never,
    grid: () => ({ cols: 80, rows: 24, cell: { w: 8, h: 16 } }),
    homes: homesOf({}, ''),
    entry: { name: 'ann@pastel/tamsin' } as never,
    tone: {} as never,
    blurring: 0,
    signal: new AbortController().signal,
    renders: { run: async () => undefined } as never,
    kept: { profile: async () => {}, links: () => ({}), owned: () => {} } as never,
    paint: { draw: () => {}, flush: () => {} } as never,
    boards: { posts: new Map() } as never,
    thumbs: { holds: () => {} } as never,
    trial: trial as never,
    notice: () => {},
    tell: () => {},
    finish,
    aligns: () => false,
    refreshes: () => false,
    refresh: async () => {},
  })
}

test('leaving while an install waits behind the render on its way installs it before find closes', async () => {
  const view = viewOf(7)

  const trial = {
    presenting: true,
    current: currentOf(7),
    bringing: (key: number) => trial.presenting && key === trial.current.key,
    leave: () => {},
    whole: async (current: Current) => current,
  }

  const closed = Promise.withResolvers<number>()
  const installs = installsOf(view, trial, (code) => closed.resolve(code))

  installs.install()
  assert.deepEqual(view.queue, [])
  installs.leave(2)
  assert.deepEqual(view.closing, { code: 2 }, 'find waits instead of closing')
  trial.presenting = false
  installs.landed()
  assert.deepEqual(view.queue, [7])
  assert.equal(await closed.promise, 2)
  assert.deepEqual(view.installed, [7])
})

test('enter pressed while the try view still brings the picture installs it once it shows, and only while the cursor stays on it', async () => {
  const view = viewOf(undefined, [7, 8])

  const trial = {
    presenting: false,
    current: undefined as Current | undefined,
    loading: 7 as number | undefined,
    bringing: (key: number) => key === trial.loading,
    leave: () => {},
    whole: async (current: Current) => current,
  }

  const closed = Promise.withResolvers<number>()
  const installs = installsOf(view, trial, (code) => closed.resolve(code))

  installs.install()
  assert.deepEqual(view.queue, [], 'nothing to install before the picture shows')
  trial.current = currentOf(7)
  trial.loading = undefined
  view.shown = { id: 7 }
  installs.landed()
  assert.deepEqual(view.queue, [7])

  const moved = viewOf(undefined, [7, 8])

  const still = {
    presenting: false,
    current: undefined,
    bringing: (key: number) => key === 7,
    leave: () => {},
    whole: async (current: Current) => current,
  }

  const left = installsOf(moved, still, (code) => closed.resolve(code))
  left.install()
  moved.focus = 1
  left.leave(3)
  assert.equal(moved.closing, undefined, 'an install asked for a post the cursor left does not hold find open')
})
