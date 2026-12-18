import { SITES } from '../../core/booru-sites.ts'
import { OFF, setting, type Site, type Wanted, wantedAccount, type Who } from '../../core/booru-terms.ts'
import { cells as columns, characters } from '../../core/text.ts'
import * as say from '../../messages/tui/find.ts'
import { linked } from '../ansi.ts'
import { editing } from '../behaviors.ts'
import { plain } from '../field.ts'
import { overlay } from '../help.ts'
import type { Action } from '../kit/action.ts'
import type { Placement } from '../kitty.ts'
import { cut } from '../line.ts'
import { boxed, boxEdge, boxTitle, buttonOf, framed } from '../parts.ts'
import { FG_RESET, LOOKS, MARKS, painter, slotFg } from '../style.ts'
import { unzoned, zone } from '../zones.ts'
import { type FindLine, lineAt, lineOf, PICTURE, wrapped } from './draw.ts'
import { foot } from './notes.ts'
import type { Paint } from './paint.ts'
import { reason } from './session.ts'
import type { AccountAsk, FindSpot, Frame } from './types.ts'
import { type AccountView, layerOf, type Owns } from './types.ts'

function told(ask: AccountAsk, p: ReturnType<typeof painter>, ink: string, room: number): string {
  if (ask.note) {
    return p.warn(cut(ask.note, room))
  }

  if (ask.looking) {
    return p.dim(say.lookingUp(ask.site))
  }

  if (ask.found) {
    const tail = say.foundWho(ask.found.id, ask.found.joined)

    return `${ink}${MARKS.ok}${FG_RESET} ${cut(ask.found.name, room - columns(tail) - 4)}  ${p.dim(tail)}`
  }

  return ask.told ? p.warn(cut(ask.told, room)) : ''
}

