import { tally } from '../dom'
import { composing } from '../keys'
import { emit, type ItemHighlighted } from './change'

const PAGE = 8

const MOVES = new Map<string, (at: number, last: number) => number>([
  ['ArrowDown', (at, last) => (at === last ? 0 : at + 1)],
  ['ArrowUp', (at, last) => (at <= 0 ? last : at - 1)],
  ['PageDown', (at, last) => Math.min(at + PAGE, last)],
  ['PageUp', (at) => Math.max(at - PAGE, 0)],
])

const ROWS = new Map([
  ['ArrowDown', 1],
  ['ArrowUp', -1],
  ['PageDown', PAGE],
  ['PageUp', -PAGE],
])

const CELLS = new Map([
  ['ArrowRight', 1],
  ['ArrowLeft', -1],
])

const ITEM = '[data-slot="combobox-item"]:not([hidden], [inert] *)'

function rootOf(target: EventTarget | null): HTMLElement | null {
  return target instanceof Element ? target.closest<HTMLElement>('[data-slot="combobox"]') : null
}

function inputOf(root: HTMLElement): HTMLInputElement | null {
  return root.querySelector<HTMLInputElement>('[data-slot="combobox-input"]')
}

function itemsOf(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>('[data-slot="combobox-item"]')]
}

function shownIn(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(ITEM)]
}

function chosenIn(root: HTMLElement): HTMLElement | undefined {
  return shownIn(root).find((item) => item.dataset.value === root.dataset.value)
}

function gridded(root: HTMLElement): boolean {
  return root.hasAttribute('data-grid')
}

function rowsOf(root: HTMLElement): HTMLElement[][] {
  return [...root.querySelectorAll('[data-slot="combobox-row"]')].flatMap((row) => {
    const items = [...row.querySelectorAll<HTMLElement>(ITEM)]

    return items.length > 0 ? [items] : []
  })
}

function rowBy(root: HTMLElement, by: number, from: HTMLElement | undefined): HTMLElement | undefined {
  const rows = rowsOf(root)
  const at = rows.findIndex((row) => from !== undefined && row.includes(from))
  const round = Math.abs(by) === 1 ? (at + by) % rows.length : Math.min(rows.length - 1, Math.max(0, at + by))
  const next = rows.at(at < 0 ? Math.min(Math.sign(by), 0) : round)
  const column = from ? (rows[at]?.indexOf(from) ?? 0) : 0

  return next?.[Math.min(column, next.length - 1)]
}

function stepFrom(root: HTMLElement, key: string, from: HTMLElement | undefined): HTMLElement | undefined {
  const shown = shownIn(root)
  const row = gridded(root) ? ROWS.get(key) : undefined
  const cell = gridded(root) && from ? CELLS.get(key) : undefined

  if (row !== undefined) return rowBy(root, row, from)

  if (cell !== undefined && from) return shown.at((shown.indexOf(from) + cell) % shown.length)
  const move = MOVES.get(key)

  return move ? shown[move(from ? shown.indexOf(from) : -1, shown.length - 1)] : undefined
}

function filtering(root: HTMLElement): boolean {
  return root.dataset.filter !== 'off'
}

export function light(
  root: HTMLElement,
  item: HTMLElement | undefined,
  block?: ScrollLogicalPosition,
  reason: ItemHighlighted['reason'] = 'none',
) {
  const before = root.querySelector<HTMLElement>('[data-highlighted]')

  for (const one of root.querySelectorAll('[data-highlighted]'))
    if (one !== item) one.removeAttribute('data-highlighted')
  const input = inputOf(root)

  root.toggleAttribute('data-pointed', reason === 'pointer')

  if (!item) input?.removeAttribute('aria-activedescendant')
  else {
    item.setAttribute('data-highlighted', '')
    input?.setAttribute('aria-activedescendant', item.id)

    if (block) item.scrollIntoView({ block })
  }

  if (before !== (item ?? null)) emit(root, 'itemhighlighted', { value: item?.dataset.value ?? null, reason }, false)
}

function mark(root: HTMLElement) {
  for (const item of itemsOf(root)) {
    const on = item.dataset.value === root.dataset.value

    if (item.getAttribute('aria-selected') !== String(on)) item.setAttribute('aria-selected', String(on))
    item.toggleAttribute('data-selected', on)
  }
}

