import { jest } from 'bun:test'
import assert from 'node:assert/strict'
import { PassThrough } from 'node:stream'
import { test } from 'node:test'
import cells from 'fast-string-width'
import type { Work } from '../../core/commons.ts'
import type { PaletteEntry } from '../../core/manifest.ts'
import type { NameHit } from '../../core/names.ts'
import { OFFICIAL } from '../../core/theme.ts'
import type { Listed, ListedPalette, ListedWork, Listing } from '../../store/marketplace-index.ts'
import { hubTo } from '../hub.ts'
import { BrowsePanel } from './browse.ts'
import type { BrowseIo, Marketplace } from './types.ts'

function entry(name: string, subject?: string): PaletteEntry {
  return {
    name,
    ...(subject ? { subject } : {}),
    background: '#000000',
    foreground: '#eeeeee',
    cursor: '#ffffff',
    selection: '#222222',
    ansi: Array.from({ length: 16 }, () => '#808080'),
    gate: [16.1, 4.6, 0, 16.1, 3.9, 16.1, 0, 0, 0, 4.6, 3.2, 0],
    backdrop: { slot: 'cursor', color: '#7cc1d6', opacity: 0.2 },
  }
}

const works: Work[] = [
  {
    id: 'starfall',
    name: 'Starfall',
    danbooru: 'starfall_(series)',
    characters: [{ id: 'orla' }, { id: 'pip', danbooru: 'pip_(starfall)' }, { id: 'quill' }],
  },
]

function marketplace(source: string, id: string, names: string[], auto = false): Marketplace {
  return {
    source,
    id,
    shown: source === 'ttheme' ? 'the built-in marketplace' : `github.com/${source}`,
    entries: names.map((n) => (id === OFFICIAL ? entry(`${id}/starfall/${n}`, `starfall/${n}`) : entry(`${id}/${n}`))),
    works: [],
    auto,
    status: source === 'ttheme' ? 'updates with ttheme' : 'updated just now',
  }
}

function listedOf(
  source: string,
  id: string,
  stars: number,
  about: string,
  names: string[],
  shelves: { subjects?: Record<string, string>; works?: ListedWork[] } = {},
): Listed {
  const palettes = names.map((name): ListedPalette => {
    const { background, foreground, cursor, selection, ansi } = entry(name)
    const subject = shelves.subjects?.[name]

    return { name, ...(subject ? { subject } : {}), background, foreground, cursor, selection, ansi }
  })

  return { id, source, about, stars, updated: '2026-10-09', palettes, works: shelves.works ?? [] }
}

function listing(...marketplaces: Listed[]): Listing {
  return { marketplaces }
}

const builtin = marketplace('ttheme', OFFICIAL, ['orla', 'quill'])
const pastel = marketplace('alice/ttheme-pastel', 'alice@pastel', ['dusk', 'dawn'])

