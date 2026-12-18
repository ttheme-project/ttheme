import type { PaletteEntry } from '../../core/manifest.ts'
import { cells } from '../../core/text.ts'
import * as say from '../../messages/tui/browse.ts'
import { isRemote, TOPIC } from '../../store/sources.ts'
import { clip, fit, pieces, spread, wrapText } from '../ansi.ts'
import { type Answers, answerSpan, type Bar, barLine, type Hint, toned } from '../bar.ts'
import { keysBox, overlay, tipsBar } from '../help.ts'
import { hubBar, type HubLook, hubSpan } from '../hub.ts'
import { capped } from '../keycaps.ts'
import type { Card, Scrolled } from '../palette-list.ts'
import { boxed, boxEdge, boxTitle, framed, SEP, tipEdge, tipOf } from '../parts.ts'
import { MARKS } from '../style.ts'
import { cover, type Tip, unzoned } from '../zones.ts'
import { BROWSE, button, cap, EMPTY, MIN_ITEMS, more, whereOf } from './draw.ts'
import type { Laid, Modal, Shown } from './model.ts'
import { browseTopics } from './topics.ts'
import type { Detail, Found, Row } from './types.ts'

const LEFT_MIN = 40
const LEFT_MAX = 60
const PANEL_MIN = 42
const PANEL_KEEPS = 14
const WIDE = 94
const ROOMY = 22
const MIN_COLS = 40
const MIN_ROWS = 10

export interface Drawn {
  text: string
  laid: Laid
}

export function row(b: Shown, found: Found, idle = false): Row {
  return {
    key: found.kind === 'listed' ? `listed ${found.listed.source}` : found.kind,
    ...(idle ? { idle } : {}),
    found,
    text: (focused: boolean, at: number, held: boolean) => foundLine(b, found, focused, at, held),
  }
}

export function heads(b: Shown): Row[] {
  return [row(b, { kind: 'new' }, true), row(b, { kind: 'search' })]
}

export function about(b: Shown, top: string, members: PaletteEntry[], matching?: number): Card {
  const m = b.staged.named(top)
  const installed = members.filter((e) => b.staged.installed.has(e.name)).length
  const adding = members.filter((e) => b.staged.picked.has(e.name) && !b.staged.installed.has(e.name)).length
  const dropping = members.filter((e) => b.staged.installed.has(e.name) && !b.staged.picked.has(e.name)).length

  const counts = [
    ...(m && matching !== undefined ? [say.matchCount(matching, m.entries.length)] : []),
    ...(m && matching === undefined ? [say.availableCount(m.entries.length)] : []),
    ...(installed > 0 || !m ? [say.installedCount(installed)] : []),
    ...(adding > 0 ? [say.toInstallCount(adding)] : []),
    ...(dropping > 0 ? [say.toRemoveCount(dropping)] : []),
    ...(m && !(b.staged.adds.has(m.source) && isRemote(m.source)) ? [cap(m.status)] : []),
  ]

  return {
    added: m !== undefined,
    lines: [b.p.dim(m ? whereOf(m.source) : say.notAdded()), b.p.dim(counts.join(SEP))],
  }
}

export function badge(b: Shown, id: string): string {
  const m = b.staged.named(id)

  if (!m) {
    return ''
  }

  const auto = isRemote(m.source) && b.staged.auto(m) ? `${MARKS.auto} ${say.autoUpdateBadge()}` : ''
  const busy = b.staged.adds.has(m.source) ? say.willAdd() : b.network.busy(m.source)
  const failed = busy === undefined && b.network.failure(m.source) !== undefined
  const state = failed ? `  ${b.p.error(say.updateFailed())}` : busy ? `  ${b.p.dim(busy)}` : ''

  return `${auto ? `  ${b.p.dim(auto)}` : ''}${state}`
}

export function foundLine(b: Shown, found: Found, focused: boolean, at: number, held: boolean): string {
  const after = (text: string) => `  ${b.p.dim(text)}`

  if (found.kind === 'new') {
    const [label, note] = say.addCard()

    return button(b.p, at, focused, '+', label, after(note), { held })
  }

  const [label, note] = say.searchCard()

  return button(b.p, at, focused, MARKS.search, label, after(note), { held })
}

