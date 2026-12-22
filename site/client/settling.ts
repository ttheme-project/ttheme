import { LABEL, MARKS, OWN, SLOTS, TONES } from '@/lib/wear'
import { whenIdle } from './dom'
import { deselected } from './selection'

const WHOLE = 'data-settling'

const SELF = 'data-settling-self'

const WAITING = 'data-waiting'

const PINNED = [...SLOTS, ...TONES, ...MARKS, LABEL, ...OWN]

const ROOM = 0.5

const NEAR = 0.4

const LONG = 2

const LEAST = 12

const BATCH = 400

const IDLE_MS = 200

const OPEN = ':popover-open, dialog[open], .fixed, [data-picker]'

const LISTS = '[data-slot="scroll-area"] > :first-child'

interface Box {
  top: number
  right: number
  bottom: number
  left: number
}

interface Away {
  ink: string
  list: Element | null
}

interface Wait {
  pinned: boolean
  list: Element | null
}

export interface Parts {
  whole: Element[]
  self: Element[]
  away: Map<HTMLElement, Away>
  scheme: string
}

const root = document.documentElement

const { body } = document

const pins = 'adoptedStyleSheets' in document ? new CSSStyleSheet() : null

const waiting = new Map<HTMLElement, Wait>()

let whole = new Set<Element>()

let self = new Set<Element>()

let running = false

let turn = 0

let looking = 0

const moves = new MutationObserver(() => {
  cancelAnimationFrame(looking)
  looking = requestAnimationFrame(approach)
})

if (pins) document.adoptedStyleSheets = [...document.adoptedStyleSheets, pins]

export function slot(name: string): string {
  return body.style.getPropertyValue(name) || root.style.getPropertyValue(name)
}

function within(box: Box, sight: Box): boolean {
  return box.top >= sight.top && box.bottom <= sight.bottom && box.left >= sight.left && box.right <= sight.right
}

function beyond(box: Box, sight: Box): boolean {
  return box.bottom < sight.top || box.top > sight.bottom || box.right < sight.left || box.left > sight.right
}

function around(box: DOMRect, part: number): Box {
  const [x, y] = [box.width * part, box.height * part]

  return { top: box.top - y, right: box.right + x, bottom: box.bottom + y, left: box.left - x }
}

function shared(one: Box, other: Box): Box {
  return {
    top: Math.max(one.top, other.top),
    right: Math.min(one.right, other.right),
    bottom: Math.min(one.bottom, other.bottom),
    left: Math.max(one.left, other.left),
  }
}

function view(part: number): Box {
  return around(new DOMRect(0, 0, window.innerWidth, window.innerHeight), part)
}

function sizeOf(node: Element): number {
  return node.getElementsByTagName('*').length
}

function long({ clientHeight, clientWidth, scrollHeight, scrollWidth }: Element): boolean {
  return clientHeight > 0 && (scrollHeight > clientHeight * LONG || scrollWidth > clientWidth * LONG)
}

export function partsInSight(): Parts {
  const parts: Parts = { whole: [], self: [], away: new Map(), scheme: getComputedStyle(body).colorScheme }

  if (!pins) return { ...parts, whole: [body] }
  const window_ = view(ROOM)
  const opened = new Set(document.querySelectorAll(OPEN))
  const lists = new Set([...document.querySelectorAll(LISTS)].filter(long))
  const kept = [...opened, ...lists]

  const visit = (node: Element, outer: Box, list: Element | null) => {
    if (node instanceof HTMLScriptElement) return
    const holds = kept.some((one) => one !== node && node.contains(one))
    const box = node.getBoundingClientRect()
    const sight = opened.has(node) ? window_ : outer

    if (box.width === 0 && box.height === 0) {
      if (node.childElementCount > 0 && (holds || getComputedStyle(node).display === 'contents'))
        for (const child of node.children) visit(child, sight, list)
      else parts.whole.push(node)

      return
    }

    if (!holds && beyond(box, sight)) {
      if (node instanceof HTMLElement && sizeOf(node) >= LEAST)
        parts.away.set(node, { ink: getComputedStyle(node).color, list })
      else parts.whole.push(node)

      return
    }

    const small = box.height <= window.innerHeight * ROOM && box.width <= window.innerWidth

    if (!holds && !lists.has(node) && (small || node.childElementCount === 0 || within(box, sight))) {
      parts.whole.push(node)

      return
    }

    parts.self.push(node)

    for (const child of node.children)
      if (lists.has(node)) visit(child, shared(sight, around(box, ROOM)), node)
      else visit(child, sight, list)
  }

  visit(body, window_, null)

  return parts
}