const FRAME = '\u0001'
const CSI = /\[([0-?]*)[ -/]*([@-~])/y

class Glass {
  readonly frames: string[] = []
  private readonly cells: string[][]
  private row = 0
  private col = 0
  private readonly width: number

  constructor(width: number, height: number) {
    this.width = width
    this.cells = Array.from({ length: height }, () => [])
  }

  feed(text: string): void {
    let at = 0

    while (at < text.length) {
      if (text[at] === '\x1b') {
        at = this.sequence(text, at)
        continue
      }

      const ch = String.fromCodePoint(text.codePointAt(at) as number)
      at += ch.length

      if (ch === '\n') {
        this.row += 1
        this.col = 0
      } else if (ch === '\r') {
        this.col = 0
      } else {
        this.put(ch)
      }
    }
  }

  private put(ch: string): void {
    const wide = cells(ch)
    const line = this.cells[this.row]

    if (!line || wide === 0 || wide > this.width) {
      return
    }

    this.col = Math.min(this.col, this.width - wide)
    line[this.col] = ch

    if (wide === 2) {
      line[this.col + 1] = ''
    }

    this.col += wide
  }

  private sequence(text: string, at: number): number {
    const next = text[at + 1]

    if (next === ']' || next === '_') {
      const ends = [text.indexOf('\x07', at), text.indexOf('\x1b\\', at + 2)].filter((end) => end !== -1)
      const end = Math.min(...ends)

      return text[end] === '\x07' ? end + 1 : end + 2
    }

    CSI.lastIndex = at + 1
    const m = CSI.exec(text)

    if (next !== '[' || !m) {
      return at + 2
    }

    const [whole, params = '', final] = m
    const [a = 0, b = 0] = params.split(';').map(Number)

    if (final === 'H') {
      this.row = Math.max(1, a) - 1
      this.col = Math.max(1, b) - 1
    } else if (final === 'G') {
      this.col = Math.max(1, a) - 1
    } else if (final === 'K') {
      const line = this.cells[this.row] ?? []
      line.length = params === '2' ? 0 : Math.min(line.length, this.col)
    } else if (final === 'J') {
      for (let row = this.row + 1; row < this.cells.length; row++) {
        this.cells[row] = []
      }

      const line = this.cells[this.row] ?? []
      line.length = Math.min(line.length, this.col)
    } else if (final === 'l' && params === '?2026') {
      this.frames.push(
        this.cells
          .map((line) =>
            Array.from(line, (c) => c ?? ' ')
              .join('')
              .trimEnd(),
          )
          .join('\n'),
      )
    }

    return at + 1 + whole.length
  }
}

function io(overrides: Partial<BrowseIo> = {}): BrowseIo {
  return {
    refresh: () => Promise.reject(new Error('offline')),
    fetch: () => Promise.reject(new Error('offline')),
    index: () => Promise.resolve(listing()),
    apply: () => Promise.resolve(),
    visit: () => true,
    ...overrides,
  }
}

const waits = (key: string | number): key is number => Number.isInteger(key)

jest.useFakeTimers()

async function drive(
  keys: (string | number)[],
  opts: {
    columns?: number
    rows?: number
    marketplaces?: Marketplace[]
    installed?: string[]
    updates?: string[]
    due?: string[]
    io?: BrowseIo
    hub?: 'browse'
    search?: string
  } = {},
) {
  const input = new PassThrough()
  const output = new PassThrough() as PassThrough & { columns?: number; rows?: number }
  output.columns = opts.columns ?? 100
  output.rows = opts.rows ?? 24
  const glass = new Glass(output.columns, output.rows)
  output.on('data', (chunk: Buffer) => glass.feed(chunk.toString()))

  const panel = new BrowsePanel({
    marketplaces: opts.marketplaces ?? [builtin, pastel],
    kept: [],
    installed: opts.installed ?? ['ttheme-project@ttheme/starfall/orla', 'alice@pastel/dusk'],
    works,
    ...(opts.updates ? { updates: opts.updates } : {}),
    due: opts.due ?? [],
    io: opts.io ?? io(),
    color: false,
    ...(opts.hub ? { hub: opts.hub } : {}),
    ...(opts.search ? { search: opts.search } : {}),
    input,
    output,
  })

  const pending = panel.run()
  let previous = ''

  for (const key of keys) {
    if (waits(key)) {
      await jest.advanceTimersByTimeAsync(key)
      continue
    }

    await jest.advanceTimersByTimeAsync(previous === '\x1b' ? 80 : 5)
    input.write(key)
    previous = key
  }

  jest.setTimerTickMode({ mode: 'nextAsync' })
  const result = await pending.finally(() => jest.setTimerTickMode({ mode: 'manual' }))

  return {
    result,
    frames: glass.frames.map((frame) => `\n${FRAME}${frame}`).join(''),
    last: glass.frames.at(-1) ?? '',
    panel: panel.result(),
    next: panel.next(),
    ran: panel.applied(),
    log: panel.lines(),
    failed: panel.failure(),
  }
}

const PLAIN_TAB = '\t'
const SHIFT_TAB = '\x1b[Z'
const UP = '\x1b[A'
const DOWN = '\x1b[B'
const RIGHT = '\x1b[C'
const APPLY = ['\r', '\r', 20, '\r']
const ORLA = [RIGHT, RIGHT, DOWN]
const SEARCH = [UP, '\r']
const ADD = [UP, UP, '\r']
const REMOVE = [DOWN, RIGHT, UP, '\r', 'y']
const AUTO = [DOWN, RIGHT, UP, UP, '\r']

test('a marketplace opens in the panel beside the cards from 94 columns, and over them in a narrower window', async () => {
  const wide = await drive([...ORLA, '\x03'])
  assert.match(wide.last, /╭─ ttheme-project@ttheme ─+╮$/m)
  assert.match(wide.last, /^ {4}● ttheme-project@ttheme +│/m)
  assert.match(wide.last, /│ ▌ {4}● orla +│$/m)
  const narrow = await drive([...ORLA, '\x03'], { columns: 80 })
  assert.doesNotMatch(narrow.last, /● ttheme-project@ttheme/)
  assert.match(narrow.last, /^ ╭─ ttheme-project@ttheme ─+╮$/m)
  assert.match(narrow.last, /^ │ ▌ {4}● orla +│$/m)
})

test('a window too narrow for the size it needs still fits that message to its width', async () => {
  const { last } = await drive([PLAIN_TAB], { hub: 'browse', columns: 20, rows: 6 })
  assert.match(last, /^Needs 40×10, now 20×$/m)
})

test('a window too short for the search, the marketplace strip and three rows says how tall it needs to be', async () => {
  const { last } = await drive([PLAIN_TAB], { hub: 'browse', columns: 40, rows: 9 })
  assert.match(last, /Needs 40×10, now 40×9/)
})

test('the Remove marketplace row asks first, and on yes takes the marketplace off the list while its installed palettes stay picked', async () => {
  const { panel, frames } = await drive([...REMOVE, ...'orla'.split(''), ...APPLY])
  assert.deepEqual(panel.removes, ['alice/ttheme-pastel'])
  assert.ok(panel.picked.has('alice@pastel/dusk'))
  assert.match(frames, /Remove alice@pastel\?/)
  const gone = await drive([...REMOVE, '\x1b', 'n'], { installed: ['ttheme-project@ttheme/starfall/orla'] })
  assert.deepEqual(gone.panel.removes, ['alice/ttheme-pastel'])
  assert.doesNotMatch(gone.last, /^ {4}[●○] alice@pastel/m)
  assert.match(gone.last, /^ ▌ {2}● ttheme-project@ttheme +│/m)
  const kept = await drive([DOWN, RIGHT, UP, '\r', 'n', '\x1b', '\x1b'])
  assert.deepEqual(kept.panel.removes, [])
  assert.match(kept.frames, /alice@pastel kept/)
  assert.match(kept.last, /^ ▌ {2}● alice@pastel +│/m)
})

test('adding a marketplace staged for removal takes the removal back and lands in its panel', async () => {
  const { panel, frames, last } = await drive([
    ...REMOVE,
    ...ADD,
    ...'alice/ttheme-pastel'.split(''),
    '\r',
    '\x1b',
    '\x1b',
  ])

  assert.deepEqual(panel.removes, [])
  assert.match(frames.slice(frames.lastIndexOf('Enter marketplace source')), /╭─ alice@pastel ─+╮$/m)
  assert.match(last, /^ ▌ {2}● alice@pastel +│/m)
})

test('the Auto-update row turns a marketplace’s auto-update on and off, and only a change is kept', async () => {
  const on = await drive([...AUTO, '\x1b', ...'orla'.split(''), ...APPLY])
  assert.deepEqual(on.panel.auto, { 'alice/ttheme-pastel': true })
  assert.match(on.frames, /● alice@pastel {2}↻ auto-update/)
  assert.match(on.frames, /Auto-update turns on/)
  assert.match(on.frames, /│ ▌ \[↻ Auto-update {9}\] on +│$/m)
  const back = await drive([...AUTO, '\r', '\x1b', '\x1b'])
  assert.deepEqual(back.panel.auto, {})
})

test('+ Add marketplace takes a source in the panel, fetches it there, and lands in the panel of the marketplace it staged', async () => {
  const neon = marketplace('bob/ttheme-neon', 'bob@neon', ['glow'])
  const fetched: string[] = []

  const { frames, panel, ran } = await drive([...ADD, ...'bob/ttheme-neon'.split(''), '\r', 20, ...APPLY], {
    io: io({
      fetch: (source) => {
        fetched.push(source)

        return Promise.resolve(neon)
      },
    }),
  })

  assert.deepEqual(fetched, ['bob/ttheme-neon'])
  assert.match(frames, /│ │ bob\/ttheme-neon_ +│ │$/m)
  assert.match(frames, /╭─ bob@neon ─+╮$/m)
  assert.match(frames, /│ ▌ {2}○ glow +│$/m)
  assert.deepEqual(
    panel.adds.map((m) => m.id),
    ['bob@neon'],
  )
  assert.deepEqual(panel.auto, {})
  assert.ok(ran)
})

test('esc in the form goes back to the marketplaces keeping what was typed, and a fetch it leaves stages nothing until enter asks again', async () => {
  const neon = marketplace('bob/ttheme-neon', 'bob@neon', ['glow'])
  let fetches = 0

  const slow = io({
    fetch: () => {
      fetches += 1

      return new Promise((resolve) => setTimeout(() => resolve(neon), 60))
    },
  })

  const left = await drive([...ADD, ...'bob/ttheme-neon'.split(''), '\r', '\x1b', 120, '\x03'], { io: slow })
  assert.match(left.frames, /│ [⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏] Fetching bob\/ttheme-neon… +│$/m)
  assert.match(left.last, /│ │ bob\/ttheme-neon +│ │$/m)
  assert.match(left.last, /\[BROWSE\] enter open/)
  assert.deepEqual(left.panel.adds, [])
  const twice = ['\x03', '\x03']

  const again = await drive([...ADD, ...'bob/ttheme-neon'.split(''), '\r', '\x1b', 120, '\r', '\r', 20, ...twice], {
    io: slow,
  })

  assert.equal(fetches, 2)
  assert.deepEqual(
    again.panel.adds.map((m) => m.id),
    ['bob@neon'],
  )
})

test('a marketplace the form asked for and left, then added from Search, is added there and Search keeps its keys', async () => {
  const neon = marketplace('bob/ttheme-neon', 'bob@neon', ['glow'])
  const index = () => Promise.resolve(listing(listedOf('bob/ttheme-neon', 'bob@neon', 12, 'Neon palettes', ['glow'])))
  const fetch = () => new Promise<Marketplace>((resolve) => setTimeout(() => resolve(neon), 60))

  const { frames, panel } = await drive(
    [...ADD, ...'bob/ttheme-neon'.split(''), '\r', '\x1b', 120, DOWN, '\r', 20, ' ', 20, UP, 20, '\x03', '\x03'],
    { io: io({ index, fetch }) },
  )

  assert.deepEqual(
    panel.adds.map((m) => m.id),
    ['bob@neon'],
  )
  assert.match(frames, /^ ▌ {2}● bob@neon .*Will add/m)
  assert.match(
    frames.split(FRAME).findLast((frame) => frame.includes('[BROWSE (SEARCH)]')) ?? '',
    /\[BROWSE \(SEARCH\)\] enter back/,
  )
})

test('a failed update says so on its marketplace’s card, and the panel gives the reason', async () => {
  const { frames } = await drive([DOWN, '\x1b'], { due: ['alice/ttheme-pastel'] })
  assert.match(frames, /● alice@pastel {2}Update failed/)
  assert.match(frames, / │ Update failed: offline/)
})

test('inside the tabs, tab asks for the next screen at once, or first asks about what is staged', async () => {
  const clean = await drive([PLAIN_TAB], { hub: 'browse' })
  assert.equal(clean.result, 'cancel')
  assert.equal(clean.next, hubTo('config'))
  const back = await drive([SHIFT_TAB], { hub: 'browse' })
  assert.equal(back.next, hubTo('preview'))

  const stay = await drive([...ORLA, ' ', PLAIN_TAB, '\x1b', ...APPLY], { hub: 'browse', installed: [] })
  assert.match(stay.frames, /Apply 1 change before you leave\?/)
  assert.equal(stay.result, 'submit')
  assert.equal(stay.next, undefined)

  const discard = await drive([...ORLA, ' ', PLAIN_TAB, 'n'], { hub: 'browse', installed: [] })
  assert.equal(discard.result, 'cancel')
  assert.equal(discard.next, hubTo('config'))

  const apply = await drive([...ORLA, ' ', PLAIN_TAB, 'y', 50], { hub: 'browse', installed: [] })
  assert.equal(apply.result, 'submit')
  assert.equal(apply.next, hubTo('config'))
  assert.equal(apply.panel.picked.size, 1)
  assert.ok(apply.ran)
})

test('ctrl-c or esc with something staged asks before leaving, esc stays, and a second ctrl-c leaves without it', async () => {
  const { last, result, ran } = await drive([...ORLA, ' ', '\x03', '\x1b', '\x1b', '\x1b', '\x03'])
  assert.match(last, /Apply 1 change before you leave\?/)
  assert.equal(result, 'cancel')
  assert.equal(ran, false)
})

test('ctrl-c on the review asks there before leaving, and esc goes back to the review', async () => {
  const { frames, result, ran } = await drive([...ORLA, ' ', '\r', 20, '\x03', 20, '\x1b', 20, '\x1b', '\x03', '\x03'])
  const shown = frames.split(FRAME)
  const asked = shown.findIndex((frame) => /Review changes[\s\S]*Apply 1 change before you leave\?/.test(frame))
  assert.ok(asked > 0, 'the review shows the question')
  assert.match(shown[asked + 1] ?? '', /Review changes/)
  assert.doesNotMatch(shown[asked + 1] ?? '', /before you leave\?/)
  assert.equal(result, 'cancel')
  assert.equal(ran, false)
})

test('a question in a narrow window shortens so its answers stay whole', async () => {
  const answered = (frames: string, answers: string[]) =>
    frames.split('\n').some((line) => answers.every((answer) => new RegExp(`\\b${answer}\\b`).test(line)))

  for (const columns of [40, 49, 64]) {
    const leave = await drive([...ORLA, ' ', '\x03', '\x03'], { columns })
    assert.ok(answered(leave.frames, ['Apply', 'Review', 'Discard', 'Stay']), `${columns} columns`)
  }

  const remove = await drive([DOWN, RIGHT, UP, '\r', 'n', '\x03'], { columns: 60 })
  assert.ok(answered(remove.frames, ['Remove', 'Keep']))
})

test('tab does nothing in browse on its own', async () => {
  const plain = await drive([PLAIN_TAB, '\x1b'])
  assert.equal(plain.result, 'cancel')
})

test('a window short on rows folds the heading and the search box into one line', async () => {
  const { last } = await drive(['\x1b'], { rows: 14 })
  assert.doesNotMatch(last, /^ ╭/m)
})

test('a long list says how many rows lie above and below the window', async () => {
  const many = marketplace(
    'ttheme',
    'ttheme',
    Array.from({ length: 30 }, (_, i) => `p${String(i).padStart(2, '0')}`),
  )

  const top = await drive([RIGHT, RIGHT, '\x1b', '\x1b'], { marketplaces: [many], rows: 14, installed: [] })
  assert.doesNotMatch(top.last, /↑ \d+ more/)
  assert.match(top.last, /├─+ ↓ \d+ more ─┤$/m)

  const deep = await drive([RIGHT, RIGHT, ...Array.from({ length: 20 }, () => DOWN), '\x03'], {
    marketplaces: [many],
    rows: 14,
    installed: [],
  })

  assert.match(deep.last, /│ ↑ \d+ more +│$/m)
  assert.match(deep.last, /├─+ ↓ \d+ more ─┤$/m)
})

test('a marketplace’s card says where it comes from, what it holds and when it was updated, and the panel beside it what is in it and what can be done to it', async () => {
  const { last } = await drive([DOWN, '\x1b'], { columns: 120 })
  assert.match(last, /^ ▌ {2}● alice@pastel +│/m)
  assert.match(last, /^ ▌ {4}alice\/ttheme-pastel +│/m)
  assert.match(last, /╭─ alice@pastel ─+╮$/m)
  assert.match(last, /│ {4}⇡ Update now {12}Updated just now +│$/m)
  assert.match(last, /│ {4}↻ Auto-update {11}off +│$/m)
  assert.match(last, /│ {4}× Remove marketplace +│$/m)
  assert.match(last, /│ {4}● dusk +│$/m)
  assert.match(last, /│ {4}○ dawn +│$/m)
})

test('ctrl+r and ctrl+s never end up in the search text', async () => {
  const { frames } = await drive(['k', '\x12', '\x13', 'i', '\x1b', '\x1b'])
  assert.match(frames, /│ ⌕ ki_ +│/)
})

test('Search marketplace opens a screen of its own that loads the marketplace list as it opens, which Browse alone never does', async () => {
  let asked = 0

  const index = () => {
    asked += 1

    return Promise.resolve(listing(listedOf('bob/ttheme-neon', 'bob@neon', 12, 'Neon palettes', ['glow', 'haze'])))
  }

  await drive([20, '\x1b'], { io: io({ index }) })
  assert.equal(asked, 0)
  const { frames } = await drive([UP, 20, '\r', 20, '\x1b', '\x1b'], { io: io({ index }) })
  assert.equal(asked, 1)
  assert.match(
    frames,
    /^ {4}\+ Add marketplace {3}owner\/repo or a folder +│[^\n]*\n ▌ \[⌕ Search marketplace\] {2}find one on GitHub +│/m,
  )
  assert.match(frames, / Search marketplace \(1 found\)$/m)
  assert.match(frames, /^ +← Back +│ bob\/ttheme-neon +│$/m)
  assert.match(frames, /│ Neon palettes +│/)
  assert.match(frames, /│ {3}glow +│\n.*│ {3}haze +│/)
  assert.match(frames, /\[BROWSE \(SEARCH\)\] space add {3}enter add and go back {3}\? keys +esc back$/m)
})

test('a filter that matches no palette says so under the head rows', async () => {
  const { frames } = await drive([...'zzz'.split(''), 20, '\x1b', '\x1b'])
  assert.match(frames, /^ {4}No palettes match 'zzz'/m)
})

test('typing in the search filters the list at once, a whole palette name included, and what Browse filtered opens it', async () => {
  const index = () =>
    Promise.resolve(
      listing(
        listedOf('bob/ttheme-neon', 'bob@neon', 12, 'Neon palettes', ['glow']),
        listedOf('alice/ttheme-pastel', 'alice@pastel', 3, 'Soft palettes', ['dusk']),
      ),
    )

  const typed = await drive([...SEARCH, 20, ...'glow'.split(''), '\x1b', '\x1b', '\x1b'], { io: io({ index }) })
  assert.match(typed.frames, / Search marketplace \(2 found\)$/m)
  assert.match(typed.frames, / Search marketplace \(1 found\)\n.*\n │ ⌕ glow_/)
  const part = await drive([...SEARCH, 20, ...'glo'.split(''), '\x1b', '\x1b', '\x1b'], { io: io({ index }) })
  assert.match(part.frames, /⌕ No marketplaces match 'glo'/)
  const seeded = await drive([...'zzz'.split(''), '\r', 20, '\x1b', '\x1b', '\x1b', '\x1b'], { io: io({ index }) })
  assert.match(seeded.frames, /│ ⌕ zzz_ +│/)
  assert.match(seeded.frames, /⌕ No marketplaces match 'zzz'/)
})

test('a name the provider reads finds its work once typing stops, asking once for the whole word', async () => {
  const asked: string[] = []

  const names = (query: string) => {
    asked.push(query)

    return new Promise<NameHit[]>((resolve) =>
      setTimeout(() => resolve([{ id: 'w/1', label: 'スターフォール', names: ['Starfall'], tags: [] }]), 60),
    )
  }

  const { frames } = await drive([...SEARCH, 20, ...'星降'.split(''), 800, '\x1b', '\x1b', '\x1b'], {
    io: io({ names }),
  })

  assert.deepEqual(asked, ['星降'])
  assert.match(frames, /Looking up names…/)
})

test('a search nothing answers offers a request and the builder, and enter on the request opens the form with what was asked', async () => {
  const visited: string[] = []

  const names = () => Promise.resolve([{ id: 'w/9', label: 'Moonlit Harbor', names: [], tags: [] }])

  const { frames } = await drive([...SEARCH, 20, ...'moonlit'.split(''), 800, '\r', 20, '\x1b', '\x1b', '\x1b'], {
    io: io({
      names,
      visit: (url) => {
        visited.push(url)

        return true
      },
    }),
  })

  assert.match(frames, /⌕ No marketplaces match 'moonlit'/)
  assert.match(frames, /Request a character\]? +ask for one on GitHub/)
  assert.match(frames, /Make one/)
  assert.equal(visited.length, 1)
  assert.equal(new URL(visited[0] ?? '').searchParams.get('character'), 'moonlit')
})