export function mark(b: Shown, entry: PaletteEntry): string {
  const tuned = b.tuned.has(entry.name) ? `  ${b.p.warn(MARKS.on)}` : ''

  if (!b.staged.outdated(entry.name)) {
    return tuned
  }

  return `${tuned}${b.staged.renew.has(entry.name) ? `  ${b.p.bold(`${MARKS.update} ${say.updateBadge()}`)}` : `  ${b.p.dim(MARKS.update)}`}`
}

export function counts(b: Shown): string {
  if (b.place === 'search') {
    return b.search.counts()
  }

  const updating = b.network.updating() ? `${say.updating()}${SEP}` : ''
  const list = b.list
  const dropped = b.staged.removes.size
  const removing = dropped > 0 ? `${SEP}${say.marketplacesToRemove(dropped)}` : ''

  return `${updating}${list.matched()}/${list.total()}${SEP}${say.pickedCount(list.pickedCount())}${removing}`
}

export function searchText(b: Shown): string {
  const typed = b.query()

  if (typed) {
    return `${typed}_`
  }

  if (b.place === 'search') {
    return b.p.dim(say.searchPlaceholder())
  }

  return b.p.dim(say.filterPlaceholder(b.hint.text()))
}

export function heading(b: Shown): string {
  const title = say.heading(b.place === 'search')

  return `${b.p.bold(title)} ${b.p.dim(`(${counts(b)})`)}`
}

export function searchBox(b: Shown, width: number): string[] {
  const [top = '', ...rest] = framed(b.p, width, `${b.p.dim(MARKS.search)} ${searchText(b)}`)

  return [b.modal?.kind === 'keys' ? tipEdge(b.p, width, 'type') : top, ...rest]
}

function hubLook(b: Shown): HubLook {
  return {
    ...(b.inks ? { inks: b.inks } : {}),
    ...(b.hub ? { thumb: b.slides.thumb('hub', hubSpan(b.hub)) } : {}),
    tips: b.modal?.kind === 'keys',
  }
}

export function tipsOf(b: Shown): Tip[] {
  if (b.modal?.kind !== 'keys') {
    return []
  }

  const list = b.tipsList()
  const key = placeBar(b).keys.find(([one]) => one !== '?' && one !== 'tab')?.[0]

  return list && key ? [{ match: (target) => list.holds(target), text: tipOf(b.p, key) }] : []
}

export function detail(b: Shown, width: number): Detail {
  if (b.place === 'search') {
    return b.search.detail(width)
  }

  const row = b.list.focusedRow()

  if (row?.kind === 'extra') {
    return row.extra.found ? foundDetail(b, row.extra.found, width) : EMPTY
  }

  if (row?.kind !== 'top') {
    return EMPTY
  }

  const marketplace = b.staged.named(row.name)

  if (marketplace) {
    return b.panel.marketplace(marketplace, width)
  }

  const note = say.strayMarketplace()

  return { title: b.p.bold(row.name), lines: wrapText(note, width), brief: note }
}

export function foundDetail(b: Shown, row: Found, width: number): Detail {
  if (row.kind === 'new') {
    return {
      title: b.p.bold(say.addCard()[0]),
      lines: b.form.lines(width, b.place === 'form', b.beat),
      brief: capped(say.addBrief()),
    }
  }

  return {
    title: b.p.bold(say.searchCard()[0]),
    lines: [...wrapText(say.searchAbout(TOPIC), width), '', ...wrapText(capped(say.searchOpens()), width)],
    brief: capped(say.searchBrief()),
  }
}

type Asked = Exclude<Modal, { kind: 'help' } | { kind: 'keys' }>

function asked(modal: Modal | undefined): Asked | undefined {
  return modal && modal.kind !== 'help' && modal.kind !== 'keys' ? modal : undefined
}

function changesBox(b: Shown, width: number, most: number): string[] {
  const { p } = b
  const all = b.review.changes()
  const room = Math.max(1, most - 2)
  const shown = all.length > room ? [...all.slice(0, room - 1), ` ${more(p, 1, all.length - room + 1)}`] : all
  const inner = width - 2

  return [
    boxTitle(inner + 2, say.changesTitle(), p.dim, p.bold),
    ...shown.map((line) => boxed(p, fit(line, inner), inner + 2)),
    p.dim(boxEdge(inner + 2, 'bottom')),
  ]
}