function mark(next: Iterable<Element>, was: Set<Element>, name: string): Set<Element> {
  const now = new Set(next)

  for (const one of was) if (!now.has(one)) one.removeAttribute(name)

  for (const one of now) one.setAttribute(name, '')

  return now
}

function clear() {
  whole = mark([], whole, WHOLE)
  self = mark([], self, SELF)
}

function wake(block: HTMLElement) {
  const wait = waiting.get(block)

  if (!wait) return
  waiting.delete(block)

  if (waiting.size === 0) moves.disconnect()
  block.setAttribute(WHOLE, '')
  whole.add(block)
  block.removeAttribute(WAITING)

  if (!wait.pinned) return
  block.style.removeProperty('color')

  if (block.getAttribute('style') === '') block.removeAttribute('style')
}

function rest(mine: number) {
  if (mine !== turn) return
  let count = 0

  for (const block of waiting.keys()) {
    if (count >= BATCH) break
    count += sizeOf(block)
    wake(block)
  }

  clearNext(mine)
}

function clearNext(mine: number) {
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      if (mine !== turn) return
      clear()

      if (waiting.size > 0) whenIdle(() => rest(mine), IDLE_MS)
    }),
  )
}

function rouse(blocks: Iterable<HTMLElement>) {
  for (const block of blocks) wake(block)

  if (!running) clearNext(++turn)
}

export function settling({ whole: next, self: partly, away, scheme }: Parts) {
  turn++
  running = true
  deselected()

  if (waiting.size === 0 && away.size > 0)
    pins?.replaceSync(
      `:where([${WAITING}]){color-scheme:${scheme};${PINNED.map((name) => `${name}:${slot(name)}`).join(';')}}`,
    )

  for (const block of waiting.keys()) if (!away.has(block)) wake(block)

  for (const [block, { ink, list }] of away) {
    if (waiting.has(block)) continue
    const pinned = block.style.color === ''

    if (pinned) block.style.color = ink
    block.setAttribute(WAITING, root.dataset.mode ?? 'dark')
    waiting.set(block, { pinned, list })
  }

  if (waiting.size > 0)
    moves.observe(body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'open'] })

  whole = mark(next, whole, WHOLE)
  self = mark(partly, self, SELF)
}

export function settled() {
  if (!running) return
  running = false
  clear()

  const mine = turn

  if (waiting.size > 0) whenIdle(() => rest(mine), IDLE_MS)
}

export function wakeAll() {
  if (waiting.size > 0) rouse(waiting.keys())
}

function near(): HTMLElement[] {
  const sight = view(NEAR)
  const sights = new Map<Element, Box>()

  return [...waiting].flatMap(([block, { list }]) => {
    const inner = list ? (sights.get(list) ?? shared(sight, around(list.getBoundingClientRect(), NEAR))) : sight

    if (list) sights.set(list, inner)

    return beyond(block.getBoundingClientRect(), inner) ? [] : block
  })
}

function approach() {
  const blocks = waiting.size > 0 ? near() : []

  if (blocks.length > 0) rouse(blocks)
}

function approaching() {
  const blocks = waiting.size > 0 ? near() : []

  if (blocks.length > 0) requestAnimationFrame(() => rouse(blocks))
}

window.addEventListener('scroll', approaching, { capture: true, passive: true })

window.addEventListener('resize', approaching)

window.addEventListener('popstate', wakeAll)

window.addEventListener(
  'click',
  (event) => {
    if ((event.target as Element).closest('a[href*="#"]')) wakeAll()
  },
  true,
)

window.addEventListener('beforeprint', wakeAll)