test('a search opened on what Browse filtered starts on an answer once nothing matches, and the builder opens under that name', async () => {
  const visited: string[] = []

  const visit = (url: string) => {
    visited.push(url)

    return true
  }

  await drive([...'Moonlit'.split(''), '\r', 800, '\r', 20, DOWN, '\r', 20, '\x1b', '\x1b', '\x1b', '\x1b'], {
    io: io({ names: () => Promise.resolve([]), visit }),
  })

  assert.deepEqual(
    visited.map((url) => [...new URL(url).searchParams.values()].at(-1)),
    ['Moonlit', 'moonlit'],
  )
})

test('where no browser can open, enter on the request shows the address instead', async () => {
  const names = () => Promise.resolve([{ id: 'w/9', label: 'Moonlit Harbor', names: [], tags: [] }])

  const { frames } = await drive([...SEARCH, 20, ...'moonlit'.split(''), 800, '\r', 20, '\x1b', '\x1b', '\x1b'], {
    columns: 160,
    io: io({ names, visit: () => false }),
  })

  assert.match(frames, /issues\/new\?template=character\.yml&character=moonlit/)
})

test("a game inside a series finds the series' palettes", async () => {
  const harbor = { id: 'w/9', label: 'Moonlit Harbor', names: [], tags: ['moonlit_harbor'] }
  const names = () => Promise.resolve([{ ...harbor, lineage: ['starfall_(series)'] }])

  const { frames } = await drive([...SEARCH, 20, ...'moonlit'.split(''), 800, '\x1b', '\x1b', '\x1b'], {
    io: io({ names }),
  })

  assert.match(frames.split(FRAME).findLast((frame) => frame.includes('moonlit')) ?? '', /Starfall/)
})

