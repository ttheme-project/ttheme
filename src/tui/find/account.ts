import { SITES } from '../../core/booru-sites.ts'
import type { Site } from '../../core/booru-terms.ts'
import { characters, cells as columns } from '../../core/text.ts'
import * as say from '../../messages/tui/find.ts'
import { linked } from '../ansi.ts'
import { editing } from '../behaviors.ts'
import { plain } from '../field.ts'
import { overlay } from '../help.ts'
import type { Action } from '../kit/action.ts'
import type { Placement } from '../kitty.ts'
import { cut } from '../line.ts'
import { boxEdge, boxed, boxTitle, buttonOf, framed } from '../parts.ts'
import { FG_RESET, LOOKS, MARKS, painter, slotFg } from '../style.ts'
import { unzoned, zone } from '../zones.ts'
import { type FindLine, lineAt, lineOf, PICTURE, wrapped } from './draw.ts'
import { foot } from './notes.ts'
import type { Paint } from './paint.ts'
import type { AccountAsk, FindSpot, Frame } from './types.ts'
import { type AccountView, layerOf, type Owns } from './types.ts'

function accountDialog(ask: AccountAsk, cols: number): string[] {
  const p = painter(true)
  const w = Math.min(62, cols - 4)
  const row = (content: string) => boxed(p, content, w)
  const room = w - 6
  const ink = slotFg(ask.siteAnsi)
  const shown = cut(ask.link.replace(/^https?:\/\//, ''), room - 2)

  const link = zone(
    { kind: 'link', url: ask.link } satisfies FindSpot,
    `${ink}${MARKS.link} ${linked(shown, ask.link)}${FG_RESET}`,
    LOOKS.bold,
  )

  const told = ask.note
    ? p.warn(cut(ask.note, room))
    : ask.read
      ? p.dim(`→ ${ask.read}`)
      : ask.typed.trim()
        ? p.warn(ask.unread)
        : ''

  const typing = ask.focus === 'field'
  const empty = typing ? '_' : p.dim(ask.field)
  const box = framed(p, w - 6, ask.typed ? `${ask.typed}${typing ? '_' : ''}` : empty, typing)
  const field = box.map((line) => zone({ kind: 'account', act: 'field' } satisfies FindSpot, line, LOOKS.soft))
  const saveState = ask.read ? (ask.focus === 'save' ? 'focus' : 'idle') : 'off'
  const saveChip = buttonOf(p, 'Save', saveState)
  const save = ask.read ? zone({ kind: 'account', act: 'save' } satisfies FindSpot, saveChip, LOOKS.flat) : saveChip

  return [
    boxTitle(w, ` ${ask.title} `, p.dim, p.bold),
    row(''),
    ...wrapped(ask.about, room).map((line) => row(`  ${line}`)),
    row(''),
    row(`  ${link}`),
    row(''),
    row(`  ${ask.field}`),
    ...field.map((line) => row(`  ${line}`)),
    row(`  ${told}`),
    row(''),
    row(`${' '.repeat(Math.max(0, Math.floor((w - 2 - columns(save)) / 2)))}${save}`),
    row(''),
    p.dim(boxEdge(w, 'bottom')),
  ]
}

export function accountOver(
  lines: FindLine[],
  images: Placement[],
  cols: number,
  rows: number,
  ask: AccountAsk,
  waiting: boolean,
  tick: boolean,
): Frame {
  const dialog = accountDialog(ask, cols)
  const w = Math.max(...dialog.map((line) => columns(unzoned(line))))
  const x = Math.floor((cols - w) / 2)
  const y = Math.max(0, Math.min(Math.max(1, Math.floor((rows - dialog.length) / 2)), rows - 1 - dialog.length))
  lines[rows - 2] = lineOf(cols)
  lines[rows - 1] = lineOf(cols)
  foot(lineAt(lines, rows - 1), cols, {
    badge: `${PICTURE} (ACCOUNT)`,
    keys: [
      ['↑↓', 'move'],
      ['enter', 'save'],
      ['ctrl+v', 'paste'],
      ['ctrl+o', 'profile'],
    ],
    right: ['esc', 'close'],
  })

  return {
    lines: overlay(
      lines.map((l) => l.render()),
      dialog,
      cols,
      rows,
      1,
    ),
    images: images.filter(
      (image) =>
        image.col + image.cols <= x ||
        image.col >= x + w ||
        image.row + image.rows <= y ||
        image.row >= y + dialog.length,
    ),
    zones: [],
    loader: waiting,
    tick,
  }
}

const ACCOUNT_MOST = 200

function siteOf(ask: AccountAsk): Site | undefined {
  return SITES.find((site) => site.key === ask.key)
}

interface Host {
  view: Owns<AccountView>
  paint: Paint
  visit: (url: string) => boolean
  paste: () => void
  put: (setting: string, value: string) => void
}

export class Account {
  private readonly view: Owns<AccountView>
  private readonly paint: Paint
  private readonly visit: (url: string) => boolean
  private readonly paste: () => void
  private readonly put: (setting: string, value: string) => void

  constructor(host: Host) {
    this.view = host.view
    this.paint = host.paint
    this.visit = host.visit
    this.paste = host.paste
    this.put = host.put
  }

  ask(setting: string): void {
    const site = SITES.find((one) => one.account?.setting === setting)
    const account = site?.account

    if (!site || !account || layerOf(this.view).on !== 'grid') {
      return
    }

    this.view.account = {
      key: site.key,
      site: site.name,
      siteAnsi: site.ansi,
      title: say.accountTitle(site.name, account.wants),
      about: account.ask,
      field: account.field,
      link: account.profile(site.origin),
      unread: account.unread,
      typed: '',
      read: '',
      focus: 'field',
    }
    this.paint.draw()
  }

  actions(ask: AccountAsk): Action[] {
    return [
      { name: 'close', keys: ['esc'], run: () => this.close() },
      { name: 'open', keys: ['ctrl-o'], run: () => this.visit(ask.link) },
      { name: 'paste', keys: ['ctrl-v', 'alt-v'], run: () => this.paste() },
      { name: 'submit', keys: ['enter'], run: () => this.save(ask) },
      {
        name: 'move',
        keys: ['down', 'up', 'ctrl-j', 'ctrl-k', 'tab', 'shift-tab'],
        run: () => this.flip(ask),
      },
      editing({
        text: () => ask.typed,
        set: (typed) => this.type(typed),
        accept: (ch) => /^[\x20-\x7e]$/.test(ch) && ask.typed.length < ACCOUNT_MOST,
      }),
    ]
  }

  point(ask: AccountAsk, act: 'field' | 'save'): void {
    if (act === 'save') {
      this.save(ask)
    } else {
      ask.focus = 'field'
      this.paint.draw()
    }
  }

  fill(said: { text: string } | { note: string }): void {
    const ask = this.view.account

    if (!ask) {
      return
    }

    if ('text' in said) {
      this.type(
        characters(`${ask.typed}${plain(said.text).trim()}`)
          .slice(0, ACCOUNT_MOST)
          .join(''),
      )
    } else {
      ask.note = said.note
      this.paint.draw()
    }
  }

  private type(typed: string): void {
    const ask = this.view.account
    const account = ask && siteOf(ask)?.account

    if (ask && account) {
      ask.typed = typed
      ask.read = account.read(typed)
      ask.focus = 'field'
      ask.note = undefined
      this.paint.draw()
    }
  }

  private close(): void {
    this.view.account = undefined
    this.paint.draw()
  }

  private flip(ask: AccountAsk): void {
    ask.focus = ask.read && ask.focus === 'field' ? 'save' : 'field'
    this.paint.draw()
  }

  private save(ask: AccountAsk): void {
    const account = siteOf(ask)?.account

    if (ask.read && account) {
      this.view.account = undefined
      this.put(account.setting, ask.read)
    }
  }
}