function narrow(root: HTMLElement, block?: ScrollLogicalPosition, keep = false): number {
  const query = (inputOf(root)?.value ?? '').trim().toLowerCase()
  const items = itemsOf(root)

  if (filtering(root))
    for (const item of items) item.toggleAttribute('hidden', query !== '' && !(item.dataset.text ?? '').includes(query))

  for (const group of root.querySelectorAll<HTMLElement>('[data-slot="combobox-group"]'))
    group.toggleAttribute('hidden', group.querySelector('[data-slot="combobox-item"]:not([hidden])') === null)
  const shown = shownIn(root)
  const empty = root.querySelector<HTMLElement>('[data-slot="combobox-empty"]')

  empty?.toggleAttribute('hidden', shown.length > 0 || items.length === 0)
  const active = keep ? inputOf(root)?.getAttribute('aria-activedescendant') : null
  const kept = shown.find((item) => item.id === active)

  if (kept) light(root, kept, undefined, root.hasAttribute('data-pointed') ? 'pointer' : 'none')
  else light(root, query === '' ? (chosenIn(root) ?? shown[0]) : shown[0], block)

  return shown.length
}

function shut(root: HTMLElement): boolean {
  return root.querySelector('[popover]:not(:popover-open)') !== null
}

function resting(root: HTMLElement): ScrollLogicalPosition {
  return gridded(root) ? 'nearest' : 'center'
}

export function begin(root: HTMLElement) {
  mark(root)
  narrow(root, resting(root))
}

function pick(root: HTMLElement, item: HTMLElement) {
  const value = item.dataset.value ?? ''

  if (!emit(root, 'valuechange', { value, reason: 'item-press', trigger: item }, true)) return
  root.dataset.value = value
  mark(root)
  const popup = root.closest<HTMLElement>('[popover]')

  if (popup?.matches(':popover-open')) popup.hidePopover()
}

function typed(event: Event) {
  const root = rootOf(event.target)

  if (!root || event.target !== inputOf(root)) return
  const count = narrow(root, 'nearest', !filtering(root))

  if (filtering(root)) tally(count)
}

document.addEventListener('input', typed)

document.addEventListener('compositionend', typed)

document.addEventListener('keydown', (event) => {
  const root = rootOf(event.target)

  if (!root || event.target !== inputOf(root) || composing(event) || event.altKey || event.metaKey || event.ctrlKey)
    return

  if (shut(root)) return
  const shown = shownIn(root)
  const current = root.querySelector<HTMLElement>('[data-highlighted]:not([hidden])') ?? undefined

  if (event.key === 'Enter') {
    const item = current ?? shown[0]

    if (!item) return
    event.preventDefault()
    const link = item.querySelector<HTMLAnchorElement>('a[href]')

    if (link) link.click()
    else pick(root, item)

    return
  }

  const next = stepFrom(root, event.key, current)

  if (!next) return
  event.preventDefault()
  light(root, next, 'nearest', 'keyboard')
})

let rested = ''

document.addEventListener('pointermove', (event) => {
  const spot = `${event.screenX} ${event.screenY}`
  const moved = spot !== rested
  rested = spot

  if (!moved || event.pointerType !== 'mouse' || !(event.target instanceof Element)) return
  const item = event.target.closest<HTMLElement>('[data-slot="combobox-item"]')
  const root = rootOf(item)

  if (item && root && !item.hasAttribute('data-highlighted') && !item.hidden) light(root, item, undefined, 'pointer')
})

document.addEventListener('mousedown', (event) => {
  if (event.target instanceof Element && event.target.closest('[data-slot="combobox-item"]')) event.preventDefault()
})

document.addEventListener('click', (event) => {
  const item = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-slot="combobox-item"]') : null
  const root = rootOf(item)

  if (item && root) pick(root, item)
})

document.addEventListener('openchange', (event) => {
  const popup = event.target

  if (!(popup instanceof HTMLElement) || !popup.matches('[data-slot="popover"]')) return

  for (const root of popup.querySelectorAll<HTMLElement>('[data-slot="combobox"]')) {
    if (event.detail.open) {
      requestAnimationFrame(() => {
        mark(root)
        light(root, chosenIn(root) ?? shownIn(root)[0], 'center')
      })

      continue
    }

    const input = inputOf(root)

    if (input) input.value = ''
    narrow(root)
    light(root, undefined)
  }
})

function holdsItems(nodes: NodeList): boolean {
  return [...nodes].some(
    (node) =>
      node instanceof Element &&
      (node.matches('[data-slot="combobox-item"]') || node.querySelector('[data-slot="combobox-item"]') !== null),
  )
}

const lists = new MutationObserver((records) => {
  const roots = new Set<HTMLElement>()

  for (const { target, addedNodes, removedNodes } of records) {
    if (!holdsItems(addedNodes) && !holdsItems(removedNodes)) continue
    const root = rootOf(target)

    if (root) roots.add(root)
  }

  for (const root of roots) {
    if (shut(root)) continue
    mark(root)
    narrow(root, resting(root), true)
  }
})

for (const list of document.querySelectorAll('[data-slot="combobox-list"]'))
  lists.observe(list, { childList: true, subtree: true })