test('a search taken back while its longer name is asked keeps the works it found', async () => {
  const names = (query: string) =>
    query === '星降'
      ? Promise.resolve([{ id: 'w/1', label: 'スターフォール', names: ['Starfall'], tags: [] }])
      : new Promise<NameHit[]>((resolve) => setTimeout(() => resolve([]), 1000))

  const { frames } = await drive(
    [...SEARCH, 20, ...'星降'.split(''), 800, 'ろ', 700, '\x7f', 1200, '\x1b', '\x1b', '\x1b'],
    {
      io: io({ names }),
    },
  )

  assert.match(frames.split(FRAME).findLast((frame) => frame.includes('星降')) ?? '', /Starfall/)
})

test('a name lookup that failed stops saying so once the search text changes', async () => {
  const { frames } = await drive([...SEARCH, 20, ...'orl'.split(''), 800, '\x15', 30, '\x1b', '\x1b'], {
    io: io({
      index: () => Promise.reject(new Error('cannot reach the list')),
      names: () => Promise.reject(new Error('the name service is away')),
    }),
  })

  const last = frames.split(FRAME).findLast((frame) => frame.includes('[BROWSE (SEARCH)]')) ?? ''
  assert.match(frames, /│ the name service is away +│/)
  assert.match(last, /│ cannot reach the list +│/)
  assert.doesNotMatch(last, /the name service is away/)
})