function answers(b: Shown, labels: string[], at: number): Answers {
  return { labels, at, thumb: b.slides.thumb('answer', answerSpan({ labels, at })) }
}

const ASKED: Hint[] = [['←→', say.chooseHint()]]

function question(b: Shown, modal: Asked): Bar {
  if (modal.kind === 'remove') {
    return {
      badge: `${BROWSE} (REMOVE)`,
      lead: say.removeLead(modal.marketplace.id),
      short: say.removeShort(modal.marketplace.id),
      answers: answers(b, say.removeAnswers(), modal.at),
      keys: ASKED,
    }
  }

  const count = b.staged.count()

  return {
    badge: `${BROWSE} (LEAVE)`,
    lead: say.leaveLead(count),
    short: say.leaveShort(count),
    answers: answers(b, say.leaveAnswers(), modal.at),
    keys: ASKED,
  }
}

export function footer(b: Shown): Bar {
  const modal = b.modal

  if (modal?.kind === 'help') {
    return modal.help.bar(BROWSE)
  }

  if (modal?.kind === 'keys') {
    return tipsBar(BROWSE)
  }

  if (modal) {
    return question(b, modal)
  }

  return placeBar(b)
}

function placeBar(b: Shown): Bar {
  if (b.place === 'search') {
    return b.search.bar()
  }

  if (b.place === 'form') {
    return { badge: `${BROWSE} (ADD)`, keys: [...b.form.keys(), ['?', 'keys']], right: ['esc', 'cancel'] }
  }

  const filter = b.field.value
  const apply: Hint[] = b.staged.dirty() ? [['enter', 'apply']] : []

  const tail: Hint[] = [
    ...(filter ? [['bksp', 'edit'] as Hint] : []),
    ...(b.hub ? [['tab', 'switch'] as Hint] : []),
    ['?', 'keys'],
  ]

  return {
    badge: filter ? `${BROWSE} (FILTER)` : BROWSE,
    ...(b.notice ? { lead: toned(b.p, b.notice.tone, b.notice.text) } : {}),
    keys: [...(b.place === 'panel' ? b.panel.keys(apply) : cardKeys(b, apply)), ...tail],
    ...(!filter && b.place === 'panel'
      ? { right: ['esc', 'back'] as Hint }
      : b.standing
        ? {}
        : { right: ['esc', filter ? 'clear' : 'cancel'] as Hint }),
    ...(b.standing ? { standing: b.standing, beat: b.beat } : {}),
  }
}

function inside(b: Shown): boolean {
  return b.place === 'panel' || b.place === 'form'
}

export function cardKeys(b: Shown, apply: Hint[]): Hint[] {
  const row = b.list.focusedRow()

  if (row?.kind === 'extra') {
    return [['enter', 'open']]
  }

  if (row?.kind !== 'top') {
    return apply
  }

  const open: Hint[] = b.panel.inside.size() > 0 ? [['→', 'open']] : []

  return [...open, ['space', 'pick']]
}

export function small(b: Shown, cols: number, rows: number, need: number): string {
  const [needs, cancel] = say.tooSmall(need, MIN_COLS, cols, rows)

  return [needs, b.p.dim(cancel)].map((line) => clip(line, cols)).join('\n')
}