function accountDialog(ask: AccountAsk, cols: number): string[] {
  const p = painter(true)
  const w = Math.min(62, cols - 4)
  const row = (content: string) => boxed(p, content, w)
  const room = w - 6
  const ink = slotFg(ask.siteAnsi)
  const forgot = say.forgotName()
  const shown = cut(ask.link.replace(/^https?:\/\//, ''), room - columns(forgot) - 3)

  const link = zone(
    { kind: 'link', url: ask.link } satisfies FindSpot,
    `${ink}${MARKS.link} ${linked(shown, ask.link)}${FG_RESET}`,
    LOOKS.bold,
  )

  const typing = ask.focus === 'field'
  const empty = typing ? '_' : p.dim(ask.field)
  const box = framed(p, w - 6, ask.typed ? `${ask.typed}${typing ? '_' : ''}` : empty, typing)
  const field = box.map((line) => zone({ kind: 'account', act: 'field' } satisfies FindSpot, line, LOOKS.soft))

  const skip = zone(
    { kind: 'account', act: 'skip' } satisfies FindSpot,
    buttonOf(p, 'Skip', ask.focus === 'skip' ? 'focus' : 'idle'),
    LOOKS.flat,
  )

  const saveChip = buttonOf(p, 'Save', ask.read ? (ask.focus === 'save' ? 'focus' : 'idle') : 'off')
  const save = ask.read ? zone({ kind: 'account', act: 'save' } satisfies FindSpot, saveChip, LOOKS.flat) : saveChip
  const buttons = `${skip}   ${save}`

  return [
    boxTitle(w, ` ${ask.title} `, p.dim, p.bold),
    row(''),
    ...wrapped(ask.about, room).map((line) => row(`  ${line}`)),
    row(''),
    row(`  ${ask.field}`),
    ...field.map((line) => row(`  ${line}`)),
    row(`  ${told(ask, p, ink, room)}`),
    row(''),
    row(`  ${p.dim(forgot)} ${link}`),
    row(''),
    row(`${' '.repeat(Math.max(0, Math.floor((w - 2 - columns(buttons)) / 2)))}${buttons}`),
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
    right: ['esc', 'skip'],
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

const LOOKUP_PAUSE = 400

function missing(site: Site, wanted: Wanted): string {
  return 'id' in wanted ? say.noneNumbered(site.name, wanted.id) : say.noneNamed(site.name, wanted.name)
}

function siteOf(ask: AccountAsk): Site | undefined {
  return SITES.find((site) => site.key === ask.key)
}

interface Host {
  view: Owns<AccountView>
  paint: Paint
  signal: AbortSignal
  lookup: (site: Site, wanted: Wanted, signal: AbortSignal) => Promise<Who | undefined>
  skipped: () => void
  visit: (url: string) => boolean
  paste: () => void
  put: (setting: string, value: string) => void
}

export class Account {
  private readonly view: Owns<AccountView>
  private readonly paint: Paint
  private readonly signal: AbortSignal
  private readonly lookup: Host['lookup']
  private readonly skipped: () => void
  private readonly visit: (url: string) => boolean
  private readonly paste: () => void
  private readonly put: (setting: string, value: string) => void
  private pause: ReturnType<typeof setTimeout> | undefined
  private asking: AbortController | undefined

  constructor(host: Host) {
    this.view = host.view
    this.paint = host.paint
    this.signal = host.signal
    this.lookup = host.lookup
    this.skipped = host.skipped
    this.visit = host.visit
    this.paste = host.paste
    this.put = host.put
    this.signal.addEventListener('abort', () => this.halt(), { once: true })
  }

  ask(setting: string): void {
    const site = SITES.find((one) => one.account?.setting === setting)
    const account = site?.account

    if (!site || !account || layerOf(this.view).on !== 'grid' || this.signal.aborted) {
      return
    }

    this.view.account = {
      key: site.key,
      site: site.name,
      siteAnsi: site.ansi,
      title: say.accountTitle(site.name),
      about: account.ask,
      field: account.field,
      link: account.profile(site.origin),
      typed: '',
      read: '',
      looking: false,
      focus: 'field',
    }
    this.paint.draw()
  }

  actions(ask: AccountAsk): Action[] {
    return [
      { name: 'close', keys: ['esc'], run: () => this.skip(ask) },
      { name: 'open', keys: ['ctrl-o'], run: () => this.visit(ask.link) },
      { name: 'paste', keys: ['ctrl-v', 'alt-v'], run: () => this.paste() },
      { name: 'submit', keys: ['enter'], run: () => this.submit(ask) },
      {
        name: 'move',
        keys: ['down', 'up', 'ctrl-j', 'ctrl-k', 'tab', 'shift-tab'],
        run: (key) => this.flip(ask, key === 'up' || key === 'ctrl-k' || key === 'shift-tab' ? -1 : 1),
      },
      editing({
        text: () => ask.typed,
        set: (typed) => this.type(typed),
        accept: (ch) => /^[\x20-\x7e]$/.test(ch) && ask.typed.length < ACCOUNT_MOST,
      }),
    ]
  }

  point(ask: AccountAsk, act: 'field' | 'skip' | 'save'): void {
    if (act === 'field') {
      ask.focus = 'field'
      this.paint.draw()
    } else if (act === 'skip') {
      this.skip(ask)
    } else {
      this.save(ask)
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
    const site = ask && siteOf(ask)
    const account = site?.account

    if (!ask || !site || !account) {
      return
    }

    this.halt()
    const wanted = typed.trim() ? account.want(typed) : undefined
    ask.typed = typed
    ask.read = ''
    ask.found = undefined
    ask.looking = wanted !== undefined
    ask.told = typed.trim() && !wanted ? account.unread : undefined
    ask.note = undefined
    ask.focus = 'field'

    if (wanted) {
      this.pause = setTimeout(() => void this.look(ask, site, wanted), LOOKUP_PAUSE)
    }

    this.paint.draw()
  }

  private async look(ask: AccountAsk, site: Site, wanted: Wanted): Promise<void> {
    const asking = new AbortController()
    this.asking = asking

    try {
      const found = await this.lookup(site, wanted, AbortSignal.any([this.signal, asking.signal]))

      if (asking.signal.aborted) {
        return
      }

      ask.found = found
      ask.read = found?.id ?? ''
      ask.told = found ? undefined : missing(site, wanted)
    } catch (error) {
      if (asking.signal.aborted) {
        return
      }

      const walled = wantedAccount(error) !== undefined
      ask.read = walled && 'id' in wanted ? wanted.id : ''
      ask.told = walled
        ? say.lookupWalled(site.name)
        : reason(site.name, error instanceof Error ? error : String(error))
    }

    ask.looking = false

    if (this.view.account === ask) {
      this.paint.draw()
    }
  }

  private halt(): void {
    clearTimeout(this.pause)
    this.pause = undefined
    this.asking?.abort()
    this.asking = undefined
  }

  private close(): void {
    this.halt()
    this.view.account = undefined
    this.paint.draw()
  }

  private flip(ask: AccountAsk, by: 1 | -1): void {
    const stops: AccountAsk['focus'][] = ask.read ? ['field', 'skip', 'save'] : ['field', 'skip']
    const at = Math.max(0, stops.indexOf(ask.focus))
    ask.focus = stops[(at + by + stops.length) % stops.length] ?? 'field'
    this.paint.draw()
  }

  private submit(ask: AccountAsk): void {
    if (ask.focus === 'skip') {
      this.skip(ask)
    } else if (ask.read) {
      this.save(ask)
    }
  }

  private skip(ask: AccountAsk): void {
    const account = siteOf(ask)?.account

    this.close()
    this.skipped()

    if (account && !account.read(setting(account.setting))) {
      this.put(account.setting, OFF)
    }
  }

  private save(ask: AccountAsk): void {
    const account = siteOf(ask)?.account

    if (ask.read && account) {
      this.close()
      this.put(account.setting, ask.read)
    }
  }
}