test('a search handed in by preview opens Search marketplace on it and asks at once', async () => {
  const asked: string[] = []

  const names = (query: string) => {
    asked.push(query)

    return Promise.resolve([])
  }

  const { frames } = await drive([20, '\x1b', '\x1b', '\x1b'], { io: io({ names }), search: 'starfall' })
  assert.deepEqual(asked, ['starfall'])
  assert.match(frames, /│ ⌕ starfall_ +│/)
  assert.match(frames, /^ ▌ {2}Starfall {2}/m)
})

test('a list that did not load says so and space loads it again', async () => {
  let calls = 0
  const neon = listing(listedOf('bob/ttheme-neon', 'bob@neon', 12, 'Neon palettes', ['glow']))

  const index = () => {
    calls += 1

    return calls === 1 ? Promise.reject(new Error('cannot reach the list')) : Promise.resolve(neon)
  }

  const { frames } = await drive([...SEARCH, 20, ' ', 20, '\x1b', '\x1b'], { io: io({ index }) })
  assert.equal(calls, 2)
  assert.match(frames, /The marketplace list did not load/)
  assert.match(frames, /cannot reach the list/)
  assert.match(frames, /bob@neon/)
})

test('enter on a listed marketplace adds it and goes back to its card, and ← Back goes back with nothing added', async () => {
  const neon = marketplace('bob/ttheme-neon', 'bob@neon', ['glow', 'haze'])

  const index = () =>
    Promise.resolve(listing(listedOf('bob/ttheme-neon', 'bob@neon', 12, 'Neon palettes', ['glow', 'haze'])))

  const fetched: string[] = []

  const { frames, panel } = await drive([...SEARCH, 20, '\r', 20, ...'glow'.split(''), ...APPLY], {
    io: io({
      index,
      fetch: (source) => {
        fetched.push(source)

        return Promise.resolve(neon)
      },
    }),
  })

  assert.deepEqual(fetched, ['bob/ttheme-neon'])
  assert.match(frames, /^ ▌ {2}● bob@neon {2}Will add +│/m)
  assert.deepEqual(
    panel.adds.map((m) => m.id),
    ['bob@neon'],
  )
  const back = await drive([...SEARCH, 20, UP, '\r', 20, '\x1b'], { io: io({ index }) })
  assert.match(back.frames, /\[← Back\] +│ Back to your marketplaces/)
  assert.match(back.frames, /\[BROWSE \(SEARCH\)\] enter back {3}\? keys +esc back$/m)
  assert.deepEqual(back.panel.adds, [])
})