export function drawBrowse(b: Shown, cols: number, rows: number): Drawn {
  if (cols < MIN_COLS || rows < MIN_ROWS) {
    return { text: small(b, cols, rows, MIN_ROWS), laid: { scrolls: [] } }
  }

  const modal = b.modal

  if (b.reviewing()) {
    const ask = asked(modal)
    const { text, offset } = b.review.frame(cols, rows, ask ? question(b, ask) : undefined)

    return { text, laid: { offset, scrolls: [] } }
  }

  const wide = cols >= WIDE
  const width = cols - 1

  const head =
    rows >= ROOMY
      ? [` ${heading(b)}`, ...searchBox(b, width - 1).map((line) => ` ${line}`)]
      : [spread(` ${b.p.dim(MARKS.search)} ${searchText(b)}`, b.p.dim(counts(b)), width)]

  const chrome = head.length + 3 + (wide ? 0 : 1) + (b.hub ? 1 : 0)

  if (rows < chrome + MIN_ITEMS) {
    return { text: small(b, cols, rows, chrome + MIN_ITEMS), laid: { scrolls: [] } }
  }

  const items = Math.max(MIN_ITEMS, rows - chrome)
  const list = b.current()
  const view = list.window(items)

  const plain = (line: string) =>
    pieces(line)
      .flatMap((piece) => (piece.sequence ? [] : [piece.text]))
      .join('')
      .trimEnd()

  const widest = Math.max(0, ...view.lines.map((line) => cells(plain(line)) + 3))
  const left = wide ? Math.min(LEFT_MAX, width - PANEL_MIN - 1, Math.max(LEFT_MIN, widest)) : width

  const over = !wide && inside(b)
  const main = over ? box(b, width - 1, items + 3) : cards(b, view, wide, left, width, items)

  const frame = [
    ...(b.hub ? [fit(hubBar(b.hub, b.color, hubLook(b)), width, false)] : []),
    ...head.map((line) => fit(line, width, false)),
    ...(over ? main.lines.map((line) => ` ${line}`) : main.lines),
    ` ${barLine(b.p, footer(b), width - 1)}`,
  ]

  const help = modal?.kind === 'help' ? modal.help.box(b.p, cols, rows) : undefined
  const scrolls: Laid['scrolls'] = [[list, view.scroll]]

  if (modal?.kind === 'leave') {
    const box = changesBox(b, width - 1, Math.max(3, Math.floor(rows / 2)))
    const at = frame.length - 1 - box.length

    box.forEach((line, i) => {
      frame[at + i] = cover(unzoned(frame[at + i] ?? ''), 1, line)
    })
  }

  if (main.scroll) {
    scrolls.push([b.panel.inside, main.scroll])
  }

  return {
    text: (help ? overlay(frame, help.lines, cols, rows, frame.length - main.lines.length - 1) : frame).join('\n'),
    laid: { split: wide ? left + 1 : 0, ...(help ? { help: help.top } : {}), hinted: b.hinting(), scrolls },
  }
}

export function cards(
  b: Shown,
  { lines, above, below }: { lines: string[]; above: number; below: number },
  wide: boolean,
  left: number,
  width: number,
  items: number,
): Scrolled {
  const typed = b.field.value.trim()
  const none = b.place !== 'search' && typed !== '' && b.list.matched() === 0
  const empty = none && lines.length + 2 <= items ? ['', b.p.dim(`   ${say.noMatch(typed)}`)] : []
  const body = [...lines, ...empty].map((line) => ` ${line}`)

  while (body.length < items) {
    body.push('')
  }

  const list = [above > 0 ? ` ${more(b.p, -1, above)}` : '', ...body, below > 0 ? ` ${more(b.p, 1, below)}` : '']

  if (!wide) {
    const { brief, failed } = detail(b, left - 2)

    return {
      lines: [
        ...list.map((row) => fit(row, left, false)),
        fit(` ${(failed ? b.p.error : b.p.dim)(brief)}`, left, false),
      ],
    }
  }

  const keys = keysFor(b, width - left - 1, list.length)
  const side = box(b, width - left - 1, list.length - keys.length)
  const stack = [...side.lines, ...keys]

  return {
    lines: list.map((row, i) => `${fit(row, left)} ${stack[i] ?? ''}`),
    ...(side.scroll ? { scroll: side.scroll } : {}),
  }
}

export function keysFor(b: Shown, width: number, height: number): string[] {
  if (!b.keyed || b.place === 'form') {
    return []
  }

  const keys = keysBox(b.p, browseTopics(b.topicsHost), width)

  return height - keys.length >= PANEL_KEEPS ? keys : []
}

export function box(b: Shown, width: number, height: number): Scrolled {
  const top = b.current().focusedRow()?.kind === 'top'

  return b.panel.draw(width, height, detail(b, width - 4), top, inside(b))
}