test('a source the form cannot read or fetch says why under the field, and one already added is gone to instead', async () => {
  const { frames, panel, last } = await drive([
    ...ADD,
    '\r',
    ...'bob'.split(''),
    '\r',
    '\x15',
    ...'bob/ttheme-neon'.split(''),
    '\r',
    20,
    '\x15',
    ...'alice/ttheme-pastel'.split(''),
    '\r',
    '\x03',
  ])

  assert.match(frames, /│ type a repository or a folder +│$/m)
  assert.match(frames, /│ offline +│$/m)
  assert.deepEqual(panel.adds, [])
  assert.match(last, /╭─ alice@pastel ─+╮$/m)
  assert.match(last, /│ ▌ {2}○ dawn +│\n.*│ {4}● dusk +│$/m)
})

test('enter with something staged opens a review of it, and esc goes back to the list', async () => {
  const { frames, ran } = await drive([
    ...ORLA,
    DOWN,
    ' ',
    '\x1b',
    ...REMOVE,
    ...'orla'.split(''),
    '\r',
    20,
    '\x1b',
    ...APPLY,
  ])

  assert.match(frames, /Review changes/)
  assert.match(frames, /Marketplaces \(1\)/)
  assert.match(frames, /Palettes \(1 to install\)/)
  assert.match(frames, /\+ ttheme-project@ttheme\/starfall\/quill +Starfall/)
  assert.match(frames, /\[BROWSE \(APPLY\)\] enter apply +esc back/)
  const first = frames.indexOf('Review changes')
  assert.ok(frames.indexOf('Browse (', first) > 0)
  assert.ok(frames.indexOf('Review changes', frames.indexOf('Browse (', first)) > 0)
  assert.ok(ran)
})

test('enter on a palette with nothing staged does nothing', async () => {
  const { ran, result, frames } = await drive([...ORLA, '\r', '\x1b', '\x1b'])
  assert.ok(!ran)
  assert.equal(result, 'cancel')
  assert.doesNotMatch(frames, /enter close/)
  assert.doesNotMatch(frames, /Review changes/)
})

test('enter takes a marketplace into the panel, typing lands on the first match there, and esc clears the filter, goes back to the cards, then cancels', async () => {
  const opened = await drive(['\r', '\x1b', '\x1b'])
  assert.equal(opened.result, 'cancel')
  assert.match(opened.frames, /│ ▌ {2}▸ Starfall \(1\/2\) +│$/m)
  assert.match(opened.last, /^ ▌ {2}● ttheme-project@ttheme +│/m)
  const filtered = await drive(['q', 'u', '\x1b', '\x1b', '\x1b'])
  assert.equal(filtered.result, 'cancel')
  assert.match(filtered.frames, /│ ⌕ qu_ +│[\s\S]*│ ▌ {4}○ quill +│$/m)
  assert.match(filtered.frames, /│ ⌕ Search…[^\n]*\n[\s\S]*│ ▌ {4}○ quill +│$/m)
  assert.match(filtered.last, /^ ▌ {2}● ttheme-project@ttheme +│/m)
})

test('? shows the keys in place, ? again lists them all until ? or esc, typing filters them, and enter runs the one chosen', async () => {
  const { last, frames, panel } = await drive(['?', '?', ' ', '?', '\x1b'], { rows: 30 })
  assert.match(frames, /\[BROWSE \(HELP\)\] Press a key to use it/)
  assert.match(frames, /Type to filter/)
  assert.doesNotMatch(last, /Type to filter/)
  assert.deepEqual([...panel.picked].sort(), ['alice@pastel/dusk', 'ttheme-project@ttheme/starfall/orla'])
  const ran = await drive(['?', '?', ...'search'.split(''), '\r', '\x03'])
  assert.match(ran.frames, /▶ Marketplaces +enter on ⌕ Search +Find one on GitHub/)
  assert.doesNotMatch(ran.frames.split('\u0001').at(-2) ?? '', /space +Pick or unpick/)
  assert.match(ran.last, /\[BROWSE \(SEARCH\)\]/)
})

test('applying shows what the work reports and waits for it, and done stays until enter', async () => {
  let calls = 0

  const { frames, ran, log, failed, panel } = await drive(
    [...REMOVE, ...'orla'.split(''), '\r', '\r', 30, '\x1b', '\r', 350, '\r'],
    {
      io: io({
        apply: async (_, report) => {
          calls += 1
          report.status('Fetching glow  1/2')
          report.say('Removed alice@pastel  github.com/alice/ttheme-pastel')
          report.say('\n1 palettes installed — open a new tab')
          await new Promise((resolve) => setTimeout(resolve, 250))
          report.status('')
        },
      }),
    },
  )

  assert.equal(calls, 1)
  assert.ok(ran)
  assert.equal(failed, undefined)
  assert.deepEqual(panel.removes, ['alice/ttheme-pastel'])
  assert.deepEqual(log, [
    'Removed alice@pastel  github.com/alice/ttheme-pastel',
    '',
    '1 palettes installed — open a new tab',
  ])
  assert.match(frames, /Applying changes/)
  assert.match(frames, /\[BROWSE \(APPLY\)\] Keys wait until it ends/)
  assert.match(frames, /✓ Applied \(1 removed\)/)
  assert.match(frames, /\[BROWSE \(APPLY\)\] +enter close/)
})

test('a failed apply says so, keeps what it reported, and still closes on enter', async () => {
  const { frames, failed, log } = await drive([...REMOVE, ...'orla'.split(''), ...APPLY], {
    io: io({
      apply: (_, report) => {
        report.say('Removed alice@pastel')

        return Promise.reject(new Error('cannot write installed.json'))
      },
    }),
  })

  assert.equal(failed?.message, 'cannot write installed.json')
  assert.deepEqual(log, ['Removed alice@pastel'])
  assert.match(frames, /✗ Stopped/)
  assert.match(frames, /✗ cannot write installed\.json/)
})

test('ctrl+r stages the update of an installed palette marked ⇡, and does nothing on one without', async () => {
  const taken = await drive([...'dusk'.split(''), '\x12', ...APPLY], { updates: ['alice@pastel/dusk'] })
  assert.deepEqual(taken.panel.renew, ['alice@pastel/dusk'])
  assert.match(taken.frames, /dusk +⇡ update/)
  assert.match(taken.frames, /Palettes \(1 to update\)/)
  assert.match(taken.frames, /Applied \(1 updated\)/)
  const none = await drive([...'orla'.split(''), '\x12', '\x03'], { updates: ['alice@pastel/dusk'] })
  assert.deepEqual(none.panel.renew, [])
})

test('a marketplace’s palettes sit on its works’ shelves in the panel, named from its own works where the commons has none, its originals after them', async () => {
  const neon: Marketplace = {
    ...marketplace('bob/ttheme-neon', 'bob@neon', []),
    entries: [
      entry('bob@neon/haze'),
      entry('bob@neon/glow', 'neon-city/glow'),
      entry('bob@neon/comet', 'starfall/orla'),
    ],
    works: [{ id: 'neon-city', name: 'Neon City', native: 'ネオン', characters: [{ id: 'glow' }] }],
  }

  const marketplaces = [builtin, pastel, neon]
  const { last } = await drive([DOWN, DOWN, '\x1b'], { columns: 120, marketplaces })
  assert.match(last, /╭─ bob@neon ─+╮$/m)
  assert.match(last, /│ {4}▸ Neon City \(0\/1\) ネオン +│$\n.*│ {4}▸ Starfall \(0\/1\) +│$\n.*│ {4}○ haze +│$/m)

  const { frames, panel } = await drive([DOWN, DOWN, RIGHT, RIGHT, DOWN, ' ', '\r', 20, '\x1b', '\x03', '\x03'], {
    columns: 120,
    marketplaces,
  })

  assert.match(frames, /│ ▌ {2}▾ Neon City \(0\/1\) ネオン +│$\n.*│ {6}○ glow +│$/m)
  assert.ok(panel.picked.has('bob@neon/glow'))
  assert.match(frames, /\+ bob@neon\/glow +Neon City/)
})

test('Search marketplace describes a listed marketplace’s palettes under their works, its originals after them', async () => {
  const index = () =>
    Promise.resolve(
      listing(
        listedOf('bob/ttheme-neon', 'bob@neon', 12, 'Neon palettes', ['glow', 'haze', 'orla'], {
          subjects: { glow: 'neon-city/glow', orla: 'starfall/orla' },
          works: [{ id: 'neon-city', name: 'Neon City' }],
        }),
      ),
    )

  const { frames } = await drive([...SEARCH, 20, '\x1b', '\x1b'], { io: io({ index }), rows: 30 })
  assert.match(frames, /│ Neon City +│\n.*│ {3}glow +│\n.*│ Starfall +│\n.*│ {3}orla +│\n.*│ {3}haze +│/)
})

test('a marketplace added from Search that arrives after you went on to another card leaves the cursor and the panel on that card', async () => {
  const neon = marketplace('bob/ttheme-neon', 'bob@neon', ['glow'])
  const index = () => Promise.resolve(listing(listedOf('bob/ttheme-neon', 'bob@neon', 12, 'Neon palettes', ['glow'])))
  const fetch = () => new Promise<Marketplace>((resolve) => setTimeout(() => resolve(neon), 150))

  const { frames } = await drive([...SEARCH, 40, ' ', 10, '\x1b', 40, DOWN, DOWN, 300, '\x03', '\x03'], {
    io: io({ index, fetch }),
  })

  const after = frames
    .split(FRAME)
    .filter((frame) => frame.includes('bob@neon') && !frame.includes('[BROWSE (SEARCH)]'))
    .at(-1)

  assert.match(after ?? '', /^ ▌ {2}● alice@pastel/m)
  assert.match(after ?? '', /╭─ alice@pastel /)
})
